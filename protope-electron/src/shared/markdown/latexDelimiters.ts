import { splitMarkdownProtectedRegions } from './protectedRegions'

/** Convert LaTeX `\(...\)` / `\[...\]` delimiters to remark-math compatible `$...$` / `$$...$$`. */
export function normalizeLatexDelimiters(content: string): string {
  if (!content) return content

  return splitMarkdownProtectedRegions(content)
    .map((part) => {
      if (part.protected) return part.text

      let text = part.text
      text = text.replace(/\\\[([\s\S]*?)\\\]/g, (_, math: string) => `$$${math}$$`)
      text = text.replace(/\\\(([\s\S]*?)\\\)/g, (_, math: string) => `$${math}$`)
      return text
    })
    .join('')
}
