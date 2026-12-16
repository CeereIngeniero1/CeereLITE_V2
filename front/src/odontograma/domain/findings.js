import { SURFACE_FINDINGS } from './types'

export const TOOLS = [
  {
    id: 'resinaIndicada',
    label: 'Resina indicada',
    scope: 'surface',
    swatch: '#fecaca',
    hint: 'Clic en una cara. Está por hacer y cuenta como cariado.',
  },
  {
    id: 'resinaBuenEstado',
    label: 'Resina en buen estado',
    scope: 'surface',
    swatch: '#bfdbfe',
    hint: 'Clic en una cara. Cuenta como obturado si el diente no tiene patología.',
  },
  {
    id: 'resinaDesadaptada',
    label: 'Resina desadaptada',
    scope: 'surface',
    swatch: '#dc2626',
    hint: 'Clic en una cara. La resina falló y cuenta como cariado.',
  },
  {
    id: 'amalgamaBuenEstado',
    label: 'Amalgama en buen estado',
    scope: 'surface',
    swatch: '#1d4ed8',
    hint: 'Clic en una cara. Cuenta como obturado si el diente no tiene patología.',
  },
  {
    id: 'amalgamaDesadaptada',
    label: 'Amalgama desadaptada',
    scope: 'surface',
    swatch: '#991b1b',
    hint: 'Clic en una cara. La amalgama falló y cuenta como cariado.',
  },
  {
    id: 'caries',
    label: 'Caries',
    scope: 'surface',
    swatch: '#dc2626',
    hint: 'Clic en una cara. Otro clic con caries la quita. Cuenta como cariado.',
  },
  {
    id: 'obturacion',
    label: 'Obturación',
    scope: 'surface',
    swatch: '#1d4ed8',
    hint: 'Clic en una cara. Cuenta como obturado solo si el diente no tiene patología.',
  },
  {
    id: 'sellante',
    label: 'Sellante',
    scope: 'surface',
    swatch: '#14b8a6',
    hint: 'Solo en la cara oclusal o incisal. No entra al COP ni al ceo.',
  },
  {
    id: 'endodonciaIndicada',
    label: 'Endodoncia indicada',
    scope: 'tooth',
    swatch: '#dc2626',
    hint: 'Clic en el número del diente. Está por hacer y cuenta como cariado.',
  },
  {
    id: 'ausente',
    label: 'Ausente',
    scope: 'tooth',
    swatch: '#1d4ed8',
    hint: 'Clic en el número del diente. Cuenta como perdido o extraído.',
  },
  {
    id: 'restoRadicular',
    label: 'Resto radicular',
    scope: 'tooth',
    swatch: '#dc2626',
    hint: 'Clic en el número del diente. El resto sigue presente y cuenta como cariado.',
  },
  {
    id: 'fractura',
    label: 'Fractura dental',
    scope: 'tooth',
    swatch: '#dc2626',
    hint: 'Clic en el número del diente. Cuenta como cariado.',
  },
  {
    id: 'coronaDesadaptada',
    label: 'Corona desadaptada',
    scope: 'tooth',
    swatch: '#dc2626',
    hint: 'Clic en el número del diente. La corona falló y cuenta como cariado.',
  },
  {
    id: 'corona',
    label: 'Corona en buen estado',
    scope: 'tooth',
    swatch: '#1d4ed8',
    hint: 'Clic en el número del diente. Cuenta como obturado si no hay patología.',
  },
  {
    id: 'sano',
    label: 'Sano',
    scope: 'tooth',
    swatch: '#16a34a',
    hint: 'Clic en el número del diente. No entra al COP ni al ceo.',
  },
  {
    id: 'clinicamenteAusente',
    label: 'Clínicamente ausente',
    scope: 'tooth',
    swatch: '#94a3b8',
    hint: 'Clic en el número del diente. No está en boca y no cuenta como perdido.',
  },
  {
    id: 'extraccionIndicada',
    label: 'Extracción indicada',
    scope: 'tooth',
    swatch: '#dc2626',
    hint: 'Clic en el número del diente. Sigue presente y cuenta como cariado.',
  },
  {
    id: 'endodoncia',
    label: 'Endodoncia realizada',
    scope: 'tooth',
    swatch: '#0f172a',
    hint: 'Clic en el número del diente. No cambia el índice por sí sola.',
  },
  {
    id: 'implante',
    label: 'Implante',
    scope: 'tooth',
    swatch: '#64748b',
    hint: 'Clic en el número del diente. El diente natural no está: cuenta como perdido.',
  },
  {
    id: 'borrar',
    label: 'Borrar diente',
    scope: 'tooth',
    swatch: '#e2e8f0',
    hint: 'Clic en el número del diente para quitar todas sus marcas.',
  },
]

