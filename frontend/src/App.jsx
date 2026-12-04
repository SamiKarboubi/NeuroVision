import { useCallback, useEffect, useRef, useState } from 'react'
import Film from './components/Film.jsx'
import Record from './components/Record.jsx'
import Report from './components/Report.jsx'
import { readScan } from './lib/api.js'
import { percent } from './lib/marks.js'
import { saveFilm } from './lib/saveFilm.js'

// Test scans the model never saw during training.
const SAMPLES = ['glioma', 'meningioma', 'pituitary', 'no-tumor'].map((slug, index) => ({
  id: slug,
  name: `Sample ${index + 1}`,
  url: `/samples/${slug}.jpg`,
  status: 'new',
}))

// 0.45 gives the best F1 score on the test split.
const DEFAULTS = { threshold: 0.45, brightness: 1, contrast: 1, markStyle: 'pencil' }

const MARK_STYLES = [['pencil', 'Pencil'], ['box', 'Box'], ['off', 'Off']]

function Dial({ label, value, min, max, onChange }) {
  return (
    <label className="dial">
      <span>{label} <output>{percent(value)}</output></span>
      <input
        type="range" min={min} max={max} step="0.01" value={value}
        style={{ '--fill': `${((value - min) / (max - min)) * 100}%` }}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  )
}

export default function App() {
  const [films, setFilms] = useState(SAMPLES)
  const [activeId, setActiveId] = useState(SAMPLES[0].id)
  const [settings, setSettings] = useState(DEFAULTS)
  const [dragging, setDragging] = useState(false)
  const fileInput = useRef(null)
  const inProgress = useRef(new Set())

  const film = films.find((f) => f.id === activeId)
  const { threshold, brightness, contrast, markStyle } = settings
  const filter = `brightness(${brightness}) contrast(${contrast})`
  const detections = film.result?.detections.filter((d) => d.confidence >= threshold) ?? []
  const set = (key) => (value) => setSettings((current) => ({ ...current, [key]: value }))

  const read = useCallback(async (target) => {
    if (inProgress.current.has(target.id)) return
    inProgress.current.add(target.id)
    const patch = (values) =>
      setFilms((all) => all.map((f) => (f.id === target.id ? { ...f, ...values } : f)))

    patch({ status: 'reading' })
    try {
      const blob = await fetch(target.url).then((response) => response.blob())
      patch({ status: 'read', result: await readScan(blob, target.name) })
    } catch (error) {
      patch({ status: 'error', error: error.message })
    } finally {
      inProgress.current.delete(target.id)
    }
  }, [])

  // A film is read the first time it is clipped to the box.
  useEffect(() => {
    if (film.status === 'new') read(film)
  }, [film, read])

  const addFiles = useCallback((files) => {
    const added = [...files]
      .filter((file) => file.type.startsWith('image/'))
      .map((file) => {
        const url = URL.createObjectURL(file)
        return { id: url, name: file.name, url, status: 'new' }
      })
    if (!added.length) return
    setFilms((all) => [...added, ...all])
    setActiveId(added[0].id)
  }, [])

  // Scans can be dropped or pasted anywhere on the page.
  useEffect(() => {
    const onDrag = (event) => {
      if (!event.dataTransfer?.types.includes('Files')) return
      event.preventDefault()
      setDragging(event.type === 'dragover')
      if (event.type === 'drop') addFiles(event.dataTransfer.files)
    }
    const onLeave = (event) => event.relatedTarget === null && setDragging(false)
    const onPaste = (event) => addFiles(event.clipboardData.files)
    window.addEventListener('dragover', onDrag)
    window.addEventListener('drop', onDrag)
    window.addEventListener('dragleave', onLeave)
    window.addEventListener('paste', onPaste)
    return () => {
      window.removeEventListener('dragover', onDrag)
      window.removeEventListener('drop', onDrag)
      window.removeEventListener('dragleave', onLeave)
      window.removeEventListener('paste', onPaste)
    }
  }, [addFiles])

  return (
    <>
      <main className="room">
        <header>
          <h1>NeuroVision</h1>
          <p>Clip a brain MRI slice to the light box. The model circles the tumours it finds and says how sure it is.</p>
          <button className="button" onClick={() => fileInput.current.click()}>Add a scan</button>
          <input
            ref={fileInput} type="file" accept="image/*" multiple hidden
            onChange={(event) => {
              addFiles(event.target.files)
              event.target.value = ''
            }}
          />
        </header>

        <div className={`lightbox ${dragging ? 'dragging' : ''}`}>
          <nav className="bay rack" aria-label="Films">
            {films.map((f) => (
              <button
                key={f.id} className="thumb" aria-pressed={f.id === activeId}
                onClick={() => setActiveId(f.id)} title={f.name}
              >
                <img src={f.url} alt="" />
                <span>{f.name}</span>
              </button>
            ))}
          </nav>
          <div className="bay stage" key={film.id}>
            <Film film={film} detections={detections} markStyle={markStyle} filter={filter} />
          </div>
          <div className="bay desk">
            <Report
              film={film} detections={detections} threshold={threshold}
              onRetry={() => read(film)}
              onSave={() => saveFilm({ film, detections, markStyle, filter })}
            />
          </div>
          <div className="rail">
            <Dial label="Confidence needed" min={0.1} max={0.95} value={threshold} onChange={set('threshold')} />
            <Dial label="Brightness" min={0.5} max={2} value={brightness} onChange={set('brightness')} />
            <Dial label="Contrast" min={0.5} max={2} value={contrast} onChange={set('contrast')} />
            <fieldset>
              <legend>Marks</legend>
              {MARK_STYLES.map(([value, label]) => (
                <label key={value}>
                  <input
                    type="radio" name="marks" checked={markStyle === value}
                    onChange={() => set('markStyle')(value)}
                  />
                  <span>{label}</span>
                </label>
              ))}
            </fieldset>
            <button className="reset" onClick={() => setSettings(DEFAULTS)}>Reset</button>
          </div>
          {dragging && <p className="drop-hint">Drop the scan on the light box</p>}
        </div>
      </main>
      <Record />
    </>
  )
}
