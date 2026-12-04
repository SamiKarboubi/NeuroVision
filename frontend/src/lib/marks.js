// Turns detections into grease pencil marks: a wobbly loop plus a handwritten
// label. Everything is in image pixels, so the page and the PNG export share it.

export const PENCIL = '#ffd83d'
export const isTumour = (detection) => detection.label !== 'No Tumor'
export const percent = (value) => `${Math.round(value * 100)}%`

// Small seeded generator: the same lesion always gets the same hand-drawn loop.
function random(seed) {
  let state = (Math.round(seed) % 2147483646) + 1
  return () => (state = (state * 16807) % 2147483647) / 2147483647
}

function loopPath([x1, y1, x2, y2], unit) {
  const next = random(x1 * 31 + y1 * 17 + x2 * 7 + y2)
  const cx = (x1 + x2) / 2
  const cy = (y1 + y2) / 2
  // Leave some air around the lesion, so the mark never hides its edge.
  const rx = (x2 - x1) / 2 + unit * 2.4
  const ry = (y2 - y1) / 2 + unit * 2.4
  const start = -2.2 + next() * 0.6
  const turns = 2 * Math.PI * 1.13
  const steps = 16
  const points = Array.from({ length: steps + 1 }, (_, i) => {
    const angle = start + (turns * i) / steps
    // The hand drifts outwards, so the end overshoots the beginning.
    const drift = 0.95 + (0.13 * i) / steps + (next() - 0.5) * 0.05
    return [cx + Math.cos(angle) * rx * drift, cy + Math.sin(angle) * ry * drift]
  })

  // Catmull-Rom spline through the points, written as cubic Bezier curves.
  const round = (values) => values.map((v) => v.toFixed(1)).join(' ')
  let path = `M${round(points[0])}`
  for (let i = 0; i < steps; i++) {
    const p0 = points[Math.max(i - 1, 0)]
    const p1 = points[i]
    const p2 = points[i + 1]
    const p3 = points[Math.min(i + 2, steps)]
    path += `C${round([
      p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6,
      p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6,
      ...p2,
    ])}`
  }
  return path
}

const boxPath = ([x1, y1, x2, y2]) => `M${x1} ${y1}H${x2}V${y2}H${x1}Z`

const overlaps = (a, b) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height

export function layoutMarks(detections, width, height, style) {
  const unit = Math.max(width, height) / 100
  const fontSize = unit * 6.2
  // Areas a label must not cover: every lesion, then every label already placed.
  const taken = detections.filter(isTumour).map(({ box: [x1, y1, x2, y2] }) => ({
    x: x1 - unit * 2,
    y: y1 - unit * 2,
    width: x2 - x1 + unit * 4,
    height: y2 - y1 + unit * 4,
  }))

  return detections.map((detection, index) => {
    const [x1, y1, x2, y2] = detection.box
    const text = `${index + 1}. ${detection.label} ${percent(detection.confidence)}`
    const size = { width: text.length * fontSize * 0.43, height: fontSize }

    // The model boxes the whole brain for "No Tumor": circling it would look
    // like a finding, so that answer is only written in the corner of the film.
    const whole = !isTumour(detection)
    const gap = unit * 4
    const spots = whole
      ? [{ x: unit * 2, y: unit * 2 }]
      : [
          { x: (x1 + x2 - size.width) / 2, y: y1 - gap - size.height },
          { x: (x1 + x2 - size.width) / 2, y: y2 + gap },
          { x: x2 + gap, y: (y1 + y2 - size.height) / 2 },
          { x: x1 - gap - size.width, y: (y1 + y2 - size.height) / 2 },
          { x: x2 - size.width, y: y1 - gap - size.height },
          { x: x2 - size.width, y: y2 + gap },
          { x: x1, y: y1 - gap - size.height },
          { x: x1, y: y2 + gap },
        ]
    const labels = spots.map((spot) => ({
      ...size,
      x: Math.max(Math.min(spot.x, width - size.width - unit), unit),
      y: Math.max(Math.min(spot.y, height - size.height - unit), unit),
    }))
    const label = labels.find((l) => !taken.some((t) => overlaps(l, t))) ?? labels[0]
    // Handwriting has tall and deep letters, so keep some room around it.
    taken.push({ ...label, y: label.y - fontSize / 2, height: fontSize * 2 })

    let path = null
    if (style === 'box') path = boxPath(detection.box)
    else if (!whole) path = loopPath(detection.box, unit)

    return {
      id: detection.box.join(),
      path,
      text,
      label,
      fontSize,
      stroke: unit * (style === 'box' ? 0.5 : 1.1),
    }
  })
}
