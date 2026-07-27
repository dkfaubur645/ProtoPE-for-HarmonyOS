import { useEffect } from 'react'

const LABEL_OVERRIDES: Record<string, string> = {
  'Toggle grid': '网格背景',
  'Canvas & Shape properties': '画布状态信息',
  'Link to object': '链接到对象',
  'Click on a shape on canvas or paste a link.': '点击画布上的形状，或粘贴一个链接。',
  'Link to object, Click on a shape on canvas or paste a link.': '链接到对象，点击画布上的形状，或粘贴一个链接。',
  'Wrap selection in frame': '基于元素创建容器',
  'Copy link to object': '复制对象链接',
  'Mermaid to Excalidraw': '将Mermaid转化成图表',
  'Mermaid 至 Excalidraw': '将Mermaid转化成图表',
  Insert: '插入'
}

const MERMAID_DIALOG_TITLE = '将Mermaid转化成图表'
const MERMAID_DIALOG_DESCRIPTION = '目前仅支持流程图、序列图和类图。其他类型在 图表窗口 中以图像呈现'
const LABEL_ATTRIBUTES = ['aria-label', 'title', 'placeholder'] as const

function normalizeText(value: string): string {
  return value.replace(/\s+/g, ' ').trim()
}

function replaceExactLabel(value: string | null): string | null {
  if (!value) return null
  return LABEL_OVERRIDES[value] ?? null
}

function patchTextNode(node: Text) {
  const replacement = replaceExactLabel(node.nodeValue)
  if (replacement) {
    node.nodeValue = replacement
  }
}

function patchElement(element: Element) {
  for (const attribute of LABEL_ATTRIBUTES) {
    const replacement = replaceExactLabel(element.getAttribute(attribute))
    if (replacement) {
      element.setAttribute(attribute, replacement)
    }
  }

  for (const child of element.childNodes) {
    if (child.nodeType === Node.TEXT_NODE) {
      patchTextNode(child as Text)
    }
  }
}

function isMermaidDialog(element: Element): boolean {
  const text = normalizeText(element.textContent ?? '')
  return (
    text.includes('Mermaid to Excalidraw') ||
    text.includes('Mermaid 至 Excalidraw') ||
    text.includes(MERMAID_DIALOG_TITLE) ||
    text.includes('目前仅支持') ||
    Boolean(element.querySelector('textarea')) && text.includes('Mermaid')
  )
}

function findDirectChild(parent: Element, descendant: Element): Element | null {
  let current: Element | null = descendant
  while (current?.parentElement && current.parentElement !== parent) {
    current = current.parentElement
  }
  return current?.parentElement === parent ? current : null
}

function setImportantStyle(element: Element, property: string, value: string): void {
  if (element instanceof HTMLElement) {
    element.style.setProperty(property, value, 'important')
  }
}

function applyMermaidTextareaStyle(textarea: HTMLTextAreaElement): void {
  textarea.setAttribute('data-protope-mermaid-input', 'true')
  setImportantStyle(textarea, 'width', '100%')
  setImportantStyle(textarea, 'min-height', '320px')
  setImportantStyle(textarea, 'height', '100%')
  setImportantStyle(textarea, 'padding', '10px 12px')
  setImportantStyle(textarea, 'border', '1px solid var(--color-border)')
  setImportantStyle(textarea, 'border-radius', '12px')
  setImportantStyle(textarea, 'outline', 'none')
  setImportantStyle(textarea, 'background', 'var(--color-surface)')
  setImportantStyle(textarea, 'color', 'var(--color-foreground)')
  setImportantStyle(textarea, 'box-shadow', 'none')
  setImportantStyle(textarea, 'font-family', 'inherit')
  setImportantStyle(textarea, 'font-size', '14px')
  setImportantStyle(textarea, 'line-height', '20px')
  setImportantStyle(textarea, 'resize', 'vertical')
}

function findMermaidBody(dialog: Element, textarea: HTMLTextAreaElement): Element | null {
  let fallback: Element | null = null
  let best: Element | null = null
  let parent = textarea.parentElement
  let depth = 0

  while (parent && parent !== dialog && depth < 10) {
    const inputColumn = findDirectChild(parent, textarea)
    if (inputColumn && parent.children.length >= 2) {
      fallback = parent
      const siblings = Array.from(parent.children).filter((child) => child !== inputColumn)
      const hasPreviewLikeSibling = siblings.some((child) => {
        const text = normalizeText(child.textContent ?? '')
        const className = typeof child.className === 'string' ? child.className : ''
        return (
          child.querySelector('svg, canvas, img') !== null ||
          text.includes('Preview') ||
          text.includes('预览') ||
          className.toLowerCase().includes('preview')
        )
      })
      if (hasPreviewLikeSibling) {
        best = parent
      }
    }
    parent = parent.parentElement
    depth += 1
  }

  return best ?? fallback
}

