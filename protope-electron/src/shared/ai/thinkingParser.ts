const OPEN_TAG = '<' + 'think' + '>'
const CLOSE_TAG = '<' + '/' + 'think' + '>'
const ALT_OPEN_TAG = '<' + 'redacted_thinking' + '>'
const ALT_CLOSE_TAG = '<' + '/' + 'redacted_thinking' + '>'

function findOpenTag(text: string): { index: number; length: number } | null {
  const primary = text.indexOf(OPEN_TAG)
  const alt = text.indexOf(ALT_OPEN_TAG)
  if (primary === -1 && alt === -1) return null
  if (primary === -1) return { index: alt, length: ALT_OPEN_TAG.length }
  if (alt === -1) return { index: primary, length: OPEN_TAG.length }
  return primary <= alt
    ? { index: primary, length: OPEN_TAG.length }
    : { index: alt, length: ALT_OPEN_TAG.length }
}

function findCloseTag(text: string): { index: number; length: number } | null {
  const primary = text.indexOf(CLOSE_TAG)
  const alt = text.indexOf(ALT_CLOSE_TAG)
  if (primary === -1 && alt === -1) return null
  if (primary === -1) return { index: alt, length: ALT_CLOSE_TAG.length }
  if (alt === -1) return { index: primary, length: CLOSE_TAG.length }
  return primary <= alt
    ? { index: primary, length: CLOSE_TAG.length }
    : { index: alt, length: ALT_CLOSE_TAG.length }
}

/** Incremental parser for model thinking tags embedded in streamed text. */
export class ThinkingStreamParser {
  private buffer = ''
  private inThinking = false
  private thinking = ''
  private content = ''

  push(chunk: string): { thinking: string; content: string } {
    this.buffer += chunk

    while (this.buffer.length > 0) {
      if (this.inThinking) {
        const close = findCloseTag(this.buffer)
        if (!close) {
          const partial = this.stripPartialSuffix(this.buffer, [CLOSE_TAG, ALT_CLOSE_TAG])
          this.thinking += partial.kept
          this.buffer = partial.rest
          break
        }

        this.thinking += this.buffer.slice(0, close.index)
        this.buffer = this.buffer.slice(close.index + close.length)
        this.inThinking = false
        continue
      }

      const open = findOpenTag(this.buffer)
      if (!open) {
        const partial = this.stripPartialSuffix(this.buffer, [OPEN_TAG, ALT_OPEN_TAG])
        this.content += partial.kept
        this.buffer = partial.rest
        break
      }

      this.content += this.buffer.slice(0, open.index)
      this.buffer = this.buffer.slice(open.index + open.length)
      this.inThinking = true
    }

    return {
      thinking: this.thinking,
      content: this.content
    }
  }

  private stripPartialSuffix(
    text: string,
    tags: string[]
  ): { kept: string; rest: string } {
    for (const tag of tags) {
      for (let i = 1; i < tag.length; i++) {
        const prefix = tag.slice(0, i)
        if (text.endsWith(prefix)) {
          return { kept: text.slice(0, -i), rest: text.slice(-i) }
        }
      }
    }
    return { kept: text, rest: '' }
  }
}
