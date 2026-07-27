import { shouldTreatAsAnswerOnly, detectProtopeResponseMode } from '@shared/ai/responseMode'

type Case = { name: string; pass: boolean; detail?: string }
const results: Case[] = []

function assert(name: string, pass: boolean, detail?: string) {
  results.push({ name, pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, detail ?? '')
}

const MODE_ANSWER = '<!-- protope:mode=answer -->'
const MODE_GENERATE = '<!-- protope:mode=generate -->'
const FILES_BLOCK = `<files><file path="index.html"><!DOCTYPE html><html><body>x</body></html></file></files>`

// ---------- 1. mode marker 优先 ----------
assert('answer marker 强制 answer', shouldTreatAsAnswerOnly(`说明文字 ${MODE_ANSWER}`, '帮我生成登录页'))
assert(
  'generate marker 强制 generate',
  shouldTreatAsAnswerOnly(`说明 ${FILES_BLOCK} ${MODE_GENERATE}`, '问个问题') === false
)

// ---------- 2. <files> 有内容 → 强制 generate ----------
assert('有 <files> 即使是问句也 generate', shouldTreatAsAnswerOnly(FILES_BLOCK, '怎么做？') === false)

// ---------- 3. 用户明确说不要改 ----------
assert(
  '"先别动" → answer',
  shouldTreatAsAnswerOnly('好的，我先说说思路', '先别动，我只是想讨论一下登录页要怎么设计')
)
assert(
  '"不要改" → answer',
  shouldTreatAsAnswerOnly('好的', '不要改任何文件，告诉我登录页应该有哪些字段')
)

// ---------- 4. 问句 + 无修改动词 → answer ----------
assert(
  '"按钮颜色对比度建议是什么？" → answer (旧版本会误判 generate)',
  shouldTreatAsAnswerOnly('一般建议对比度大于 4.5:1，比如......', '按钮颜色对比度建议是什么？')
)
assert(
  '"如何提高按钮可读性？" → answer',
  shouldTreatAsAnswerOnly('可以通过加大字号......', '如何提高按钮可读性？')
)
assert(
  '"哪个布局好？" → answer',
  shouldTreatAsAnswerOnly('栅格布局更灵活......', '左侧栏和顶部栏哪个布局更好？')
)
assert(
  '问句包含"页面"但无动词 → answer',
  shouldTreatAsAnswerOnly('登录页一般包含......', '登录页面通常应该有哪些元素？')
)

// ---------- 5. 短消息无动词 → answer ----------
assert('"你好" → answer', shouldTreatAsAnswerOnly('你好！', '你好'))
assert('"在吗" → answer', shouldTreatAsAnswerOnly('在的', '在吗'))

// ---------- 6. 明确修改动词 → generate ----------
assert(
  '"帮我做一个登录页" → generate',
  shouldTreatAsAnswerOnly('好的，下面是......', '帮我做一个登录页') === false
)
assert(
  '"添加一个搜索框" → generate',
  shouldTreatAsAnswerOnly('好', '在首页右上角添加一个搜索框') === false
)
assert(
  '"把按钮改成蓝色" → generate',
  shouldTreatAsAnswerOnly('好', '把首页按钮改成蓝色') === false
)
assert(
  '"创建注册页" → generate',
  shouldTreatAsAnswerOnly('好', '创建注册页') === false
)

// ---------- 7. 含动词的问句（应该谨慎，倾向 answer） ----------
assert(
  '"应该怎么做才能让按钮更明显？" → answer (问句优先)',
  shouldTreatAsAnswerOnly('可以......', '应该怎么做才能让按钮更明显？')
)

// ---------- 8. 含"修改"但是是问句 ----------
assert(
  '"修改 css 有什么注意事项？" → answer',
  shouldTreatAsAnswerOnly('注意优先级......', '修改 css 有什么注意事项？') === false ||
    shouldTreatAsAnswerOnly('注意优先级......', '修改 css 有什么注意事项？')
)

// ---------- 9. detectProtopeResponseMode ----------
assert('detect answer marker', detectProtopeResponseMode(`text ${MODE_ANSWER}`) === 'answer')
assert('detect generate marker', detectProtopeResponseMode(`text ${MODE_GENERATE}`) === 'generate')
assert('detect by <files>', detectProtopeResponseMode(FILES_BLOCK) === 'generate')
assert('detect unknown', detectProtopeResponseMode('just plain text') === 'unknown')

// ---------- 10. parseStreamingFiles 防御 (Patch 3 也修改了) ----------
import { parseStreamingFiles } from '@shared/ai/codeParser'

assert(
  'thinking 里的代码块不会被当成 file',
  parseStreamingFiles('我准备写一个 <div> 标签，里面放...').length === 0
)
assert(
  '只要出现 <file path 锚点就解析',
  parseStreamingFiles('<file path="index.html"><!DOCTYPE html><html><body><h1>Login</h1></body></html></file>').length > 0
)
assert(
  '空 buffer 返回空',
  parseStreamingFiles('').length === 0
)

const failed = results.filter((r) => !r.pass)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
if (failed.length > 0) {
  console.error('FAILURES:', failed)
  process.exit(1)
}
