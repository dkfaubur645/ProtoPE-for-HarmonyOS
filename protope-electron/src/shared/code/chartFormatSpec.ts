import { normalizeLanguageId } from '@shared/code/languageLabels'
import {
  detectDiagramKind,
  isSankeyDiagram,
  prepareMermaidCode,
  repairMathCode,
  validateFlowchartSize,
  validateSankeyCode,
  type DiagramBlockKind
} from '@shared/code/detectDiagramKind'

export interface ChartValidationResult {
  ok: boolean
  error?: string
}

export const CHART_FORMAT_PROMPT_SECTION = `## 图表格式规范（必须严格遵守）

每种图表只能使用指定的代码块语言，且首行必须是规定的 diagram header。图表块内禁止 Markdown 说明文字。

| 图表类型 | 代码块语言 | 首行 header / 格式 | 关键约束 |
|---------|-----------|-------------------|----------|
| 流程图 | flowchart 或 mermaid | flowchart TD 或 flowchart LR | 节点 id 用英文字母数字；标签换行用 <br/>；含循环/回退流程必须用 flowchart，禁止用 sankey |
| 组织结构图 | orgchart 或 mermaid | flowchart TD | 层级用 subgraph 或缩进边 |
| 时序图 | mermaid | sequenceDiagram | 先声明 participant |
| 状态图 | mermaid | stateDiagram-v2 | |
| 甘特图 | mermaid | gantt | |
| 思维导图 | mindmap | mindmap | 用缩进表示层级 |
| 时间线 | timeline 或 mermaid | timeline | |
| 桑基图 | sankey | sankey-beta + CSV | 三列 source,target,value；必须是有向无环图 DAG，禁止环路 |
| 象限图 | mermaid | quadrantChart | 数据点用 \`标签: [x, y]\`，禁止 flowchart 式 \`A[标签] (x,y)\` |
| XY 图 | mermaid | xychart-beta | |
| 统计图 | echarts | 合法 JSON | 必须有 series 字段；ECharts sankey 同样禁止环路 |
| 知识图谱 | echarts 或 knowledgegraph | series.type 为 graph | 含 nodes 与 links |
| 数学公式 | math 或 latex | — | 行内可用 \`$...$\` 或 \`\(...\)\`，块级可用 \`$$...$$\` 或 \`\\[...\\]\` |

含审核退回、循环跳转的业务流程 → 使用 flowchart，不要使用 sankey。

## 禁止多余符号（违反将导致渲染失败）

图表代码块内**只输出语法本身**，不要夹带解释、注释性文字或多余标点。以下写法一律禁止：

### 通用
- 禁止在代码块内写 Markdown（标题、列表、加粗）或自然语言说明
- 禁止行尾多余分号、逗号、引号、括号
- 禁止全角标点（，。；：（）「」）—— 中文标签可写在节点方括号内，但分隔符必须用 ASCII

### 流程图 / 拓扑图 / 组织结构图（Mermaid flowchart）
- 禁止行内注释：不可写 \`A --> B %% 说明\`；若必须注释，单独一行写 \`%% 说明\`
- 禁止嵌套/重复引号与括号：不可写 \`R1("(Router1"))\`、\`N1((""(设备"")))\`；正确示例：\`R1["Router1"]\`、\`R1("Router1")\`、\`SW1[Switch1]\`
- 禁止用空格并列多个节点：不可写 \`w1 w3 --> c4\`；并行请写 \`w1 & w3 --> c4\` 或拆成两行
- 节点 id 仅用英文字母、数字、下划线；中文/空格只出现在 \`[标签]\`、\`("标签")\`、\`{"标签"}\` 内
- 换行标签只用 \`<br/>\`，禁止 \`<br>\`
- 每条连线单独一行；header（\`flowchart TD\`）单独一行，不与首条连线合并

### 桑基图（Mermaid sankey）
- 首行只能是 \`sankey-beta\`，单独一行，后面不可直接拼接数据
- 每行一条 CSV：\`source,target,value\`（逗号后**不要空格**），禁止多行粘连在同一行
- 中文或非 ASCII 字段必须用双引号：\`"源A","中间1",60\`；禁止单引号
- value 必须是纯数字；source/target 不要带多余括号或注释

### 象限图（Mermaid quadrantChart）
- 数据点格式：\`任务A: [0.2, 0.8]\`（标签 + 冒号 + 方括号坐标，x/y 取值 0–1）
- 禁止使用 flowchart 节点语法：不可写 \`A[任务A] (0.2, 0.8)\`
- quadrant-1 至 quadrant-4 各一行；x-axis / y-axis 用 \`低 --> 高\` 格式

### ECharts
- 必须是合法 JSON：禁止 trailing comma、注释、单引号、函数写法
- 字符串与属性名一律用双引号

输出前自检：删除所有非语法必需的符号；不确定时优先用 \`节点ID[中文标签]\` 与标准 CSV 三列格式。`

export const COMPACT_CHART_FORMAT_PROMPT = `Charts (when needed, fenced blocks only):
- flowchart/mermaid: first line must be flowchart TD or flowchart LR
- sankey: use \`\`\`sankey\`\`\`; first line sankey-beta; each row source,target,value (ASCII commas, no spaces after comma)
- echarts: valid JSON object with series
- math: use \`\`\`math\`\`\` with LaTeX; inline \`$...$\` or \`\(...\)\`; block \`$$...$$\` or \`\\[...\\]\`; do not mix prose inside chart blocks`

