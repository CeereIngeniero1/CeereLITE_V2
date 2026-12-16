import { clearsSurfaces, isSurfaceTool } from './findings'

function writeTooth(chart, key, tooth) {
  const next = { ...chart }
  if (!tooth.whole && Object.keys(tooth.surfaces).length === 0) delete next[key]
  else next[key] = tooth
  return next
}

export function applyTool(chart, fdi, target, tool) {
  const key = String(fdi)
  const current = chart[key] ?? { surfaces: {}, whole: null }

  if (tool === 'borrar') {
    if (target.kind !== 'tooth' || !(key in chart)) return chart
    const next = { ...chart }
    delete next[key]
    return next
  }

  if (isSurfaceTool(tool)) {
    if (target.kind !== 'surface') return chart
    if (tool === 'sellante' && target.surface !== 'oclusal') return chart
    const surfaces = { ...current.surfaces }
    if (surfaces[target.surface] === tool) delete surfaces[target.surface]
    else surfaces[target.surface] = tool
    const whole = clearsSurfaces(current.whole) ? null : current.whole
    return writeTooth(chart, key, { surfaces, whole })
  }

  if (target.kind !== 'tooth') return chart
  if (current.whole === tool) {
    return writeTooth(chart, key, { surfaces: current.surfaces, whole: null })
  }
  if (clearsSurfaces(tool)) {
    return writeTooth(chart, key, { surfaces: {}, whole: tool })
  }
  return writeTooth(chart, key, { surfaces: current.surfaces, whole: tool })
}
