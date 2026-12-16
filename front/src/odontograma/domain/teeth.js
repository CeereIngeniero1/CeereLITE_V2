export const UPPER_PERMANENT_RIGHT = [18, 17, 16, 15, 14, 13, 12, 11]
export const UPPER_PERMANENT_LEFT = [21, 22, 23, 24, 25, 26, 27, 28]
export const UPPER_DECIDUOUS_RIGHT = [55, 54, 53, 52, 51]
export const UPPER_DECIDUOUS_LEFT = [61, 62, 63, 64, 65]
export const LOWER_DECIDUOUS_RIGHT = [85, 84, 83, 82, 81]
export const LOWER_DECIDUOUS_LEFT = [71, 72, 73, 74, 75]
export const LOWER_PERMANENT_RIGHT = [48, 47, 46, 45, 44, 43, 42, 41]
export const LOWER_PERMANENT_LEFT = [31, 32, 33, 34, 35, 36, 37, 38]

export const THIRD_MOLARS = [18, 28, 38, 48]

const PERMANENT = [
  ...UPPER_PERMANENT_RIGHT,
  ...UPPER_PERMANENT_LEFT,
  ...LOWER_PERMANENT_RIGHT,
  ...LOWER_PERMANENT_LEFT,
]

const DECIDUOUS = [
  ...UPPER_DECIDUOUS_RIGHT,
  ...UPPER_DECIDUOUS_LEFT,
  ...LOWER_DECIDUOUS_RIGHT,
  ...LOWER_DECIDUOUS_LEFT,
]

export const ALL_TEETH = [...PERMANENT, ...DECIDUOUS]

/** COP sobre 28 dientes: se dibujan los terceros molares, pero no entran al índice. */
export const COP_TEETH = PERMANENT.filter((fdi) => fdi % 10 !== 8)

/** ceo sobre los 20 temporales. */
export const CEO_TEETH = DECIDUOUS

const KNOWN = new Set(ALL_TEETH)

export function isKnownTooth(fdi) {
  return KNOWN.has(fdi)
}

export function quadrant(fdi) {
  return Math.floor(fdi / 10)
}

export function isUpper(fdi) {
  const q = quadrant(fdi)
  return q === 1 || q === 2 || q === 5 || q === 6
}

export function isDeciduous(fdi) {
  const q = quadrant(fdi)
  return q >= 5 && q <= 8
}

export function isAnterior(fdi) {
  const position = fdi % 10
  return position >= 1 && position <= 3
}

/**
 * En pantalla el lado derecho del paciente queda a la izquierda.
 * En esos cuadrantes la línea media está a la derecha del diente, así que mesial mira a la derecha.
 */
export function mesialOnRight(fdi) {
  const q = quadrant(fdi)
  return q === 1 || q === 4 || q === 5 || q === 8
}

export function layoutOf(fdi) {
  const upper = isUpper(fdi)
  const mesialRight = mesialOnRight(fdi)
  return {
    center: 'oclusal',
    top: upper ? 'vestibular' : 'lingual',
    bottom: upper ? 'lingual' : 'vestibular',
    left: mesialRight ? 'distal' : 'mesial',
    right: mesialRight ? 'mesial' : 'distal',
  }
}

export function surfaceLetter(fdi, surface) {
  if (surface === 'oclusal') return isAnterior(fdi) ? 'I' : 'O'
  if (surface === 'lingual') return isUpper(fdi) ? 'P' : 'L'
  if (surface === 'vestibular') return 'V'
  if (surface === 'mesial') return 'M'
  return 'D'
}

export function surfaceName(fdi, surface) {
  if (surface === 'oclusal') return isAnterior(fdi) ? 'incisal' : 'oclusal'
  if (surface === 'lingual') return isUpper(fdi) ? 'palatina' : 'lingual'
  if (surface === 'vestibular') return 'vestibular'
  if (surface === 'mesial') return 'mesial'
  return 'distal'
}
