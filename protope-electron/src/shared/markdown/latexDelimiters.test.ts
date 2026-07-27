import { normalizeLatexDelimiters } from './latexDelimiters'
import { injectCitationLinks } from '@shared/webSearch/citationMarkdown'

type AssertFn = (name: string, pass: boolean, detail?: string) => void

export function runLatexDelimiterTests(assert: AssertFn): void {
  assert(
    'inline \\( ... \\) converted to dollar math',
    normalizeLatexDelimiters(String.raw`周长 \(C = 2(a+b)\) 公式`) ===
      String.raw`周长 $C = 2(a+b)$ 公式`
  )

  assert(
    'display \\[ ... \\] converted to $$ math',
    normalizeLatexDelimiters(String.raw`\[x = \frac{-b}{2a}\]`) === String.raw`$$x = \frac{-b}{2a}$$`
  )

  assert(
    'table cell inline math converted',
    normalizeLatexDelimiters('| 速度 | \\(v = \\frac{s}{t}\\) |').includes('$v = \\frac{s}{t}$')
  )

  assert(
    'fenced math block left unchanged',
    normalizeLatexDelimiters('```math\n\\frac{a}{b}\n```') === '```math\n\\frac{a}{b}\n```'
  )

  assert(
    'inline code span left unchanged',
    normalizeLatexDelimiters('use `\\(x\\)` literal') === 'use `\\(x\\)` literal'
  )

  assert(
    'existing dollar math left unchanged',
    normalizeLatexDelimiters('already $x^2$ here') === 'already $x^2$ here'
  )

  assert(
    'citation links coexist with latex normalize',
    normalizeLatexDelimiters(injectCitationLinks('结论[1]，公式 \\(E=mc^2\\)')).includes(
      '[1](#protope-cite-1)'
    ) && normalizeLatexDelimiters(injectCitationLinks('结论[1]，公式 \\(E=mc^2\\)')).includes(
      '$E=mc^2$'
    )
  )
}