const SURFACE_FILL = {
  resinaIndicada: '#ffffff',
  resinaBuenEstado: '#ffffff',
  resinaDesadaptada: '#ffffff',
  amalgamaBuenEstado: '#1d4ed8',
  amalgamaDesadaptada: '#1d4ed8',
  caries: '#dc2626',
  obturacion: '#ffffff',
  sellante: '#ffffff',
}

const SURFACE_INK = {
  resinaIndicada: '#b91c1c',
  resinaBuenEstado: '#1d4ed8',
  resinaDesadaptada: '#991b1b',
  amalgamaBuenEstado: '#ffffff',
  amalgamaDesadaptada: '#ffffff',
  caries: '#ffffff',
  obturacion: '#1e3a8a',
  sellante: '#0f766e',
}

export function surfaceGlyph(finding) {
  switch (finding) {
    case 'resinaIndicada':
    case 'resinaBuenEstado':
    case 'resinaDesadaptada':
      return 'R'
    case 'amalgamaBuenEstado':
    case 'amalgamaDesadaptada':
      return 'A'
    case 'obturacion':
      return '●'
    case 'sellante':
      return 'S'
    case 'caries':
      return ''
    default:
      return ''
  }
}

export function surfaceFill(finding) {
  return finding ? SURFACE_FILL[finding] : '#ffffff'
}

export function surfaceInk(finding) {
  return finding ? SURFACE_INK[finding] : '#64748b'
}

const CLEARS_SURFACES = new Set([
  'ausente',
  'implante',
  'clinicamenteAusente',
  'restoRadicular',
  'sano',
])

export function clearsSurfaces(whole) {
  return whole !== null && CLEARS_SURFACES.has(whole)
}

export const SURFACE_TOOLS = TOOLS.filter((tool) => tool.scope === 'surface')
export const TOOTH_TOOLS = TOOLS.filter((tool) => tool.scope === 'tooth')

const FINDING_LABEL = {
  resinaIndicada: 'resina indicada',
  resinaBuenEstado: 'resina en buen estado',
  resinaDesadaptada: 'resina desadaptada',
  amalgamaBuenEstado: 'amalgama en buen estado',
  amalgamaDesadaptada: 'amalgama desadaptada',
  caries: 'caries',
  obturacion: 'obturación',
  sellante: 'sellante',
  endodonciaIndicada: 'endodoncia indicada',
  ausente: 'ausente',
  restoRadicular: 'resto radicular',
  fractura: 'fractura dental',
  coronaDesadaptada: 'corona desadaptada',
  corona: 'corona en buen estado',
  sano: 'sano',
  clinicamenteAusente: 'clínicamente ausente',
  extraccionIndicada: 'extracción indicada',
  endodoncia: 'endodoncia realizada',
  implante: 'implante',
}

export function findingLabel(id) {
  return FINDING_LABEL[id]
}

export function toolById(id) {
  const tool = TOOLS.find((item) => item.id === id)
  if (!tool) throw new Error(`Hallazgo desconocido: ${id}`)
  return tool
}

export function isSurfaceTool(tool) {
  return SURFACE_FINDINGS.includes(tool)
}
