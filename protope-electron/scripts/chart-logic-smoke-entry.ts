import { validateChartCode, normalizeChartCode } from '@shared/code/chartFormatSpec'
import {
  validateSankeyCode,
  prepareMermaidCode,
  validateFlowchartSize,
  detectDiagramKind,
  looksLikeLatex
} from '@shared/code/detectDiagramKind'
import { repairEchartsJson } from '../src/renderer/components/chat/echartsTheme'
import { extractPreviewHtmlHref } from '@shared/preview/previewNavigation'
import { SYSTEM_PROMPT, COMPACT_SYSTEM_PROMPT } from '@shared/ai/prompts'
import { runLatexDelimiterTests } from '@shared/markdown/latexDelimiters.test'
import { stripWebSearchArtifacts } from '@shared/webSearch/sanitizeWebSearchArtifacts'

type Case = { name: string; pass: boolean; detail?: string }

const results: Case[] = []

function assert(name: string, pass: boolean, detail?: string) {
  results.push({ name, pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, detail ?? '')
}

// 1. Standard flowchart header on separate line must stay intact
const standardFc = prepareMermaidCode('flowchart', 'flowchart TD\nA --> B')
assert(
  'standard flowchart: header not split',
  standardFc === 'flowchart TD\nA --> B',
  JSON.stringify(standardFc)
)

// 2. Merged header+node on one line should split
const mergedFc = prepareMermaidCode('flowchart', 'flowchart TD A[Root] --> B[Child]')
assert(
  'merged flowchart line split into header + body',
  mergedFc.startsWith('flowchart TD\n') && mergedFc.includes('A[Root]'),
  JSON.stringify(mergedFc)
)

// 3. orgchart auto-header
const orgNormalized = normalizeChartCode('orgchart', 'A[Root] --> B[Child]')
assert(
  'orgchart: normalize injects flowchart TD header',
  orgNormalized.startsWith('flowchart TD\n'),
  JSON.stringify(orgNormalized.slice(0, 50))
)
assert(
  'orgchart: raw code passes validation (normalize inside validate)',
  validateChartCode('orgchart', 'A[Root] --> B[Child]', 'mermaid').ok
)

// 4. mindmap / sequence without header
assert(
  'mindmap without header passes validation',
  validateChartCode('mindmap', '  root\n    child', 'mermaid').ok
)
assert(
  'sequence without header passes validation',
  validateChartCode('sequence', 'Alice->>Bob: hi', 'mermaid').ok
)

// 5. Sankey
assert('sankey cycle rejected', validateSankeyCode('sankey-beta\nA,B,1\nB,A,1').ok === false)
assert('sankey DAG accepted', validateSankeyCode('sankey-beta\nA,B,1\nB,C,1').ok === true)

// 6. Size limit
const bigFlow =
  'flowchart TD\n' + Array.from({ length: 90 }, (_, i) => `N${i} --> N${i + 1}`).join('\n')
assert('large flowchart rejected', validateFlowchartSize(bigFlow)?.ok === false)

// 7. br tag
const brFixed = prepareMermaidCode('flowchart', 'flowchart TD\nA[Line1<br>Line2]')
assert('br tag normalized', brFixed.includes('<br/>'))

// 8. Create-mode prompt includes chart spec
assert(
  'SYSTEM_PROMPT includes chart format section',
  SYSTEM_PROMPT.includes('图表格式规范') &&
    SYSTEM_PROMPT.includes('sankey-beta') &&
    SYSTEM_PROMPT.includes('禁止多余符号')
)

// 9. Inline flowchart comments stripped
const inlineComment = prepareMermaidCode(
  'flowchart',
  'flowchart TD\nw1 --> c4 %% 职工提交给对应管理员'
)
assert(
  'inline flowchart comment stripped',
  inlineComment.includes('w1 --> c4') && !inlineComment.includes('%% 职工')
)

// 10. Sankey single-quoted glued rows
const sankeyQuoted = prepareMermaidCode(
  'sankey',
  "sankey-beta'源A', '中间1', 60'源A', '中间2', 40"
)
assert(
  'sankey single quotes normalized',
  sankeyQuoted.startsWith('sankey-beta\n') &&
    sankeyQuoted.includes('源A') &&
    !sankeyQuoted.includes("'")
)

// 11. Topology node parens
const topology = prepareMermaidCode('flowchart', 'flowchart LR\nR1("(Router1")) --- SW1[Switch1]')
assert(
  'topology malformed node parens fixed',
  topology.includes('R1("Router1")') && !topology.includes('("(Router1")')
)

// 12. Sankey keeps quoted Chinese CSV without spaces
const sankeyChineseCsv = prepareMermaidCode(
  'sankey',
  `sankey-beta
"源A","中间1",60
"源A","中间2",40
"中间1","目标X",35`
)
assert(
  'sankey quoted chinese csv preserved',
  sankeyChineseCsv.includes('"源A","中间1",60') && !sankeyChineseCsv.includes('源A, 中间1')
)

// 13. Quadrant flowchart-style points converted
const quadrant = prepareMermaidCode(
  'mermaid',
  `quadrantChart
    title 四象限分析
    quadrant-1 重要且紧急
    A[任务A] (0.2, 0.8)
    B[任务B] (0.6, 0.6)`
)
assert(
  'quadrant flowchart points converted',
  quadrant.includes('任务A: [0.2, 0.8]') && !quadrant.includes('A[任务A]')
)

// 14. Sankey glued header + quoted Chinese CSV on one line
const sankeyGlued = prepareMermaidCode(
  'sankey',
  'sankey-beta"用户来源","注册页面",80"用户来源","活动页面",50"注册页面","完成注册",60'
)
assert(
  'sankey glued header and rows split',
  sankeyGlued.startsWith('sankey-beta\n') &&
    sankeyGlued.includes('"用户来源","注册页面",80') &&
    !sankeyGlued.includes('sankey-beta"')
)

// 14b. Sankey user-reported parse error case (multi-line quoted Chinese CSV)
const sankeyUserError = prepareMermaidCode(
  'sankey',
  `sankey-beta
"访问","着陆页",300
"着陆页","注册页",200
"着陆页","直接离开",100
"注册页","完成注册",150
"注册页","放弃",50`
)
assert(
  'sankey user-reported case parses cleanly',
  sankeyUserError.startsWith('sankey-beta\n') &&
    sankeyUserError.includes('"访问","着陆页",300') &&
    sankeyUserError.includes('"注册页","放弃",50')
)
assert(
  'sankey user-reported case validates',
  validateSankeyCode(sankeyUserError).ok === true
)

// 14c. Sankey with full-width commas inside Chinese fields (always converted now)
const sankeyFullwidth = prepareMermaidCode(
  'sankey',
  `sankey-beta
"访问"，"着陆页"，300
"着陆页"，"注册页"，200`
)
assert(
  'sankey full-width commas converted to ASCII even when quoted',
  sankeyFullwidth.includes('"访问","着陆页",300')
)

// 14d. Sankey rows with single-quote stripping (regression: parser index bug)
const sankeySingleQuoteRow = prepareMermaidCode(
  'sankey',
  `sankey-beta
'A源','B目标',55
'B目标','C终点',30`
)
assert(
  'sankey single-quote rows parsed without tail loss',
  sankeySingleQuoteRow.includes('"A源","B目标",55') &&
    sankeySingleQuoteRow.includes('"B目标","C终点",30')
)

// 14e. Sankey CRLF line endings normalized
const sankeyCRLF = prepareMermaidCode(
  'sankey',
  `sankey-beta\r\n"A","B",10\r\n"B","C",20`
)
assert(
  'sankey CRLF normalized to LF',
  !sankeyCRLF.includes('\r') && sankeyCRLF.includes('A,B,10')
)

// 15. Flowchart circle nodes stay intact
const circleFlow = prepareMermaidCode(
  'flowchart',
  `flowchart TD
Start((开始))
Fill[填写请假申请]
End((结束))
Start --> Fill
Fill --> End`
)
assert(
  'flowchart circle nodes preserved',
  circleFlow.includes('Start((开始))') &&
    circleFlow.includes('End((结束))') &&
    !circleFlow.includes('Start("(开始")')
)

// 16. Subgraph id collision with inner node id
const orgChart = prepareMermaidCode(
  'flowchart',
  `flowchart TD
    subgraph CEO
        CEO[首席执行官]
    end
    subgraph 产品部
        PM[产品总监]
    end
    CEO --> PM`
)
assert(
  'subgraph id collision renamed',
  orgChart.includes('subgraph CEO_grp["CEO"]') && orgChart.includes('CEO[首席执行官]')
)

// 16b. Subgraph title with colon/slash gets quoted id
const specialSubgraph = prepareMermaidCode(
  'flowchart',
  `flowchart TD
subgraph 第一层：5G/5G-A电力虚拟专网 ---------------------
A[节点A] --> B[节点B]
end`
)
assert(
  'subgraph special title quoted',
  specialSubgraph.includes('subgraph sg_1["第一层：5G/5G-A电力虚拟专网"]'),
  JSON.stringify(specialSubgraph)
)

// 16c. Merged flowchart header and subgraph split
const mergedSubgraph = prepareMermaidCode(
  'flowchart',
  'flowchart TD subgraph 核心网["核心网层"]\nA --> B\nend'
)
assert(
  'merged flowchart TD subgraph split',
  mergedSubgraph.startsWith('flowchart TD\nsubgraph'),
  JSON.stringify(mergedSubgraph)
)

// 17. Preview page href keeps project-relative path
assert(
  'preview href relative path preserved',
  extractPreviewHtmlHref('pages/foo.html') === 'pages/foo.html'
)
assert(
  'preview href dev-server path preserved',
  extractPreviewHtmlHref('http://127.0.0.1:1234/pages/foo.html') === 'pages/foo.html'
)

// 18. Tab-separated sankey rows normalize
const tabSankey = prepareMermaidCode(
  'sankey',
  'sankey-beta\n"源A"\t"目标B"\t80\n"源C"\t"目标D"\t50'
)
assert(
  'tab-separated sankey normalized',
  tabSankey.includes('"源A","目标B",80') && tabSankey.includes('"源C","目标D",50'),
  JSON.stringify(tabSankey)
)

// 19. Chinese comma sankey rows normalize
const cnCommaSankey = prepareMermaidCode('sankey', 'sankey-beta\n源A，中间1，60\n中间1，汇出，40')
assert(
  'chinese-comma sankey normalized',
  validateSankeyCode(cnCommaSankey).ok === true,
  JSON.stringify(cnCommaSankey)
)

// 20. Unlabeled LaTeX fence detected as math
assert(
  'looksLikeLatex detects frac expression',
  looksLikeLatex(String.raw`\frac{a}{b} + c`) === true
)
assert(
  'detectDiagramKind treats generic fence as math',
  detectDiagramKind('', String.raw`\sum_{i=1}^{n} i`) === 'math'
)

// 21. ECharts JSON repair removes trailing comma
const repairedJson = repairEchartsJson('{"series":[{"type":"bar","data":[1,2,3,],}],}')
assert(
  'repairEchartsJson removes trailing commas',
  repairedJson.includes('"data":[1,2,3]') && !repairedJson.includes(',]'),
  repairedJson
)

// 22. Compact prompt includes chart guidance
assert(
  'COMPACT_SYSTEM_PROMPT includes compact chart guidance',
  COMPACT_SYSTEM_PROMPT.includes('sankey-beta') && COMPACT_SYSTEM_PROMPT.includes('```math')
)

runLatexDelimiterTests(assert)

assert(
  'stripWebSearchArtifacts removes websource tags',
  stripWebSearchArtifacts('参考<websource>source_group_web_8</websource>说明') === '参考说明'
)

const failed = results.filter((r) => !r.pass).length
console.log('\n---')
console.log(`Total: ${results.length}, Failed: ${failed}`)
if (failed > 0) process.exit(1)