function markMermaidColumns(dialog: Element, textarea: HTMLTextAreaElement): void {
  applyMermaidTextareaStyle(textarea)

  const body = findMermaidBody(dialog, textarea)
  if (!body) return

  const inputColumn = findDirectChild(body, textarea)
  if (!inputColumn) return

  body.setAttribute('data-protope-mermaid-body', 'true')
  setImportantStyle(body, 'display', 'grid')
  setImportantStyle(body, 'grid-template-columns', 'minmax(180px, 1fr) minmax(0, 2fr)')
  setImportantStyle(body, 'gap', '16px')
  setImportantStyle(body, 'align-items', 'stretch')

  inputColumn.setAttribute('data-protope-mermaid-input-column', 'true')
  setImportantStyle(inputColumn, 'width', '100%')
  setImportantStyle(inputColumn, 'min-width', '0')

  for (const child of Array.from(body.children)) {
    if (child === inputColumn) continue
    child.setAttribute('data-protope-mermaid-preview-column', 'true')
    setImportantStyle(child, 'width', '100%')
    setImportantStyle(child, 'min-width', '0')
  }
}

function patchMermaidDescription(dialog: Element): void {
  const candidates = Array.from(dialog.querySelectorAll('p, div, span, small'))
    .filter((element) => {
      const text = normalizeText(element.textContent ?? '')
      return (
        text.length > 0 &&
        text.length < 260 &&
        (text.includes('目前仅支持') || text.includes('Currently only'))
      )
    })

  const target = candidates.find((element) =>
    !Array.from(element.children).some((child) => {
      const childText = normalizeText(child.textContent ?? '')
      return childText.includes('目前仅支持') || childText.includes('Currently only')
    })
  )

  if (target) {
    target.textContent = MERMAID_DIALOG_DESCRIPTION
    target.setAttribute('data-protope-mermaid-description', 'true')
  }
}

function closeMermaidDialog(dialog: Element): void {
  const closeButton = Array.from(dialog.querySelectorAll('button')).find((button) => {
    const label = normalizeText(button.getAttribute('aria-label') ?? button.getAttribute('title') ?? button.textContent ?? '')
    return label === 'Close' || label === '关闭' || label === 'Cancel' || label === '取消'
  })

  if (closeButton instanceof HTMLButtonElement && closeButton.dataset.protopeMermaidCancel !== 'true') {
    closeButton.click()
    return
  }

  document.dispatchEvent(new KeyboardEvent('keydown', {
    key: 'Escape',
    code: 'Escape',
    bubbles: true,
    cancelable: true
  }))
}

function applyMermaidSecondaryButtonStyle(button: HTMLButtonElement): void {
  setImportantStyle(button, 'display', 'inline-flex')
  setImportantStyle(button, 'align-items', 'center')
  setImportantStyle(button, 'justify-content', 'center')
  setImportantStyle(button, 'min-width', '72px')
  setImportantStyle(button, 'height', '36px')
  setImportantStyle(button, 'padding', '0 16px')
  setImportantStyle(button, 'border', '1px solid var(--color-border)')
  setImportantStyle(button, 'border-radius', '12px')
  setImportantStyle(button, 'background', 'var(--color-surface-elevated)')
  setImportantStyle(button, 'color', 'var(--color-foreground)')
  setImportantStyle(button, 'box-shadow', 'none')
  setImportantStyle(button, 'font-family', 'inherit')
  setImportantStyle(button, 'font-size', '14px')
  setImportantStyle(button, 'font-weight', '500')
  setImportantStyle(button, 'letter-spacing', 'normal')
}

function applyMermaidPrimaryButtonStyle(button: HTMLButtonElement): void {
  setImportantStyle(button, 'display', 'inline-flex')
  setImportantStyle(button, 'align-items', 'center')
  setImportantStyle(button, 'justify-content', 'center')
  setImportantStyle(button, 'min-width', '88px')
  setImportantStyle(button, 'height', '36px')
  setImportantStyle(button, 'padding', '0 16px')
  setImportantStyle(button, 'border', '1px solid var(--color-accent)')
  setImportantStyle(button, 'border-radius', '12px')
  setImportantStyle(button, 'background', 'var(--color-accent)')
  setImportantStyle(button, 'color', 'var(--color-accent-foreground)')
  setImportantStyle(button, 'box-shadow', 'var(--shadow-soft)')
  setImportantStyle(button, 'font-family', 'inherit')
  setImportantStyle(button, 'font-size', '14px')
  setImportantStyle(button, 'font-weight', '600')
  setImportantStyle(button, 'letter-spacing', 'normal')
}

