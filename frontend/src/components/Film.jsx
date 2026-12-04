import { layoutMarks } from '../lib/marks.js'

// The large film: the scan, its edge print, and the marks of the model.
export default function Film({ film, detections, markStyle, filter }) {
  const { result, status } = film
  const marks =
    result && markStyle !== 'off'
      ? layoutMarks(detections, result.width, result.height, markStyle)
      : []

  return (
    <figure className="film">
      <i className="clip" />
      <i className="clip" />
      <figcaption>
        <span>{film.name}</span>
        <span>{result && `${result.width} × ${result.height} px`}</span>
      </figcaption>
      <div className="scan">
        <img src={film.url} alt={`MRI slice ${film.name}`} style={{ filter }} />
        {result && (
          <svg
            viewBox={`0 0 ${result.width} ${result.height}`}
            role="img"
            aria-label={marks.map((mark) => mark.text).join(', ') || 'No marks'}
          >
            {/* Rough edges, like wax on glossy film. */}
            <filter id="wax" x="-20%" y="-20%" width="140%" height="140%">
              <feTurbulence type="fractalNoise" baseFrequency="0.35" numOctaves="2" seed="4" />
              <feDisplacementMap in="SourceGraphic" scale={result.width / 170} />
            </filter>
            {marks.map((mark) => (
              <g key={`${markStyle}-${mark.id}`} className={`mark ${markStyle}`}>
                {mark.path && (
                  <path
                    d={mark.path}
                    pathLength="1"
                    strokeWidth={mark.stroke}
                    filter={markStyle === 'pencil' ? 'url(#wax)' : undefined}
                  />
                )}
                <text x={mark.label.x} y={mark.label.y + mark.fontSize * 0.8} fontSize={mark.fontSize}>
                  {mark.text}
                </text>
              </g>
            ))}
          </svg>
        )}
        {status === 'reading' && <p className="reading">Reading the film…</p>}
      </div>
    </figure>
  )
}
