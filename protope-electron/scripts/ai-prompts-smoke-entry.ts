import { buildHtmlOutline, formatHtmlOutline, isLikelyCurrentPagePath } from '@shared/ai/htmlOutline'
import {
  buildFileContextPrompt,
  buildGenerationPrompt,
  assembleLLMMessages
} from '@shared/ai/prompts'

type Case = { name: string; pass: boolean; detail?: string }
const results: Case[] = []

function assert(name: string, pass: boolean, detail?: string) {
  results.push({ name, pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, detail ?? '')
}

// ---------- htmlOutline ----------
const sampleHtml = `<!DOCTYPE html>
<html lang="zh-CN">
<head><title>登录页面 - 我的项目</title></head>
<body>
  <header>
    <h1>欢迎登录</h1>
  </header>
  <main>
    <section aria-label="登录表单">
      <h2>账号登录</h2>
      <form>
        <input type="text" />
        <button>提交</button>
      </form>
    </section>
    <section data-view="register">
      <h2>注册新账户</h2>
    </section>
  </main>
  <dialog class="modal-confirm">确认弹窗</dialog>
  <script>console.log('hi')</script>
</body>
</html>`

const outline = buildHtmlOutline('login.html', sampleHtml)
assert('outline.title', outline.title === '登录页面 - 我的项目', String(outline.title))
assert(
  'outline.sections 包含 h1/h2/section/aria/view',
  outline.sections.length >= 4 && outline.sections.some((s) => s.includes('登录表单')),
  outline.sections.join(' | ')
)
assert(
  'outline.features 包含 form / inline-script / modal',
  outline.features.includes('form') &&
    outline.features.includes('inline-script') &&
    outline.features.includes('modal'),
  outline.features.join(',')
)
assert('outline.size 正确', outline.size === sampleHtml.length)

const formatted = formatHtmlOutline(outline)
assert(
  'formatHtmlOutline 输出包含路径和 features',
  formatted.includes('login.html') && formatted.includes('features:')
)

// ---------- isLikelyCurrentPagePath ----------
assert(
  'currentPreview /abs/proj/login.html 匹配 login.html',
  isLikelyCurrentPagePath('login.html', '/abs/proj/login.html')
)
assert(
  'currentPreview 匹配 (basename fallback)',
  isLikelyCurrentPagePath('pages/login.html', '/abs/proj/pages/login.html')
)
assert(
  'currentPreview null 不匹配',
  isLikelyCurrentPagePath('login.html', null) === false
)
assert(
  'currentPreview 完全不同的页面不匹配',
  isLikelyCurrentPagePath('login.html', '/abs/proj/dashboard.html') === false
)

// ---------- buildFileContextPrompt：智能裁剪 ----------
const projectFiles = [
  { path: 'index.html', content: '<!DOCTYPE html><html><body><h1>Home</h1></body></html>' },
  { path: 'login.html', content: sampleHtml },
  { path: 'about.html', content: '<!DOCTYPE html><html><body><h1>About</h1><section><h2>团队</h2></section></body></html>' },
  { path: 'styles.css', content: 'body { margin: 0; }' },
  { path: 'script.js', content: 'console.log("app")' }
]

const ctx = buildFileContextPrompt([], projectFiles, '/abs/proj/login.html')

assert(
  '当前预览页面 login.html 完整发送',
  ctx.includes('### login.html') && ctx.includes('登录页面 - 我的项目')
)
assert(
  '共享 styles.css 完整发送',
  ctx.includes('### styles.css') && ctx.includes('body { margin: 0; }')
)
assert(
  '共享 script.js 完整发送',
  ctx.includes('### script.js') && ctx.includes('console.log("app")')
)
assert(
  'index.html 完整发送（canonical）',
  ctx.includes('### index.html')
)
assert(
  '其他 HTML 页面（about.html）走 outline 而非全文',
  ctx.includes('Other HTML Pages') &&
    ctx.includes('### about.html') &&
    !ctx.includes('<h1>About</h1>')
)

// ---------- 没有项目文件时不应崩溃 ----------
const emptyCtx = buildFileContextPrompt([], [], null)
assert('空项目文件不崩溃', emptyCtx === '')

// ---------- 仅有附件无项目文件 ----------
const attachCtx = buildFileContextPrompt(
  [
    {
      id: 'a1',
      path: '/x/y.png',
      name: 'y.png',
      content: 'BASE64_DATA',
      kind: 'file'
    }
  ],
  undefined,
  null
)
assert('仅附件时输出包含 User-Attached Files', attachCtx.includes('User-Attached Files'))

// ---------- buildGenerationPrompt：强约束文本 ----------
const genPromptWithProj = buildGenerationPrompt(
  '在首页右上角加一个搜索框',
  projectFiles,
  '/abs/proj/index.html'
)
assert(
  'genPrompt 列出现有 HTML 页面',
  genPromptWithProj.includes('login.html') && genPromptWithProj.includes('about.html')
)
assert(
  'genPrompt 强调"不要重写已存在文件"',
  genPromptWithProj.includes('DO NOT recreate') ||
    genPromptWithProj.includes('CHECK the existing HTML page list')
)
assert(
  'genPrompt 指明当前预览页面',
  genPromptWithProj.includes('Currently previewed page')
)
assert(
  'genPrompt 鼓励仅编辑单文件',
  genPromptWithProj.includes('ONE existing file')
)

const genPromptFresh = buildGenerationPrompt('帮我做个登录页', undefined, null)
assert(
  'genPrompt 空项目场景输出 fresh project 提示',
  genPromptFresh.includes('fresh project')
)

// ---------- assembleLLMMessages：currentPreviewPath 透传 ----------
const messages = assembleLLMMessages({
  history: [],
  userMessage: '在首页加搜索框',
  attachedFiles: [],
  projectFiles,
  currentPreviewPath: '/abs/proj/login.html'
})

assert('assemble: 至少有 system + system(files) + user', messages.length >= 3)
assert(
  'assemble: 最后一条 user 消息包含当前预览页面',
  messages[messages.length - 1].role === 'user' &&
    messages[messages.length - 1].content.includes('/abs/proj/login.html')
)
const systemMessages = messages.filter((m) => m.role === 'system')
const fileContextMsg = systemMessages.find((m) => m.content.includes('### login.html'))
assert(
  'assemble: file context 系统消息存在并含 login.html 全文',
  fileContextMsg !== undefined &&
    fileContextMsg.content.includes('账号登录') &&
    fileContextMsg.content.includes('<form>'),
  fileContextMsg?.content.slice(0, 200) ?? 'no fileContextMsg'
)

// ---------- assembleLLMMessages: systemPrompt override ----------
const messagesWithOverride = assembleLLMMessages({
  history: [],
  userMessage: 'hi',
  attachedFiles: [],
  projectFiles: [],
  systemPrompt: 'CUSTOM SYSTEM'
})
assert(
  'assemble: systemPrompt override 生效',
  messagesWithOverride[0].content === 'CUSTOM SYSTEM'
)

const failed = results.filter((r) => !r.pass)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
if (failed.length > 0) {
  console.error('FAILURES:', failed)
  process.exit(1)
}