function upsertMermaidCancelButton(dialog: Element, actionRow: Element, insertButton: HTMLButtonElement): void {
  const existingCancelButton = actionRow.querySelector('button[data-protope-mermaid-cancel="true"]')
  let cancelButton: HTMLButtonElement
  if (existingCancelButton instanceof HTMLButtonElement) {
    cancelButton = existingCancelButton
  } else {
    cancelButton = document.createElement('button')
    cancelButton.type = 'button'
    cancelButton.textContent = '取消'
    cancelButton.setAttribute('data-protope-mermaid-cancel', 'true')
    cancelButton.setAttribute('aria-label', '取消')
    cancelButton.addEventListener('click', () => closeMermaidDialog(dialog))
    actionRow.insertBefore(cancelButton, insertButton)
  }
  applyMermaidSecondaryButtonStyle(cancelButton)
}

function markMermaidShortcutLabels(actionRow: Element): void {
  for (const element of Array.from(actionRow.querySelectorAll('kbd, span, div'))) {
    const text = normalizeText(element.textContent ?? '')
    if (!/^(⌘|cmd|command|ctrl|enter|⌘\s*enter|cmd\s*enter|command\s*enter|ctrl\s*enter)$/i.test(text)) continue
    element.setAttribute('data-protope-mermaid-shortcut', 'true')
    setImportantStyle(element, 'display', 'none')
  }
}

function patchMermaidActions(dialog: Element): void {
  const buttons = Array.from(dialog.querySelectorAll('button'))
  for (const button of buttons) {
    const text = normalizeText(button.textContent ?? '')
    if (!(button instanceof HTMLButtonElement) || (text !== 'Insert' && text !== '插入')) continue

    button.textContent = '插入'
    button.setAttribute('data-protope-mermaid-insert', 'true')
    applyMermaidPrimaryButtonStyle(button)

    const actionRow = button.parentElement
    actionRow?.setAttribute('data-protope-mermaid-actions', 'true')
    if (actionRow) {
      setImportantStyle(actionRow, 'display', 'flex')
      setImportantStyle(actionRow, 'justify-content', 'flex-end')
      setImportantStyle(actionRow, 'align-items', 'center')
      setImportantStyle(actionRow, 'gap', '8px')
      setImportantStyle(actionRow, 'margin-top', '16px')
      setImportantStyle(actionRow, 'padding-top', '12px')
      setImportantStyle(actionRow, 'border-top', '1px solid var(--color-border-subtle)')
      upsertMermaidCancelButton(dialog, actionRow, button)
      markMermaidShortcutLabels(actionRow)
    }
  }
}

function findDialogRoot(element: Element): Element {
  return element.closest('[role="dialog"], .Dialog, [class*="Dialog"], [class*="Modal"]') ?? element
}

function patchMermaidDialog(root: Element): void {
  const rawCandidates = [root, ...Array.from(root.querySelectorAll('[role="dialog"], .Dialog, [class*="Dialog"], [class*="Modal"], textarea'))]
  const candidates = Array.from(new Set(rawCandidates.map(findDialogRoot)))

  for (const dialog of candidates) {
    if (!isMermaidDialog(dialog)) continue

    dialog.setAttribute('data-protope-mermaid-dialog', 'true')
    patchMermaidDescription(dialog)
    patchMermaidActions(dialog)

    const textarea = dialog.querySelector('textarea')
    if (textarea instanceof HTMLTextAreaElement) {
      markMermaidColumns(dialog, textarea)
    }

    for (const descendant of dialog.querySelectorAll('*')) {
      patchElement(descendant)
    }
  }
}

function patchNode(node: Node) {
  if (node.nodeType === Node.TEXT_NODE) {
    patchTextNode(node as Text)
    return
  }

  if (node.nodeType !== Node.ELEMENT_NODE) return

  const element = node as Element
  patchElement(element)
  patchMermaidDialog(element)
  for (const descendant of element.querySelectorAll('*')) {
    patchElement(descendant)
  }
}

export function useDiagramLabelOverrides() {
  useEffect(() => {
    patchNode(document.body)

    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type === 'attributes' || mutation.type === 'characterData') {
          patchNode(mutation.target)
          continue
        }
        for (const node of mutation.addedNodes) {
          patchNode(node)
        }
      }
    })

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: [...LABEL_ATTRIBUTES],
      characterData: true
    })

    return () => observer.disconnect()
  }, [])
}
