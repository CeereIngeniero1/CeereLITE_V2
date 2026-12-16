import { SURFACE_FINDINGS, SURFACE_IDS, TOOTH_FINDINGS } from './types'
import { clearsSurfaces } from './findings'
import { isKnownTooth } from './teeth'

const SURFACE_SET = new Set(SURFACE_FINDINGS)
const TOOTH_SET = new Set(TOOTH_FINDINGS)

export function sanitizeChart(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  const result = {}
  for (const [key, raw] of Object.entries(value)) {
    const fdi = Number(key)
    if (!isKnownTooth(fdi) || !raw || typeof raw !== 'object') continue
    const surfaces = {}
    if (raw.surfaces && typeof raw.surfaces === 'object') {
      for (const id of SURFACE_IDS) {
        const finding = raw.surfaces[id]
        if (typeof finding !== 'string' || !SURFACE_SET.has(finding)) continue
        if (finding === 'sellante' && id !== 'oclusal') continue
        surfaces[id] = finding
      }
    }
    const whole =
      typeof raw.whole === 'string' && TOOTH_SET.has(raw.whole) ? raw.whole : null
    if (clearsSurfaces(whole)) {
      result[String(fdi)] = { surfaces: {}, whole }
    } else if (whole || Object.keys(surfaces).length > 0) {
      result[String(fdi)] = { surfaces, whole }
    }
  }
  return result
}
