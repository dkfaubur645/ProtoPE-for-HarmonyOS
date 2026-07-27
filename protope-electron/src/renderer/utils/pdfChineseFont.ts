import type { jsPDF } from 'jspdf'
import fontUrl from '@renderer/assets/fonts/NotoSansSC-Regular.ttf?url'

export const PDF_CHINESE_FONT_NAME = 'ProtoPEChinese'
const PDF_CHINESE_FONT_FILE = 'NotoSansSC-Regular.ttf'

let fontBase64Cache: string | null = null

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  for (const byte of bytes) {
    binary += String.fromCharCode(byte)
  }
  return btoa(binary)
}

async function loadFontBase64(): Promise<string> {
  if (fontBase64Cache) return fontBase64Cache

  const response = await fetch(fontUrl)
  if (!response.ok) {
    throw new Error('中文字体加载失败')
  }

  fontBase64Cache = arrayBufferToBase64(await response.arrayBuffer())
  return fontBase64Cache
}

export async function registerChinesePdfFont(doc: jsPDF): Promise<void> {
  const base64 = await loadFontBase64()
  const fontList = doc.getFontList()

  if (!fontList[PDF_CHINESE_FONT_NAME]) {
    doc.addFileToVFS(PDF_CHINESE_FONT_FILE, base64)
    doc.addFont(PDF_CHINESE_FONT_FILE, PDF_CHINESE_FONT_NAME, 'normal')
  }

  doc.setFont(PDF_CHINESE_FONT_NAME, 'normal')
}

export function applyChineseFontToSvg(svg: SVGSVGElement): void {
  svg.querySelectorAll('text, tspan').forEach((node) => {
    node.setAttribute('font-family', PDF_CHINESE_FONT_NAME)
  })
}
