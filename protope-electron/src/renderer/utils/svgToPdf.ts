import { jsPDF } from 'jspdf'
import { svg2pdf } from 'svg2pdf.js'
import { prepareSvgElementForExport } from '@renderer/utils/svgToPng'
import { applyChineseFontToSvg, registerChinesePdfFont } from '@renderer/utils/pdfChineseFont'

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

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const normalized = hex.replace('#', '')
  if (normalized.length === 3) {
    return {
      r: parseInt(normalized[0] + normalized[0], 16),
      g: parseInt(normalized[1] + normalized[1], 16),
      b: parseInt(normalized[2] + normalized[2], 16)
    }
  }
  return {
    r: parseInt(normalized.slice(0, 2), 16),
    g: parseInt(normalized.slice(2, 4), 16),
    b: parseInt(normalized.slice(4, 6), 16)
  }
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  for (const byte of bytes) {
    binary += String.fromCharCode(byte)
  }
  return btoa(binary)
}

export async function svgElementToPdfBase64(
  sourceSvg: SVGSVGElement,
  backgroundColor = '#ffffff'
): Promise<string> {
  const prepared = prepareSvgElementForExport(sourceSvg)
  applyChineseFontToSvg(prepared)
  const { width, height } = parseSvgDimensions(prepared)

  const doc = new jsPDF({
    orientation: width > height ? 'landscape' : 'portrait',
    unit: 'px',
    format: [width, height],
    hotfixes: ['px_scaling']
  })

  await registerChinesePdfFont(doc)

  const { r, g, b } = hexToRgb(backgroundColor)
  doc.setFillColor(r, g, b)
  doc.rect(0, 0, width, height, 'F')

  await svg2pdf(prepared, doc, {
    x: 0,
    y: 0,
    width,
    height
  })

  return arrayBufferToBase64(doc.output('arraybuffer'))
}

export async function pngDataUrlToPdfBase64(
  dataUrl: string,
  width: number,
  height: number,
  backgroundColor = '#ffffff'
): Promise<string> {
  const doc = new jsPDF({
    orientation: width > height ? 'landscape' : 'portrait',
    unit: 'px',
    format: [width, height],
    hotfixes: ['px_scaling']
  })

  const { r, g, b } = hexToRgb(backgroundColor)
  doc.setFillColor(r, g, b)
  doc.rect(0, 0, width, height, 'F')
  doc.addImage(dataUrl, 'PNG', 0, 0, width, height)

  return arrayBufferToBase64(doc.output('arraybuffer'))
}
