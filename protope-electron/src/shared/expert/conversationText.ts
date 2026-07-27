/** Strip @expert mentions from visible conversation text. */
export function stripExpertMentionsFromText(text: string): string {
  const stripped = text.replace(/@[^\s@]+\s*/g, '').trim()
  return stripped || '新对话'
}

export function buildConversationTitle(text: string): string {
  if (!text.trim()) return '新对话'
  const stripped = stripExpertMentionsFromText(text)
  if (stripped === '新对话') return '新对话'
  return stripped.length > 30 ? `${stripped.slice(0, 30)}…` : stripped
}

export function getConversationDisplayTitle(title: string): string {
  return stripExpertMentionsFromText(title)
}
