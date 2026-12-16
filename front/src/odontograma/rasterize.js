import { TOOTH_SVG_CSS } from './toothSvgCss'

const SVG_NS = 'http://www.w3.org/2000/svg'

function relBox(el, rootRect) {
  const box = el.getBoundingClientRect()
  return {
    x: box.left - rootRect.left,
    y: box.top - rootRect.top,
    width: box.width,
    height: box.height,
  }
}

function addText(svg, el, rootRect, fill, anchor = 'start') {
  const box = relBox(el, rootRect)
  if (box.width < 1 || box.height < 1) return
  const text = document.createElementNS(SVG_NS, 'text')
  const x = anchor === 'end' ? box.x + box.width : box.x
  text.setAttribute('x', String(x))
  text.setAttribute('y', String(box.y + box.height * 0.78))
  text.setAttribute('fill', fill)
  text.setAttribute('text-anchor', anchor)
  text.setAttribute('font-size', `${Math.max(10, Math.round(box.height * 0.72))}px`)
  text.setAttribute('font-family', 'Segoe UI, sans-serif')
  text.setAttribute('font-weight', '650')
  text.textContent = (el.textContent || '').replace(/\s+/g, ' ').trim()
  svg.appendChild(text)
}

function flattenTooth(svg, toothSvg, rootRect) {
  const box = relBox(toothSvg, rootRect)
  if (box.width < 2 || box.height < 2) return
  const scale = Math.min(box.width, box.height) / 100
  const group = document.createElementNS(SVG_NS, 'g')
  group.setAttribute('transform', `translate(${box.x} ${box.y}) scale(${scale})`)
  for (const child of toothSvg.childNodes) {
    if (child.nodeType === 1 && child.nodeName.toLowerCase() === 'style') continue
    group.appendChild(child.cloneNode(true))
  }
  svg.appendChild(group)
}

function hasInk(canvas) {
  const probe = document.createElement('canvas')
  probe.width = 96
  probe.height = 54
  const ctx = probe.getContext('2d', { willReadFrequently: true })
  if (!ctx) return false
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, probe.width, probe.height)
  ctx.drawImage(canvas, 0, 0, probe.width, probe.height)
  const data = ctx.getImageData(0, 0, probe.width, probe.height).data
  let ink = 0
  for (let i = 0; i < data.length; i += 16) {
    if (data[i] < 245 || data[i + 1] < 245 || data[i + 2] < 245) ink += 1
  }
  return ink >= 24
}

/**
 * Arma un SVG autónomo con el dibujo visible y lo rasteriza a JPG.
 * @param {HTMLElement} root
 * @returns {Promise<Blob>}
 */
export async function rasterizeOdontogram(root) {
  if (!root) throw new Error('No está visible el odontograma para guardar')
  const rootRect = root.getBoundingClientRect()
  const width = Math.ceil(Math.max(rootRect.width, root.scrollWidth))
  const height = Math.ceil(Math.max(rootRect.height, root.scrollHeight))
  if (width < 40 || height < 40) {
    throw new Error('El odontograma todavía no tiene tamaño para exportarse')
  }

  const svg = document.createElementNS(SVG_NS, 'svg')
  svg.setAttribute('xmlns', SVG_NS)
  svg.setAttribute('width', String(width))
  svg.setAttribute('height', String(height))
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`)

  const style = document.createElementNS(SVG_NS, 'style')
  style.textContent = TOOTH_SVG_CSS
  svg.appendChild(style)

  const background = document.createElementNS(SVG_NS, 'rect')
  background.setAttribute('width', '100%')
  background.setAttribute('height', '100%')
  background.setAttribute('fill', '#ffffff')
  svg.appendChild(background)

  const owner = root.querySelector('.odg-chart-owner')
  if (owner) addText(svg, owner, rootRect, '#0f172a')
  root.querySelectorAll('.odg-row-label').forEach((el) => {
    addText(svg, el, rootRect, '#64748b')
  })
  root.querySelectorAll('.odg-orientation span').forEach((el, index) => {
    addText(svg, el, rootRect, '#64748b', index === 0 ? 'end' : 'start')
  })
  root.querySelectorAll('.odg-midline').forEach((el) => {
    const box = relBox(el, rootRect)
    const line = document.createElementNS(SVG_NS, 'rect')
    line.setAttribute('x', String(box.x))
    line.setAttribute('y', String(box.y))
    line.setAttribute('width', String(Math.max(box.width, 1)))
    line.setAttribute('height', String(box.height))
    line.setAttribute('fill', '#cbd5e1')
    svg.appendChild(line)
  })
  root.querySelectorAll('.odg-fdi').forEach((el) => {
    addText(svg, el, rootRect, getComputedStyle(el).color || '#0f172a')
  })
  root.querySelectorAll('.odg-tooth svg').forEach((toothSvg) => {
    flattenTooth(svg, toothSvg, rootRect)
  })

  const xml = new XMLSerializer().serializeToString(svg)
  const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml;charset=utf-8' }))
  try {
    const image = new Image()
    image.decoding = 'sync'
    await new Promise((resolve, reject) => {
      image.onload = () => resolve()
      image.onerror = () => reject(new Error('No se pudo dibujar el odontograma'))
      image.src = url
    })
    if (!image.naturalWidth || !image.naturalHeight) {
      throw new Error('No se pudo dibujar el odontograma')
    }
    const scale = 2
    const canvas = document.createElement('canvas')
    canvas.width = width * scale
    canvas.height = height * scale
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('No se pudo preparar la imagen del odontograma')
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
    if (!hasInk(canvas)) {
      throw new Error('La imagen del odontograma salió en blanco')
    }
    const blob = await new Promise((resolve) => {
      canvas.toBlob(resolve, 'image/jpeg', 0.86)
    })
    if (!blob || blob.size < 4000) {
      throw new Error('No se pudo generar el JPG del odontograma')
    }
    return blob
  } finally {
    URL.revokeObjectURL(url)
  }
}