function getFirstMeaningfulLine(code: string): string {
  return (
    code
      .trim()
      .split('\n')
      .map((line) => line.trim())
      .find((line) => line.length > 0 && !line.startsWith('%%'))
      ?.toLowerCase() ?? ''
  )
}

function validateMermaidChart(language: string, code: string): ChartValidationResult {
  const normalizedLang = normalizeLanguageId(language)
  const firstLine = getFirstMeaningfulLine(code)

  if (isSankeyDiagram(code, language)) {
    return validateSankeyCode(code)
  }

  const flowchartCheck = validateFlowchartSize(code)
  if (flowchartCheck && !flowchartCheck.ok) {
    return flowchartCheck
  }

  const flowchartLangs = new Set(['flowchart', 'graph', 'orgchart', 'org', 'organization', 'organizationchart'])
  if (flowchartLangs.has(normalizedLang) || firstLine.startsWith('flowchart') || firstLine.startsWith('graph ')) {
    if (!firstLine.startsWith('flowchart') && !firstLine.startsWith('graph ')) {
      return { ok: false, error: '流程图首行必须是 flowchart TD 或 flowchart LR' }
    }
  }

  if (normalizedLang === 'sankey' && !firstLine.startsWith('sankey')) {
    return { ok: false, error: '桑基图首行必须是 sankey-beta，后跟 CSV 行 source,target,value' }
  }

  if (normalizedLang === 'sequence' || normalizedLang === 'sequencediagram') {
    if (!firstLine.startsWith('sequencediagram')) {
      return { ok: false, error: '时序图首行必须是 sequenceDiagram' }
    }
  }

  if (normalizedLang === 'mindmap' || normalizedLang === 'conceptmap') {
    if (!firstLine.startsWith('mindmap')) {
      return { ok: false, error: '思维导图/概念图首行必须是 mindmap' }
    }
  }

  return { ok: true }
}

function validateEchartsSankeySeries(parsed: Record<string, unknown>): ChartValidationResult {
  const series = parsed.series
  const list = Array.isArray(series) ? series : series ? [series] : []
  for (const item of list) {
    if (!item || typeof item !== 'object') continue
    const entry = item as { type?: string; data?: Array<{ source?: string; target?: string }> }
    if (entry.type !== 'sankey' || !Array.isArray(entry.data)) continue

    const rows = entry.data
      .filter((row) => row?.source && row?.target)
      .map((row) => ({
        source: String(row.source),
        target: String(row.target),
        value: 1
      }))

    const cycleCheck = validateSankeyCode(
      ['sankey-beta', ...rows.map((r) => `${r.source},${r.target},1`)].join('\n')
    )
    if (!cycleCheck.ok) return cycleCheck
  }
  return { ok: true }
}

function validateEchartsChart(code: string): ChartValidationResult {
  const trimmed = code.trim()
  if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) {
    return { ok: false, error: 'ECharts 图表必须是合法的 JSON 对象' }
  }

  try {
    const parsed = JSON.parse(trimmed) as Record<string, unknown>
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'ECharts 配置必须是 JSON 对象' }
    }

    const hasSeries = 'series' in parsed
    const hasGraph = Array.isArray(parsed.series)
      ? parsed.series.some(
          (item) => item && typeof item === 'object' && (item as { type?: string }).type === 'graph'
        )
      : false
    const hasNodesLinks = 'nodes' in parsed && 'links' in parsed

    if (!hasSeries && !hasNodesLinks) {
      return { ok: false, error: 'ECharts 配置必须包含 series，或 nodes + links（知识图谱）' }
    }

    const sankeyCheck = validateEchartsSankeySeries(parsed)
    if (!sankeyCheck.ok) return sankeyCheck

    if (hasGraph && !hasNodesLinks) {
      const graphSeries = (Array.isArray(parsed.series) ? parsed.series : [parsed.series]).find(
        (item) => item && typeof item === 'object' && (item as { type?: string }).type === 'graph'
      ) as { data?: unknown[]; links?: unknown[] } | undefined
      if (!graphSeries?.data?.length || !graphSeries?.links?.length) {
        return { ok: false, error: '知识图谱需要 series.data（nodes）与 series.links' }
      }
    }

    return { ok: true }
  } catch {
    return { ok: false, error: 'ECharts JSON 解析失败，请检查语法（勿使用 trailing comma）' }
  }
}

export function normalizeChartCode(language: string, code: string): string {
  const kind = detectDiagramKind(language, code)
  if (kind === 'mermaid') {
    return prepareMermaidCode(language, code)
  }
  if (kind === 'math') {
    return repairMathCode(code)
  }
  return code.trim()
}

export function repairChartCode(language: string, code: string): string {
  const kind = detectDiagramKind(language, code)
  if (kind === 'mermaid') {
    return prepareMermaidCode(language, code)
  }
  if (kind === 'math') {
    return repairMathCode(code)
  }
  return code.trim()
}

export function validateChartCode(
  language: string,
  code: string,
  kind?: DiagramBlockKind
): ChartValidationResult {
  const trimmed = code.trim()
  if (!trimmed) {
    return { ok: false, error: '图表内容为空' }
  }

  const resolvedKind = kind ?? detectDiagramKind(language, trimmed)

  if (resolvedKind === 'mermaid') {
    const normalized = prepareMermaidCode(language, trimmed)
    return validateMermaidChart(language, normalized)
  }

  if (resolvedKind === 'echarts') {
    return validateEchartsChart(trimmed)
  }

  return { ok: true }
}
