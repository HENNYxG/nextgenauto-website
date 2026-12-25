import React from 'react'

// Original drawing of a two-lane roundabout (right-hand traffic, seen from
// above, driver arriving from the bottom). The words live in
// drivingGuideContent.js; the arrow numbers match the list under the picture.
const EXIT_COLORS = ['#ffd43b', '#5cc8ff', '#ff9466']
const EXIT_PATHS = [
  'M373 540V500C373 430 430 373 500 373H522',
  'M357 540V490C357 450 392 430 418 399A154 154 0 0 0 418 201C392 170 357 150 357 110V78',
  'M327 540V490C327 440 335 411 364 391A111 111 0 1 0 209 236C189 265 160 273 110 273H78',
]
const EXIT_BADGES = [[568, 373], [357, 32], [32, 273]]
const ASPHALT = '#3b4149'

function CarShape({ transform, fill }) {
  return (
    <g transform={transform}>
      <rect x="-13" y="-24" width="26" height="48" rx="8" fill={fill} stroke="#14171a" strokeWidth="2" />
      <rect x="-9" y="-13" width="18" height="10" rx="3" fill="#14171a" />
      <rect x="-8" y="10" width="16" height="7" rx="2.5" fill="#14171a" />
    </g>
  )
}

export default function RoundaboutDiagram({ content }) {
  const markerId = React.useId()
  return (
    <figure className="roundabout-diagram">
      <figcaption className="roundabout-diagram-title">{content.title}</figcaption>
      <div className="roundabout-diagram-body">
        <svg viewBox="0 0 600 600" role="img" aria-label={content.alt}>
          <defs>
            {EXIT_COLORS.map((color, index) => (
              <marker key={color} id={`${markerId}-${index}`} viewBox="0 0 10 10" refX="4" refY="5" markerWidth="3" markerHeight="3" orient="auto">
                <path d="M0 0L10 5L0 10Z" fill={color} />
              </marker>
            ))}
            <marker id={`${markerId}-first`} viewBox="0 0 10 10" refX="4" refY="5" markerWidth="3.4" markerHeight="3.4" orient="auto">
              <path d="M0 0L10 5L0 10Z" fill="#fff" />
            </marker>
          </defs>
          <rect width="600" height="600" rx="24" fill="#dcebd3" />
          {[0, 90, 180, 270].map((angle) => (
            <g key={angle} transform={`rotate(${angle} 300 300)`}>
              <path d="M216 600V400H384V600Z" fill={ASPHALT} />
              <path d="M384 505Q388 455 424 424Q455 388 505 384H384Z" fill={ASPHALT} />
            </g>
          ))}
          <circle cx="300" cy="300" r="176" fill={ASPHALT} />
          {[0, 90, 180, 270].map((angle) => (
            <g key={angle} transform={`rotate(${angle} 300 300)`}>
              <path d="M294 600H306L314 490Q300 484 286 490Z" fill="#dcebd3" />
              <path d="M346 600V486M254 600V486" stroke="#fff" strokeOpacity=".65" strokeWidth="3" strokeDasharray="14 12" />
              <path d="M314 481A182 182 0 0 0 384 461" fill="none" stroke="#fff" strokeWidth="8" strokeDasharray="8 6" />
            </g>
          ))}
          <circle cx="300" cy="300" r="132" fill="none" stroke="#fff" strokeOpacity=".65" strokeWidth="3" strokeDasharray="14 12" />
          <circle cx="300" cy="300" r="88" fill="#b9d8a8" stroke="#f4f1e6" strokeWidth="8" />
          {EXIT_PATHS.map((path, index) => (
            <path key={path} d={path} fill="none" stroke={EXIT_COLORS[index]} strokeWidth="9" strokeLinejoin="round" markerEnd={`url(#${markerId}-${index})`} />
          ))}
          {EXIT_BADGES.map(([x, y], index) => (
            <g key={x}>
              <circle cx={x} cy={y} r="24" fill={EXIT_COLORS[index]} stroke="#14171a" strokeWidth="3" />
              <text x={x} y={y + 10} textAnchor="middle" fontSize="28" fontWeight="700" fill="#14171a">{index + 1}</text>
            </g>
          ))}
          <path d="M207 422A154 154 0 0 0 284 453" fill="none" stroke="#fff" strokeWidth="7" markerEnd={`url(#${markerId}-first)`} />
          <CarShape transform="translate(184 401) rotate(131)" fill="#fff" />
          <path d="M120 466L160 424" stroke="#14171a" strokeWidth="3" />
          <CarShape transform="translate(365 566)" fill={EXIT_COLORS[0]} />
          <CarShape transform="translate(327 566)" fill={EXIT_COLORS[2]} />
          <g fontSize="25" fontWeight="700" fill="#14171a">
            {content.firstLabel.map((line, index) => <text key={line} x="18" y={492 + index * 30}>{line}</text>)}
            {content.youLabel.map((line, index) => <text key={line} x="402" y={542 + index * 30}>{line}</text>)}
          </g>
        </svg>
        <div className="roundabout-diagram-key">
          <p>{content.yield}</p>
          <ol>
            {content.exits.map(([exit, lane], index) => (
              <li key={exit}>
                <span className="roundabout-diagram-number" style={{ background: EXIT_COLORS[index] }} aria-hidden="true">{index + 1}</span>
                <span><strong>{exit}</strong> {lane}</span>
              </li>
            ))}
          </ol>
          <p className="roundabout-diagram-note">{content.note}</p>
        </div>
      </div>
    </figure>
  )
}
