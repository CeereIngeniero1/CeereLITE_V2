export function toothCategory(tooth) {
  if (!tooth || tooth.whole === 'clinicamenteAusente') return null
  if (tooth.whole && MISSING.has(tooth.whole)) return 'missing'
  const findings = Object.values(tooth.surfaces).filter(Boolean)
  if (
    findings.some((item) => CARIOUS_SURFACE.has(item)) ||
    (tooth.whole && CARIOUS_WHOLE.has(tooth.whole))
  ) {
    return 'carious'
  }
  if (
    findings.some((item) => FILLED_SURFACE.has(item)) ||
    (tooth.whole && FILLED_WHOLE.has(tooth.whole))
  ) {
    return 'filled'
  }
  return null
}

const MISSING = new Set(['ausente', 'implante'])
const CARIOUS_WHOLE = new Set([
  'extraccionIndicada',
  'endodonciaIndicada',
  'restoRadicular',
  'fractura',
  'coronaDesadaptada',
])
const FILLED_WHOLE = new Set(['corona'])
const CARIOUS_SURFACE = new Set([
  'caries',
  'resinaIndicada',
  'resinaDesadaptada',
  'amalgamaDesadaptada',
])
const FILLED_SURFACE = new Set(['obturacion', 'resinaBuenEstado', 'amalgamaBuenEstado'])

export function summarize(teeth, chart) {
  const carious = []
  const filled = []
  const missing = []
  for (const fdi of teeth) {
    const category = toothCategory(chart[String(fdi)])
    if (category === 'carious') carious.push(fdi)
    else if (category === 'filled') filled.push(fdi)
    else if (category === 'missing') missing.push(fdi)
  }
  return {
    carious,
    filled,
    missing,
    total: carious.length + filled.length + missing.length,
    examined: teeth.length,
  }
}
