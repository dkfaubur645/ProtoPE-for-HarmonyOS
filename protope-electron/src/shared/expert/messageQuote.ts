export function formatQuotedMessage(quotedText: string | null, input: string): string {
  const trimmedInput = input.trim()
  const trimmedQuote = quotedText?.trim()
  if (!trimmedQuote) return trimmedInput
  const blockquote = trimmedQuote
    .split('\n')
    .map((line) => `> ${line}`)
    .join('\n')
  return `${blockquote}\n\n${trimmedInput}`
}
