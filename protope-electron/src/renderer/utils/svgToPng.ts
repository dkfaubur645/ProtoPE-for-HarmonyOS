const PNG_SCALE = 3

const SYSTEM_FONT =
  'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'

function parseSvgDimensions(svg: SVGSVGElement): { width: number; height: number } {
  const viewBox = svg.getAttribute('viewBox')?.split(/\s+/).map(Number)
  if (viewBox && viewBox.length === 4) {
    return { width: viewBox[2] || 800, height: viewBox[3] || 600 }
  }

  const width = parseFloat(svg.getAttribute('width') ?? '800')
  const height = parseFloat(svg.getAttribute('height') ?? '600')
  return {
    width: Number.isFinite(width) ? width : 800,
    height: Number.isFinite(height) ? height : 600
  }
}

function getHref(element: Element): string {
  return (
    element.getAttribute('href') ??
    element.getAttribute('xlink:href') ??
    element.getAttributeNS('http://www.w3.org/1999/xlink', 'href') ??
    ''
  )
}

function isExternalResource(href: string): boolean {
  if (!href) return false
  return /^https?:|^\/\//.test(href)
}

function isTransparentColor(value: string): boolean {
  return !value || value === 'none' || value === 'transparent' || value === 'rgba(0, 0, 0, 0)'
}

function removeExternalResources(svg: SVGSVGElement): void {
  svg.querySelectorAll('image').forEach((node) => {
    if (isExternalResource(getHref(node))) node.remove()
  })

  svg.querySelectorAll('use').forEach((node) => {
    if (isExternalResource(getHref(node))) node.remove()
  })
}

function replaceForeignObjectWithText(
  source: SVGForeignObjectElement,
  target: SVGForeignObjectElement
): void {
  const labelNode =
    source.querySelector('.nodeLabel, .label, .edgeLabel, span, p, div') ?? source
  const computed = window.getComputedStyle(labelNode)
  const text = source.textContent?.trim()
  if (!text) {
    target.remove()
    return
  }

  const x = parseFloat(target.getAttribute('x') ?? '0')
  const y = parseFloat(target.getAttribute('y') ?? '0')
  const width = parseFloat(target.getAttribute('width') ?? '0')
  const height = parseFloat(target.getAttribute('height') ?? '0')

  const textEl = document.createElementNS('http://www.w3.org/2000/svg', 'text')
  textEl.setAttribute('x', String(x + width / 2))
  textEl.setAttribute('y', String(y + height / 2))
  textEl.setAttribute('text-anchor', 'middle')
  textEl.setAttribute('dominant-baseline', 'middle')
  textEl.setAttribute('font-family', computed.fontFamily || SYSTEM_FONT)
  textEl.setAttribute('font-size', computed.fontSize || '14px')
  textEl.setAttribute(
    'fill',
    !isTransparentColor(computed.fill) ? computed.fill : computed.color || '#333333'
  )

  const lines = text.split('\n').map((line) => line.trim()).filter(Boolean)
  if (lines.length <= 1) {
    textEl.textContent = text
  } else {
    lines.forEach((line, index) => {
      const tspan = document.createElementNS('http://www.w3.org/2000/svg', 'tspan')
      tspan.setAttribute('x', String(x + width / 2))
      tspan.setAttribute('dy', index === 0 ? '0' : '1.2em')
      tspan.textContent = line
      textEl.appendChild(tspan)
    })
  }

  target.parentNode?.replaceChild(textEl, target)
}

function isStrokeOnlyElement(source: Element, computed: CSSStyleDeclaration): boolean {
  const tag = source.tagName.toLowerCase()
  if (tag !== 'path' && tag !== 'line' && tag !== 'polyline') return false

  const className = `${source.getAttribute('class') ?? ''} ${source.parentElement?.getAttribute('class') ?? ''}`
  if (/edge|flowchart-link|link-path|connection|messageLine|transition/i.test(className)) {
    return true
  }

  if (source.getAttribute('fill') === 'none') return true

  const hasStroke = Boolean(computed.stroke && computed.stroke !== 'none')
  if (!hasStroke) return false

  if (isTransparentColor(computed.fill)) return true

  // Mermaid edges use stroke only; inherited fill should not be applied.
  if (tag === 'path' && !source.getAttribute('fill')) {
    return true
  }

  return false
}

function applyInlineStyles(source: Element, target: Element): void {
  const computed = window.getComputedStyle(source)
  const tag = source.tagName.toLowerCase()

  if (isStrokeOnlyElement(source, computed)) {
    target.setAttribute('fill', 'none')
  } else if (!isTransparentColor(computed.fill)) {
    target.setAttribute('fill', computed.fill)
  } else if (tag === 'text' || tag === 'tspan') {
    target.setAttribute('fill', computed.color || '#333333')
  } else if (tag === 'path' || tag === 'line' || tag === 'polyline') {
    target.setAttribute('fill', 'none')
  }

  if (computed.stroke && computed.stroke !== 'none') {
    target.setAttribute('stroke', computed.stroke)
  }
  if (computed.strokeWidth && computed.strokeWidth !== '0px') {
    target.setAttribute('stroke-width', computed.strokeWidth)
  }
  if (computed.opacity && computed.opacity !== '1') {
    target.setAttribute('opacity', computed.opacity)
  }

  if (tag === 'text' || tag === 'tspan') {
    target.setAttribute('font-family', computed.fontFamily || SYSTEM_FONT)
    target.setAttribute('font-size', computed.fontSize || '14px')
    if (computed.fontWeight && computed.fontWeight !== '400') {
      target.setAttribute('font-weight', computed.fontWeight)
    }
    const textAnchor = computed.getPropertyValue('text-anchor')
    if (textAnchor) {
      target.setAttribute('text-anchor', textAnchor)
    }
  }

  target.removeAttribute('class')
  target.removeAttribute('style')
}

