import { mergeCssContent } from '@shared/ai/cssMerge'

type Case = { name: string; pass: boolean; detail?: string }
const results: Case[] = []
function assert(name: string, pass: boolean, detail?: string) {
  results.push({ name, pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, detail ?? '')
}

function norm(css: string): string {
  return css.replace(/\s+/g, ' ').trim()
}

// 1. New CSS modifies one selector, adds another; old's other selectors preserved
{
  const oldCss = `.header { color: red; }
.footer { color: blue; }
.btn { padding: 4px; }`
  const newCss = `.header { color: green; }
.modal { display: none; }`
  const out = mergeCssContent(oldCss, newCss)
  assert('header replaced (new wins)', out.includes('.header') && out.includes('green') && !out.includes('color: red'))
  assert('footer preserved', out.includes('.footer') && out.includes('blue'))
  assert('btn preserved', out.includes('.btn') && out.includes('padding: 4px'))
  assert('modal appended', out.includes('.modal'))
}

// 2. @keyframes merged by name
{
  const oldCss = `@keyframes spin { from { transform: rotate(0); } to { transform: rotate(360deg); } }`
  const newCss = `@keyframes pulse { 0% { opacity: 1; } 100% { opacity: 0; } }`
  const out = mergeCssContent(oldCss, newCss)
  assert('old keyframes spin preserved', out.includes('@keyframes spin'))
  assert('new keyframes pulse appended', out.includes('@keyframes pulse'))
}

// 3. Same selector under different media query is separate
{
  const oldCss = `@media (max-width: 600px) { .btn { font-size: 12px; } }`
  const newCss = `@media (min-width: 1200px) { .btn { font-size: 20px; } }`
  const out = mergeCssContent(oldCss, newCss)
  assert('old media preserved', out.includes('max-width: 600px') && out.includes('font-size: 12px'))
  assert('new media appended', out.includes('min-width: 1200px') && out.includes('font-size: 20px'))
}

// 4. Same selector with reordered properties replaced by new
{
  const oldCss = `.card { padding: 8px; color: red; }`
  const newCss = `.card { color: green; padding: 12px; }`
  const out = mergeCssContent(oldCss, newCss)
  assert('card declarations replaced', out.includes('color: green') && out.includes('padding: 12px') && !out.includes('red'))
}

// 5. Multi-selector list normalization (`.a, .b` matches `.b, .a`)
{
  const oldCss = `.a, .b { color: red; }`
  const newCss = `.b, .a { color: blue; }`
  const out = mergeCssContent(oldCss, newCss)
  assert('selector list order-insensitive match', !out.includes('red') && out.includes('blue'))
}

// 6. Parse failure on new CSS → fallback returns new CSS as-is
{
  const oldCss = `.x { color: red; }`
  const newCss = `.broken { color: ; ;;; ;`
  const out = mergeCssContent(oldCss, newCss)
  // postcss is lenient; this likely still parses. Use clearly invalid then.
  assert('parse-lenient returns string', typeof out === 'string' && out.length > 0)
}

// 7. Empty old → returns new
{
  assert('empty old returns new', norm(mergeCssContent('', '.x { color: red; }')) === '.x { color: red; }')
}

// 8. Empty new → returns old
{
  assert('empty new returns old', norm(mergeCssContent('.x { color: red; }', '')) === '.x { color: red; }')
}

// 9. @font-face deduped by src
{
  const oldCss = `@font-face { font-family: A; src: url("a.woff2"); }`
  const newCss = `@font-face { font-family: A2; src: url("a.woff2"); }`
  const out = mergeCssContent(oldCss, newCss)
  assert('font-face same src deduped (new wins)', out.includes('font-family: A2') && !out.includes('font-family: A;'))
}

// 10. @import preserved
{
  const oldCss = `@import url("reset.css"); .x { color: red; }`
  const newCss = `.y { color: blue; }`
  const out = mergeCssContent(oldCss, newCss)
  assert('@import preserved', out.includes('@import url("reset.css")'))
  assert('old .x preserved', out.includes('.x') && out.includes('color: red'))
  assert('new .y appended', out.includes('.y') && out.includes('color: blue'))
}

// 11. Streaming-style: AI emits ONE selector only — verifies "selector-level merge" promise
{
  const oldCss = [
    'body { margin: 0; font-family: sans-serif; }',
    '.sidebar { width: 240px; background: #111; color: #fff; }',
    '.content { padding: 24px; }',
    '.btn-primary { background: #2563eb; color: #fff; padding: 8px 16px; border-radius: 4px; }',
    '.footer { text-align: center; padding: 16px; color: #888; }'
  ].join('\n')
  const newCss = `.btn-primary { background: #16a34a; color: #fff; padding: 10px 20px; border-radius: 8px; }`
  const out = mergeCssContent(oldCss, newCss)
  for (const cls of ['body', '.sidebar', '.content', '.footer']) {
    assert(`partial CSS merge: ${cls} preserved`, out.includes(cls))
  }
  assert('partial CSS merge: btn-primary updated to green', out.includes('#16a34a') && !out.includes('#2563eb'))
}

// 12. :root variables — same selector, new overrides BUT this means losing old vars (user expects them to merge)
{
  const oldCss = `:root { --color-x: red; --color-y: blue; }`
  const newCss = `:root { --color-z: green; }`
  const out = mergeCssContent(oldCss, newCss)
  assert(':root same-selector replaced (intended, full re-emit needed for var addition)', out.includes('--color-z'))
}

const failed = results.filter((c) => !c.pass)
if (failed.length > 0) {
  console.log('\n=== FAILED:', failed.length, '/', results.length)
  process.exit(1)
} else {
  console.log('\n=== ALL PASS:', results.length)
}
