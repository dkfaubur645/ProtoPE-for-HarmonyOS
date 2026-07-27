/** 图表格式规范（对齐 protope-electron chartFormatSpec.ts） */
export const CHART_FORMAT_PROMPT_SECTION: string = `## 图表格式规范（必须严格遵守）

每种图表只能使用指定的代码块语言，且首行必须是规定的 diagram header。图表块内禁止 Markdown 说明文字。

| 图表类型 | 代码块语言 | 首行 header / 格式 | 关键约束 |
|---------|-----------|-------------------|----------|
| 流程图 | flowchart 或 mermaid | flowchart TD 或 flowchart LR | 节点 id 用英文字母数字；标签换行用 <br/> |
| 组织结构图 | orgchart 或 mermaid | flowchart TD | 层级用 subgraph 或缩进边 |
| 时序图 | mermaid | sequenceDiagram | 先声明 participant |
| 状态图 | mermaid | stateDiagram-v2 | |
| 甘特图 | mermaid | gantt | |
| 思维导图 | mindmap | mindmap | 用缩进表示层级 |
| 时间线 | timeline 或 mermaid | timeline | |
| 桑基图 | sankey | sankey-beta + CSV | 三列 source,target,value；必须是有向无环图 DAG |
| 象限图 | mermaid | quadrantChart | 数据点用 \`标签: [x, y]\` |
| XY 图 | mermaid | xychart-beta | |
| 统计图 | echarts | 合法 JSON | 必须有 series 字段 |
| 知识图谱 | echarts 或 knowledgegraph | series.type 为 graph | 含 nodes 与 links |
| 数学公式 | math 或 latex | — | 行内可用 $...$ 或 \\(...\\)，块级可用 $$...$$ 或 \\[...\\] |

图表代码块内只输出语法本身，不要夹带解释、Markdown 标题或多余标点。`;
