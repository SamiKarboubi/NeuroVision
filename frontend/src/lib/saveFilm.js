import { layoutMarks, PENCIL } from './marks.js'

// Draw the scan and its marks, then download the result as a PNG.
export async function saveFilm({ film, detections, markStyle, filter }) {
  const image = new Image()
  image.src = film.url
  await image.decode()

  // The size the model worked with, so boxes and pixels always line up.
  const { width, height } = film.result
  // Small scans are enlarged so the handwriting stays readable.
  const scale = Math.max(1, 1024 / Math.max(width, height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  const ctx = canvas.getContext('2d')
  ctx.scale(scale, scale)
  ctx.filter = filter
  ctx.drawImage(image, 0, 0, width, height)
  ctx.filter = 'none'

  if (markStyle !== 'off') {
    ctx.strokeStyle = PENCIL
    ctx.fillStyle = PENCIL
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    for (const mark of layoutMarks(detections, width, height, markStyle)) {
      ctx.lineWidth = mark.stroke
      if (mark.path) ctx.stroke(new Path2D(mark.path))
      ctx.font = `${mark.fontSize}px "Covered By Your Grace"`
      ctx.fillText(mark.text, mark.label.x, mark.label.y + mark.fontSize * 0.8)
    }
  }

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = `${film.name.replace(/\.[^.]+$/, '')}-neurovision.png`
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
