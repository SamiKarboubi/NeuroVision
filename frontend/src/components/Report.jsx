import metrics from '../metrics.json'
import { isTumour, percent } from '../lib/marks.js'

const PLURAL = { Glioma: 'gliomas', Meningioma: 'meningiomas', Pituitary: 'pituitary tumours' }

function trackRecord(label) {
  const { images, classes } = metrics.clean_test
  const { recall, precision } = classes[label]
  return label === 'No Tumor'
    ? `On ${images} unseen test scans, it recognised ${percent(recall)} of the scans without a tumour.`
    : `On ${images} unseen test scans, it found ${percent(recall)} of the ${PLURAL[label]}, and ${percent(precision)} of its ${label.toLowerCase()} marks were right.`
}

function areaShare({ box: [x1, y1, x2, y2] }, { width, height }) {
  const share = ((x2 - x1) * (y2 - y1) * 100) / (width * height)
  return share < 0.1 ? '< 0.1%' : `${share.toFixed(1)}%`
}

// The paper form next to the film.
export default function Report({ film, detections, threshold, onRetry, onSave }) {
  const { status, result, error } = film

  if (status === 'error') {
    return (
      <section className="report" aria-live="polite">
        <h2>Not read</h2>
        <p className="lead">{error}</p>
        <button className="button" onClick={onRetry}>Try again</button>
      </section>
    )
  }
  if (!result) {
    return (
      <section className="report" aria-live="polite">
        <h2>Reading</h2>
        <p className="lead">The model is looking at the film.</p>
      </section>
    )
  }

  const best = detections[0]
  const hidden = result.detections.length - detections.length
  return (
    <section className="report" aria-live="polite">
      <h2>{best?.label ?? 'Nothing marked'}</h2>
      <p className="lead">
        {best
          ? `The model is ${percent(best.confidence)} confident.`
          : `Nothing reaches ${percent(threshold)} confidence. That does not mean the scan is healthy.`}
      </p>

      {best && (
        <table>
          <thead>
            <tr><th>Mark</th><th>Confidence</th><th>Share of image</th></tr>
          </thead>
          <tbody>
            {detections.map((detection, index) => (
              <tr key={detection.box.join()}>
                <td>{index + 1}. {detection.label}</td>
                <td>{percent(detection.confidence)}</td>
                <td>{isTumour(detection) ? areaShare(detection, result) : 'whole brain'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {hidden > 0 && (
        <p className="hidden-marks">
          {hidden === 1
            ? '1 weaker mark is hidden. Lower the confidence to see it.'
            : `${hidden} weaker marks are hidden. Lower the confidence to see them.`}
        </p>
      )}
      {best && <p className="track">{trackRecord(best.label)}</p>}

      <footer>
        <button className="button" onClick={onSave}>Save film as PNG</button>
        <p>Read in {Math.round(result.inference_ms)} ms. Student project, not for diagnosis.</p>
      </footer>
    </section>
  )
}
