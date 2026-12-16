export const SURFACE_IDS = ['mesial', 'distal', 'vestibular', 'lingual', 'oclusal']

export const SURFACE_FINDINGS = [
  'resinaIndicada',
  'resinaBuenEstado',
  'resinaDesadaptada',
  'amalgamaBuenEstado',
  'amalgamaDesadaptada',
  'caries',
  'obturacion',
  'sellante',
]

export const TOOTH_FINDINGS = [
  'endodonciaIndicada',
  'ausente',
  'restoRadicular',
  'fractura',
  'coronaDesadaptada',
  'corona',
  'sano',
  'clinicamenteAusente',
  'extraccionIndicada',
  'endodoncia',
  'implante',
]

export function emptyTooth() {
  return { surfaces: {}, whole: null }
}
