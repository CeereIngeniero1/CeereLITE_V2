function SwatchShape({ id }) {
  switch (id) {
    case 'resinaIndicada':
      return (
        <>
          <rect x="3" y="3" width="18" height="18" fill="#fff" stroke="#dc2626" strokeWidth="2" />
          <Glyph color="#b91c1c">R</Glyph>
        </>
      )
    case 'resinaBuenEstado':
      return (
        <>
          <rect x="3" y="3" width="18" height="18" fill="#fff" stroke="#1d4ed8" strokeWidth="1.6" />
          <Hatch color="#1d4ed8" />
          <Glyph color="#1d4ed8">R</Glyph>
        </>
      )
    case 'resinaDesadaptada':
      return (
        <>
          <rect x="3" y="3" width="18" height="18" fill="#fff" stroke="#dc2626" strokeWidth="1.6" />
          <Hatch color="#dc2626" />
          <Glyph color="#991b1b">R</Glyph>
        </>
      )
    case 'amalgamaBuenEstado':
      return (
        <>
          <rect x="3" y="3" width="18" height="18" fill="#1d4ed8" stroke="#1e3a8a" strokeWidth="1.4" />
          <Glyph color="#ffffff">A</Glyph>
        </>
      )
    case 'amalgamaDesadaptada':
      return (
        <>
          <rect x="3" y="3" width="18" height="18" fill="#1d4ed8" stroke="#dc2626" strokeWidth="2" />
          <Glyph color="#ffffff">A</Glyph>
          <line x1="4" y1="20" x2="20" y2="4" stroke="#dc2626" strokeWidth="2" />
        </>
      )
    case 'caries':
      return <rect x="3" y="3" width="18" height="18" fill="#dc2626" stroke="#991b1b" strokeWidth="1.4" />
    case 'obturacion':
      return (
        <>
          <rect x="3" y="3" width="18" height="18" fill="#fff" stroke="#1d4ed8" strokeWidth="1.6" />
          <circle cx="8" cy="8" r="1.3" fill="#1d4ed8" />
          <circle cx="14" cy="8" r="1.3" fill="#1d4ed8" />
          <circle cx="8" cy="14" r="1.3" fill="#1d4ed8" />
          <circle cx="14" cy="14" r="1.3" fill="#1d4ed8" />
          <circle cx="11" cy="11" r="1.3" fill="#1d4ed8" />
        </>
      )
    case 'sellante':
      return (
        <>
          <circle cx="12" cy="12" r="7" fill="#fff" stroke="#0f766e" strokeWidth="2" />
          <Glyph color="#0f766e">S</Glyph>
        </>
      )
    case 'endodonciaIndicada':
      return (
        <line
          x1="12"
          y1="3"
          x2="12"
          y2="21"
          stroke="#dc2626"
          strokeWidth="2.4"
          strokeDasharray="3 2"
          strokeLinecap="round"
        />
      )
    case 'endodoncia':
      return <line x1="12" y1="3" x2="12" y2="21" stroke="#0f172a" strokeWidth="2.6" strokeLinecap="round" />
    case 'ausente':
      return <Cross color="#1d4ed8" />
    case 'extraccionIndicada':
      return <Cross color="#dc2626" />
    case 'clinicamenteAusente':
      return (
        <>
          <circle cx="12" cy="12" r="7" fill="none" stroke="#475569" strokeWidth="2" />
          <line x1="4" y1="12" x2="20" y2="12" stroke="#475569" strokeWidth="2" strokeLinecap="round" />
        </>
      )
    case 'restoRadicular':
      return <polygon points="12,3 20,21 4,21" fill="#dc2626" />
    case 'fractura':
      return (
        <polyline
          points="3,16 8,8 12,16 16,8 21,16"
          fill="none"
          stroke="#dc2626"
          strokeWidth="2.2"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      )
    case 'corona':
      return <circle cx="12" cy="12" r="8" fill="none" stroke="#1d4ed8" strokeWidth="2.4" />
    case 'coronaDesadaptada':
      return (
        <circle cx="12" cy="12" r="8" fill="none" stroke="#dc2626" strokeWidth="2.4" strokeDasharray="3.2 2.2" />
      )
    case 'sano':
      return (
        <polyline
          points="5,12 10,18 19,6"
          fill="none"
          stroke="#16a34a"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )
    case 'implante':
      return (
        <>
          <circle cx="12" cy="5" r="2.2" fill="#cbd5e1" stroke="#334155" strokeWidth="1.4" />
          <rect x="9" y="7" width="6" height="13" rx="1" fill="#e2e8f0" stroke="#334155" strokeWidth="1.4" />
          <line x1="9" y1="11" x2="15" y2="11" stroke="#334155" strokeWidth="1.2" />
          <line x1="9" y1="14" x2="15" y2="14" stroke="#334155" strokeWidth="1.2" />
          <line x1="9" y1="17" x2="15" y2="17" stroke="#334155" strokeWidth="1.2" />
        </>
      )
    case 'borrar':
      return <rect x="4" y="4" width="16" height="16" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.6" />
    default:
      return null
  }
}

function Glyph({ color, children }) {
  return (
    <text
      x="12"
      y="16.5"
      textAnchor="middle"
      fontSize="11"
      fontWeight="700"
      fontFamily="Segoe UI, sans-serif"
      fill={color}
    >
      {children}
    </text>
  )
}

function Hatch({ color }) {
  return (
    <g stroke={color} strokeWidth="1.3">
      <line x1="3" y1="15" x2="15" y2="3" />
      <line x1="3" y1="9" x2="9" y2="3" />
      <line x1="9" y1="21" x2="21" y2="9" />
      <line x1="15" y1="21" x2="21" y2="15" />
    </g>
  )
}

function Cross({ color }) {
  return (
    <g stroke={color} strokeWidth="2.5" strokeLinecap="round">
      <line x1="5" y1="5" x2="19" y2="19" />
      <line x1="19" y1="5" x2="5" y2="19" />
    </g>
  )
}

export function FindingSwatch({ id }) {
  return (
    <svg className="odg-swatch" viewBox="0 0 24 24" aria-hidden="true">
      <SwatchShape id={id} />
    </svg>
  )
}
