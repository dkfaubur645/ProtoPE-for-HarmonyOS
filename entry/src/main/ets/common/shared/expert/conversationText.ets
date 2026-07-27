export function buildConversationTitle(text: string): string {
  const trimmed = text.trim();
  if (trimmed.length === 0) {
    return '新对话';
  }
  if (trimmed.length <= 24) {
    return trimmed;
  }
  return `${trimmed.substring(0, 24)}…`;
}