function inlineStylesRecursive(source: Element, target: Element): void {
  applyInlineStyles(source, target)

  const sourceChildren = Array.from(source.children)
  const targetChildren = Array.from(target.children)
  for (let index = 0; index < sourceChildren.length; index += 1) {
    const sourceChild = sourceChildren[index]
    const targetChild = targetChildren[index]
    if (sourceChild && targetChild) {
      inlineStylesRecursive(sourceChild, targetChild)
    }
  }
}

/** Prepare a live SVG for raster export with resolved text colors and fonts. */
export function prepareSvgElementForExport(sourceSvg: SVGSVGElement): SVGSVGElement {
  const clone = sourceSvg.cloneNode(true) as SVGSVGElement

  inlineStylesRecursive(sourceSvg, clone)

  const sourceForeignObjects = Array.from(sourceSvg.querySelectorAll('foreignObject'))
  const cloneForeignObjects = Array.from(clone.querySelectorAll('foreignObject'))
  cloneForeignObjects.forEach((node, index) => {
    const source = sourceForeignObjects[index]
    if (source) {
      replaceForeignObjectWithText(source, node)
    } else {
      node.remove()
    }
  })

  clone.querySelectorAll('style').forEach((node) => node.remove())
  removeExternalResources(clone)

  const { width, height } = parseSvgDimensions(clone)
  clone.setAttribute('width', String(width))
  clone.setAttribute('height', String(height))
  if (!clone.getAttribute('xmlns')) {
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  }

  return clone
}

function svgStringToDataUrl(svgString: string): string {
  const base64 = btoa(unescape(encodeURIComponent(svgString)))
  return `data:image/svg+xml;base64,${base64}`
}

async function rasterizeSvgString(
  svgString: string,
  scale: number,
  backgroundColor: string
): Promise<Blob> {
  if (document.fonts?.ready) {
    await document.fonts.ready
  }

  const parser = new DOMParser()
  const doc = parser.parseFromString(svgString, 'image/svg+xml')
  const svg = doc.documentElement

  if (!(svg instanceof SVGSVGElement)) {
    throw new Error('无效的 SVG 内容')
  }

  const { width, height } = parseSvgDimensions(svg)
  const dataUrl = svgStringToDataUrl(svgString)
  const image = await loadImage(dataUrl)

  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(width * scale)
  canvas.height = Math.ceil(height * scale)

  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('无法创建画布')

  ctx.scale(scale, scale)
  ctx.fillStyle = backgroundColor
  ctx.fillRect(0, 0, width, height)
  ctx.drawImage(image, 0, 0, width, height)

  return await new Promise<Blob>((resolve, reject) => {
    try {
      canvas.toBlob((result) => {
        if (result) resolve(result)
        else reject(new Error('PNG 导出失败'))
      }, 'image/png')
    } catch (error) {
      reject(error instanceof Error ? error : new Error('PNG 导出失败'))
    }
  })
}

async function blobToBase64(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer()
  const bytes = new Uint8Array(buffer)
  let binary = ''
  for (const byte of bytes) {
    binary += String.fromCharCode(byte)
  }
  return btoa(binary)
}

export async function svgElementToPngBase64(
  sourceSvg: SVGSVGElement,
  scale = PNG_SCALE,
  backgroundColor = '#ffffff'
): Promise<string> {
  const prepared = prepareSvgElementForExport(sourceSvg)
  const svgString = new XMLSerializer().serializeToString(prepared)
  const blob = await rasterizeSvgString(svgString, scale, backgroundColor)
  return blobToBase64(blob)
}

export async function svgStringToPngBlob(
  svgString: string,
  scale = PNG_SCALE,
  backgroundColor = '#ffffff'
): Promise<Blob> {
  const parser = new DOMParser()
  const doc = parser.parseFromString(svgString, 'image/svg+xml')
  const svg = doc.documentElement
  if (!(svg instanceof SVGSVGElement)) {
    throw new Error('无效的 SVG 内容')
  }

  const prepared = new XMLSerializer().serializeToString(svg)
  return rasterizeSvgString(prepared, scale, backgroundColor)
}

export async function svgStringToPngBase64(
  svgString: string,
  scale = PNG_SCALE,
  backgroundColor = '#ffffff'
): Promise<string> {
  const blob = await svgStringToPngBlob(svgString, scale, backgroundColor)
  return blobToBase64(blob)
}

export async function dataUrlToPngBase64(dataUrl: string): Promise<string> {
  const commaIndex = dataUrl.indexOf(',')
  if (commaIndex === -1) throw new Error('无效的图片数据')
  return dataUrl.slice(commaIndex + 1)
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.decoding = 'async'
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('SVG 图片加载失败'))
    image.src = url
  })
}

export function sanitizeDiagramFilename(label: string): string {
  const cleaned = label.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').trim()
  return cleaned || 'chart'
}
