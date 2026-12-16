import { findingLabel, surfaceFill, surfaceGlyph, surfaceInk } from './domain/findings'
import { isDeciduous, isUpper, layoutOf, surfaceLetter, surfaceName } from './domain/teeth'
import { TOOTH_SVG_CSS } from './toothSvgCss'

const ZONE_POINTS = {
  top: '18,8 82,8 68,34 32,34',
  right: '68,34 92,18 92,82 68,66',
  bottom: '32,66 68,66 82,92 18,92',
  left: '8,18 32,34 32,66 8,82',
  center: '32,34 68,34 68,66 32,66',
}

const ZONE_LABEL = {
  top: { x: 50, y: 22 },
  right: { x: 82, y: 52 },
  bottom: { x: 50, y: 80 },
  left: { x: 18, y: 52 },
  center: { x: 50, y: 52 },
}

const ZONES = ['top', 'right', 'bottom', 'left', 'center']

function zoneFill(finding, fdi) {
  if (finding === 'resinaBuenEstado') return `url(#hatch-blue-${fdi})`
  if (finding === 'resinaDesadaptada') return `url(#hatch-red-${fdi})`
  if (finding === 'obturacion') return `url(#dots-blue-${fdi})`
  return surfaceFill(finding)
}

export function Tooth({ fdi, record, tool, onSurface, onTooth }) {
  const layout = layoutOf(fdi)
  const upper = isUpper(fdi)
  const whole = record?.whole ?? null
  const number = (
    <button
      type="button"
      className={`odg-fdi${whole ? ` whole-${whole}` : ''}`}
      data-testid={`tooth-${fdi}`}
      onClick={() => onTooth(fdi)}
    >
      {fdi}
    </button>
  )

  return (
    <div className={`odg-tooth${isDeciduous(fdi) ? ' odg-deciduous' : ''}${upper ? ' odg-upper' : ' odg-lower'}`}>
      {upper ? number : null}
      <svg viewBox="0 0 100 100" role="group" aria-label={`Diente ${fdi}`}>
        <style>{TOOTH_SVG_CSS}</style>
        <defs>
          <pattern id={`hatch-blue-${fdi}`} patternUnits="userSpaceOnUse" width="7" height="7">
            <rect width="7" height="7" fill="#ffffff" />
            <line x1="0" y1="7" x2="7" y2="0" stroke="#1d4ed8" strokeWidth="1.4" />
          </pattern>
          <pattern id={`hatch-red-${fdi}`} patternUnits="userSpaceOnUse" width="7" height="7">
            <rect width="7" height="7" fill="#ffffff" />
            <line x1="0" y1="7" x2="7" y2="0" stroke="#dc2626" strokeWidth="1.4" />
          </pattern>
          <pattern id={`dots-blue-${fdi}`} patternUnits="userSpaceOnUse" width="6" height="6">
            <rect width="6" height="6" fill="#ffffff" />
            <circle cx="2" cy="2" r="1.1" fill="#1d4ed8" />
          </pattern>
        </defs>
        {ZONES.map((zone) => {
          const surface = layout[zone]
          const finding = record?.surfaces[surface]
          const blocked = tool === 'sellante' && surface !== 'oclusal'
          const name = surfaceName(fdi, surface)
          const label = finding
            ? `Cara ${name} del ${fdi}, ${findingLabel(finding)}`
            : `Cara ${name} del ${fdi}`
          const glyph = finding ? surfaceGlyph(finding) : surfaceLetter(fdi, surface)
          const point = ZONE_LABEL[zone]
          return (
            <g key={zone}>
              <polygon
                points={ZONE_POINTS[zone]}
                className={`zone${finding ? ` zone-${finding}` : ''}${blocked ? ' blocked' : ''}`}
                fill={zoneFill(finding, fdi)}
                role="button"
                tabIndex={0}
                aria-label={label}
                data-testid={`surface-${fdi}-${surface}`}
                onClick={() => onSurface(fdi, surface)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault()
                    onSurface(fdi, surface)
                  }
                }}
              />
              {glyph ? (
                <text
                  x={point.x}
                  y={point.y}
                  fill={surfaceInk(finding)}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  className="zone-letter"
                  pointerEvents="none"
                >
                  {glyph}
                </text>
              ) : null}
              {finding === 'amalgamaDesadaptada' ? (
                <line
                  x1={point.x - 7}
                  y1={point.y + 6}
                  x2={point.x + 7}
                  y2={point.y - 6}
                  className="mark-slash"
                  pointerEvents="none"
                />
              ) : null}
            </g>
          )
        })}
        {whole === 'endodoncia' || whole === 'endodonciaIndicada' ? (
          <line
            x1="50"
            y1="16"
            x2="50"
            y2="84"
            className={whole === 'endodoncia' ? 'mark-endo' : 'mark-endo-planned'}
            pointerEvents="none"
          />
        ) : null}
        {whole === 'restoRadicular' ? (
          <polygon
            points={upper ? '36,6 64,6 50,40' : '36,94 64,94 50,60'}
            className="mark-root"
            pointerEvents="none"
          />
        ) : null}
        {whole === 'fractura' ? (
          <polyline
            points="16,62 34,40 50,64 66,38 84,60"
            className="mark-fracture"
            pointerEvents="none"
          />
        ) : null}
        {whole === 'implante' ? (
          <g className="mark-implant" pointerEvents="none">
            <circle cx="50" cy="22" r="6" />
            <rect x="43" y="28" width="14" height="48" rx="2" />
            <line x1="43" y1="38" x2="57" y2="38" />
            <line x1="43" y1="48" x2="57" y2="48" />
            <line x1="43" y1="58" x2="57" y2="58" />
            <line x1="43" y1="68" x2="57" y2="68" />
          </g>
        ) : null}
        {whole === 'corona' || whole === 'coronaDesadaptada' ? (
          <circle
            cx="50"
            cy="50"
            r="46"
            className={whole === 'corona' ? 'mark-crown' : 'mark-crown-bad'}
            pointerEvents="none"
          />
        ) : null}
        {whole === 'sano' ? (
          <polyline points="30,52 44,68 72,34" className="mark-sound" pointerEvents="none" />
        ) : null}
        {whole === 'clinicamenteAusente' ? (
          <g className="mark-clinical-absent" pointerEvents="none">
            <circle cx="50" cy="50" r="26" />
            <line x1="20" y1="50" x2="80" y2="50" />
          </g>
        ) : null}
        {whole === 'ausente' || whole === 'extraccionIndicada' ? (
          <g className={whole === 'ausente' ? 'mark-absent' : 'mark-extract'} pointerEvents="none">
            <line x1="18" y1="18" x2="82" y2="82" />
            <line x1="82" y1="18" x2="18" y2="82" />
          </g>
        ) : null}
      </svg>
      {upper ? null : number}
    </div>
  )
}
