import { Router } from 'express'
import PDFDocument from 'pdfkit'
import { pool } from '../db.js'
import { requiereAdmin } from '../middleware/auth.js'

const router = Router()
const LIMITE = 5

// Números para el dashboard (solo administrador)
router.get('/admin/estadisticas', requiereAdmin, async (req, res) => {
  const { rows } = await pool.query(`
    SELECT
      (SELECT COUNT(*) FROM alumno)::int           AS activos,
      (SELECT COUNT(*) FROM alumno_egresado)::int  AS egresados,
      (SELECT COUNT(*) FROM alumno_baja)::int      AS bajas,
      (SELECT COUNT(*) FROM asesor)::int           AS asesores`)

  const { rows: porAsesor } = await pool.query(`
    SELECT a.id_asesor AS id, a.nombre,
      (SELECT COUNT(*) FROM alumno al WHERE al.id_asesor = a.id_asesor)::int AS activos,
      (SELECT COUNT(*) FROM alumno_egresado e WHERE e.id_asesor = a.id_asesor)::int AS egresados,
      (SELECT COUNT(*) FROM alumno_baja b WHERE b.id_asesor = a.id_asesor)::int AS bajas
    FROM asesor a
    ORDER BY egresados DESC, a.nombre`)

  res.json({
    ...rows[0],
    profesoresConTitulados: porAsesor.filter((a) => a.egresados > 0).length,
    porAsesor,
  })
})

const fecha = (d) => (d ? new Date(d).toLocaleDateString('es-MX') : '—')

// Columnas de la tabla resumen
const COLS = [
  { x: 50, w: 250, align: 'left' },
  { x: 305, w: 70, align: 'right' },
  { x: 380, w: 80, align: 'right' },
  { x: 465, w: 95, align: 'right' },
]

function fila(doc, celdas, negrita = false) {
  if (doc.y > 700) doc.addPage()
  const y = doc.y
  doc.font(negrita ? 'Helvetica-Bold' : 'Helvetica').fontSize(10)
  celdas.forEach((t, i) => {
    doc.text(String(t), COLS[i].x, y, { width: COLS[i].w, align: COLS[i].align, lineBreak: false })
  })
  doc.x = 50
  doc.y = y + 17
}

function titulo(doc, texto) {
  if (doc.y > 680) doc.addPage()
  doc.x = 50
  doc.fontSize(14).font('Helvetica-Bold').fillColor('#6e1a42').text(texto).fillColor('#000')
  doc.moveDown(0.5)
}

// Informe en PDF: por profesor (titulados, alumnos actuales, espacios) + bajas
router.get('/admin/informe.pdf', requiereAdmin, async (req, res) => {
  const { rows: asesores } = await pool.query('SELECT id_asesor, nombre FROM asesor ORDER BY nombre')
  const { rows: activos } = await pool.query(`
    SELECT al.id_asesor, al.matricula, al.nombre, c.nombre AS coasesor
    FROM alumno al
    LEFT JOIN coasesor c ON c.id_coasesor = al.id_coasesor
    ORDER BY al.nombre`)
  const { rows: titulados } = await pool.query(`
    SELECT e.id_asesor, e.matricula, e.nombre, e.fecha_egreso
    FROM alumno_egresado e
    ORDER BY e.fecha_egreso DESC NULLS LAST, e.nombre`)
  const { rows: bajas } = await pool.query(`
    SELECT b.matricula, b.nombre, a.nombre AS asesor, b.fecha_baja, b.motivo
    FROM alumno_baja b
    LEFT JOIN asesor a ON a.id_asesor = b.id_asesor
    ORDER BY b.fecha_baja DESC, b.nombre`)

  const profes = asesores
    .map((a) => ({
      ...a,
      activos: activos.filter((x) => x.id_asesor === a.id_asesor),
      titulados: titulados.filter((x) => x.id_asesor === a.id_asesor),
    }))
    .sort((a, b) => b.titulados.length - a.titulados.length || a.nombre.localeCompare(b.nombre))

  const doc = new PDFDocument({ margin: 50, size: 'LETTER' })
  res.setHeader('Content-Type', 'application/pdf')
  res.setHeader('Content-Disposition', 'attachment; filename="informe_asesorados.pdf"')
  doc.pipe(res)

  doc.fontSize(20).font('Helvetica-Bold').fillColor('#6e1a42').text('Informe de asesorados').fillColor('#000')
  doc.fontSize(10).font('Helvetica').fillColor('#666')
    .text(`Generado el ${new Date().toLocaleDateString('es-MX')}`).fillColor('#000')
  doc.moveDown(0.8)
  doc.fontSize(11).font('Helvetica').text(
    `Titulados: ${titulados.length}   |   Alumnos actuales: ${activos.length}   |   Bajas: ${bajas.length}`
  )
  doc.moveDown(1.2)

  titulo(doc, 'Resumen por profesor')
  fila(doc, ['Profesor', 'Titulados', 'Actuales', 'Espacios libres'], true)
  doc.moveTo(50, doc.y - 4).lineTo(562, doc.y - 4).strokeColor('#bbbbbb').stroke()
  doc.y += 2
  for (const p of profes) {
    fila(doc, [p.nombre, p.titulados.length, `${p.activos.length}/${LIMITE}`, Math.max(0, LIMITE - p.activos.length)])
  }

  doc.addPage()
  titulo(doc, 'Detalle por profesor')
  for (const p of profes) {
    if (doc.y > 640) doc.addPage()
    doc.x = 50
    doc.fontSize(11).font('Helvetica-Bold').text(p.nombre)
    doc.font('Helvetica').fontSize(10)

    doc.fillColor('#444').text(`Titulados (${p.titulados.length}):`).fillColor('#000')
    if (p.titulados.length === 0) doc.fillColor('#888').text('   Ninguno.').fillColor('#000')
    for (const t of p.titulados) doc.text(`   • ${t.nombre} — boleta ${t.matricula} — ${fecha(t.fecha_egreso)}`)

    doc.fillColor('#444').text(`Alumnos actuales (${p.activos.length}/${LIMITE}) — espacios libres: ${Math.max(0, LIMITE - p.activos.length)}:`).fillColor('#000')
    if (p.activos.length === 0) doc.fillColor('#888').text('   Ninguno.').fillColor('#000')
    for (const s of p.activos) doc.text(`   • ${s.nombre} — boleta ${s.matricula} — coasesor: ${s.coasesor || 'sin coasesor'}`)
    doc.moveDown(0.9)
  }

  doc.addPage()
  titulo(doc, `Alumnos dados de baja (${bajas.length})`)
  doc.font('Helvetica').fontSize(10)
  if (bajas.length === 0) doc.fillColor('#666').text('No hay bajas registradas.').fillColor('#000')
  for (const b of bajas) {
    if (doc.y > 690) doc.addPage()
    doc.x = 50
    doc.font('Helvetica-Bold').text(`${b.nombre} — boleta ${b.matricula}`)
    doc.font('Helvetica').text(`   Asesor: ${b.asesor || '—'}  |  Fecha: ${fecha(b.fecha_baja)}  |  Motivo: ${b.motivo || '—'}`)
    doc.moveDown(0.5)
  }

  doc.end()
})

export default router
