import metrics from '../metrics.json'

const { images, map50, classes } = metrics.clean_test

const ROWS = [
  ['Glioma', 'gliomas'],
  ['Meningioma', 'meningiomas'],
  ['Pituitary', 'pituitary tumours'],
  ['No Tumor', 'scans without a tumour'],
].map(([label, plural]) => ({
  label,
  plural,
  found: Math.round(classes[label].recall * 100),
  right: Math.round(classes[label].precision * 100),
}))

const WORST = ROWS.reduce((a, b) => (b.found < a.found ? b : a))

// Each class is a panel of 100 lamps. A dark lamp is a case the model missed.
export default function Record() {
  return (
    <section className="record">
      <h2>Out of 100 {WORST.plural}, it misses {100 - WORST.found}</h2>
      <p>
        Every dark lamp is a case the model missed. Measured on {images} test scans that appear in
        neither the training nor the validation data, scaled to 100 per type. Overall mAP50: {map50.toFixed(2)}.
      </p>
      <ul>
        {ROWS.map(({ label, plural, found, right }) => (
          <li key={label}>
            <div className="lamps" role="img" aria-label={`${found} of 100 ${plural} found`}>
              {Array.from({ length: 100 }, (_, i) => <i key={i} className={i < found ? 'lit' : ''} />)}
            </div>
            <h3>{found} of 100 {plural} found</h3>
            <p>When it says “{label}”, it is right {right} times out of 100.</p>
          </li>
        ))}
      </ul>
    </section>
  )
}
