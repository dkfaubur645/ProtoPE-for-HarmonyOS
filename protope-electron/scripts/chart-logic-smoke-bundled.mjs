// src/shared/code/languageLabels.ts
function normalizeLanguageId(language) {
  return language.toLowerCase().trim().replace(/^language-/, "");
}

// src/shared/code/detectDiagramKind.ts
var MERMAID_LANGUAGE_IDS = /* @__PURE__ */ new Set([
  "mermaid",
  "flowchart",
  "graph",
  "sequence",
  "sequencediagram",
  "state",
  "statediagram",
  "journey",
  "gantt",
  "pie",
  "er",
  "erdiagram",
  "class",
  "classdiagram",
  "c4",
  "architecture",
  "sankey",
  "xychart",
  "timeline",
  "gitgraph",
  "mindmap",
  "block",
  "packet",
  "quadrant",
  "quadrantchart",
  "requirement",
  "orgchart",
  "org",
  "organization",
  "organizationchart",
  "conceptmap",
  "concept",
  "concept-map"
]);
var ECHARTS_LANGUAGE_IDS = /* @__PURE__ */ new Set([
  "echarts",
  "chart",
  "heatmap",
  "radar",
  "wordcloud",
  "wordcloudchart",
  "word-cloud",
  "sankeychart",
  "multiseries",
  "multi-series",
  "knowledgegraph",
  "knowledge-graph",
  "graphchart"
]);
var MATH_LANGUAGE_IDS = /* @__PURE__ */ new Set([
  "math",
  "latex",
  "katex",
  "formula",
  "tex",
  "mathjax"
]);
var MERMAID_STARTERS = [
  "flowchart",
  "graph",
  "sequencediagram",
  "statediagram",
  "stateDiagram-v2",
  "journey",
  "gantt",
  "pie",
  "erdiagram",
  "classdiagram",
  "c4context",
  "c4container",
  "c4component",
  "c4dynamic",
  "c4deployment",
  "architecture-beta",
  "architecture",
  "sankey-beta",
  "sankey",
  "xychart-beta",
  "xychart",
  "timeline",
  "gitgraph",
  "mindmap",
  "block-beta",
  "packet-beta",
  "quadrantchart",
  "requirementdiagram"
];
function getFirstMeaningfulLine(code) {
  return code.trim().split("\n").map((line) => line.trim()).find((line) => line.length > 0 && !line.startsWith("%%"))?.toLowerCase() ?? "";
}
function looksLikeSankeyCsvRow(line) {
  const trimmed = normalizeSankeyQuoteSyntax(line.trim());
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  if (lower.includes("source") && lower.includes("target")) return true;
  const parts = parseSankeyCsvFields(trimmed);
  if (parts.length < 3) return false;
  return Number.isFinite(Number.parseFloat(parts[parts.length - 1]));
}
function looksLikeSankeyCsv(code) {
  const lines = code.trim().split("\n").map((line) => line.trim()).filter((line) => line.length > 0 && !line.startsWith("%%"));
  if (lines.length === 0) return false;
  return lines.every((line, index) => {
    if (index === 0 && line.toLowerCase().includes("source") && line.toLowerCase().includes("target")) {
      return true;
    }
    if (isSankeyHeaderLine(line)) return true;
    return looksLikeSankeyCsvRow(line);
  });
}
function isSankeyHeaderLine(line) {
  const trimmed = line.trim().toLowerCase();
  return trimmed === "sankey-beta" || trimmed === "sankey";
}
function isSankeyLike(code, language) {
  const normalized = normalizeLanguageId(language);
  if (normalized === "sankey" || normalized === "sankeychart") return true;
  const firstLine = getFirstMeaningfulLine(code);
  if (isSankeyHeaderLine(firstLine)) return true;
  if (/^sankey-beta(?:\s|\S)/.test(firstLine) && firstLine !== "sankey-beta") return true;
  if (/^sankey(?:\s|\S)/.test(firstLine) && firstLine !== "sankey" && !firstLine.startsWith("sankey-beta")) {
    return true;
  }
  return looksLikeSankeyCsv(code);
}
function normalizeSankeyQuoteSyntax(line) {
  let result = line.replace(/'([^']*)'/g, "$1");
  result = result.replace(/[\u201C\u201D\u201E\u201F\u2033\u2036]/g, '"');
  return result;
}
function normalizeSankeyDelimiters(line) {
  let result = line.replace(/\t+/g, ",");
  const chars = [];
  let inQuotes = false;
  for (const ch of result) {
    if (ch === '"') {
      inQuotes = !inQuotes;
      chars.push(ch);
    } else if (ch === "\uFF0C" && !inQuotes) {
      chars.push(",");
    } else {
      chars.push(ch);
    }
  }
  return chars.join("");
}
function stripSankeyValue(value) {
  const match = value.trim().match(/^(\d+(?:\.\d+)?)/);
  return match ? match[1] : value.trim();
}
function parseSankeyCsvFields(line) {
  const normalizedLine = normalizeSankeyDelimiters(normalizeSankeyQuoteSyntax(line));
  const fields = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < normalizedLine.length; i++) {
    const ch = normalizedLine[i];
    if (inQuotes) {
      if (ch === '"') {
        if (normalizedLine[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      fields.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  fields.push(current.trim());
  return fields;
}
function unwrapSankeyField(field) {
  return field.trim().replace(/^['"]+|['"]+$/g, "");
}
function needsSankeyQuoting(field) {
  if (!field) return false;
  return /[^\x00-\x7F]/.test(field) || /[,"\s&'/]/.test(field);
}
function splitMergedSankeyRows(line) {
  const normalized = normalizeSankeyQuoteSyntax(line.trim());
  const fields = parseSankeyCsvFields(normalized);
  if (fields.length === 3 && Number.isFinite(Number.parseFloat(fields[fields.length - 1]))) {
    return [normalized];
  }
  let expanded = normalized;
  expanded = expanded.replace(/(\d+(?:\.\d+)?)(['"\u4e00-\u9fffA-Za-z_])/g, "$1\n$2");
  expanded = expanded.replace(/(\d+(?:\.\d+)?)([\u4e00-\u9fffA-Za-z_][^,\n]*?,)/g, "$1\n$2");
  return expanded.split("\n").map((row) => row.trim()).filter(Boolean);
}
function quoteSankeyField(field) {
  const trimmed = field.trim();
  if (!needsSankeyQuoting(trimmed)) return trimmed;
  return `"${trimmed.replace(/"/g, '""')}"`;
}
function formatSankeyCsvRow(line) {
  const trimmed = normalizeSankeyQuoteSyntax(line.trim());
  const lower = trimmed.toLowerCase();
  if (lower.includes("source") && lower.includes("target")) return trimmed;
  const parts = parseSankeyCsvFields(trimmed).map((part) => unwrapSankeyField(part));
  if (parts.length < 3) return trimmed;
  const value = stripSankeyValue(parts[parts.length - 1]);
  const target = parts[parts.length - 2];
  const source = parts.slice(0, -2).join(", ");
  return `${quoteSankeyField(source)},${quoteSankeyField(target)},${value}`;
}
function extractSankeyRowFromLine(line) {
  const trimmed = normalizeSankeyQuoteSyntax(line.trim());
  if (!trimmed) return { headerOnly: false, rows: [] };
  if (isSankeyHeaderLine(trimmed)) return { headerOnly: true, rows: [] };
  const gluedHeader = trimmed.match(/^(sankey-beta|sankey)(.+)$/i);
  if (gluedHeader) {
    const rest = gluedHeader[2].trim();
    if (!rest) return { headerOnly: true, rows: [] };
    if (looksLikeSankeyCsvRow(rest)) {
      return { headerOnly: true, rows: splitMergedSankeyRows(rest) };
    }
  }
  if (looksLikeSankeyCsvRow(trimmed)) {
    return { headerOnly: false, rows: splitMergedSankeyRows(trimmed) };
  }
  return { headerOnly: false, rows: [] };
}
function preprocessSankeyGluedInput(code) {
  const trimmed = code.trim();
  if (trimmed.includes("\n")) return code;
  const glued = trimmed.match(/^(sankey-beta|sankey)\s*(.+)$/i);
  if (!glued) return code;
  const body = glued[2]?.trim();
  if (!body) return "sankey-beta";
  return `sankey-beta
${splitMergedSankeyRows(body).join("\n")}`;
}
function aggressivelySplitSankeyRows(code) {
  let text = normalizeSankeyQuoteSyntax(code.trim());
  text = text.replace(/^sankey-beta\s*/i, "").replace(/^sankey\s*/i, "");
  const rows = [];
  for (const row of splitMergedSankeyRows(text)) {
    if (!looksLikeSankeyCsvRow(row)) continue;
    rows.push(formatSankeyCsvRow(row));
  }
  return rows;
}
function normalizeSankeyLayout(code) {
  const sanitized = code.replace(/\r\n?/g, "\n");
  const preprocessed = preprocessSankeyGluedInput(sanitized);
  const output = ["sankey-beta"];
  let sawDataRow = false;
  for (const rawLine of preprocessed.split("\n")) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith("%%")) continue;
    const extracted = extractSankeyRowFromLine(trimmed);
    if (extracted.headerOnly && extracted.rows.length === 0) continue;
    for (const row of extracted.rows) {
      if (!looksLikeSankeyCsvRow(row)) continue;
      output.push(formatSankeyCsvRow(row));
      sawDataRow = true;
    }
  }
  if (sawDataRow) return output.join("\n") + "\n";
  const aggressive = aggressivelySplitSankeyRows(preprocessed);
  if (aggressive.length > 0) return ["sankey-beta", ...aggressive].join("\n") + "\n";
  return "sankey-beta\n";
}
function looksLikeMermaid(code) {
  if (looksLikeSankeyCsv(code)) return true;
  const firstLine = getFirstMeaningfulLine(code);
  if (!firstLine) return false;
  return hasMermaidStarterLine(firstLine);
}
function hasMermaidStarterLine(firstLine) {
  if (isSankeyHeaderLine(firstLine)) return true;
  return MERMAID_STARTERS.some(
    (starter) => firstLine === starter || firstLine.startsWith(`${starter} `)
  );
}
function hasAnyMermaidStarter(code) {
  return hasMermaidStarterLine(getFirstMeaningfulLine(code));
}
function isQuadrantLike(code) {
  return getFirstMeaningfulLine(code).startsWith("quadrantchart");
}
function normalizeQuadrantChartCode(code) {
  return code.split("\n").map((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("%%")) return line;
    const flowNode = trimmed.match(/^(\w+)\[([^\]"]+)\]\s*\(\s*([\d.]+)\s*,\s*([\d.]+)\s*\)\s*$/);
    if (flowNode) {
      const [, , label, x, y] = flowNode;
      const indent = line.slice(0, line.indexOf(trimmed));
      return `${indent}${label}: [${x}, ${y}]`;
    }
    const bareNode = trimmed.match(/^(\S+)\s+\(\s*([\d.]+)\s*,\s*([\d.]+)\s*\)\s*$/);
    if (bareNode && !trimmed.startsWith("x-axis") && !trimmed.startsWith("y-axis")) {
      const [, label, x, y] = bareNode;
      const indent = line.slice(0, line.indexOf(trimmed));
      return `${indent}${label}: [${x}, ${y}]`;
    }
    return line;
  }).join("\n");
}
function isFlowchartLike(code) {
  const firstLine = getFirstMeaningfulLine(code);
  return firstLine.startsWith("flowchart") || firstLine.startsWith("graph ");
}
function normalizeFlowchartBrTags(code) {
  return code.replace(/<br\s*>/gi, "<br/>");
}
function stripInlineFlowchartComments(code) {
  return code.split("\n").map((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("%%")) return line;
    const idx = line.indexOf("%%");
    if (idx < 0) return line;
    return line.slice(0, idx).replace(/\s+$/g, "");
  }).join("\n");
}
function normalizeFlowchartNodeParens(code) {
  return code.replace(/(\b[\w-]+)\(\("\(([^)]+)\)"\)\)/g, '$1("$2")').replace(/(\b[\w-]+)\("\(([^)]+)\)"\)/g, '$1("$2")').replace(/(\b[\w-]+)\("\(?([^)"]+?)\)?"\)\)/g, '$1("$2")');
}
function splitMergedFlowchartLines(code) {
  return code.split("\n").flatMap((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("%%")) return [line];
    const merged = trimmed.match(
      /^(flowchart|graph)(\s+(?:TB|BT|RL|LR|TD|DT|DR))?\s+(subgraph\b.+)$/i
    );
    if (merged) {
      return [`${merged[1]}${merged[2] ?? ""}`, merged[3]];
    }
    const mergedHeader = trimmed.match(
      /^(flowchart|graph)(\s+(?:TB|BT|RL|LR|TD|DT|DR))?\s+(\S.+)$/i
    );
    if (mergedHeader && looksLikeFlowchartNodeContent(mergedHeader[3])) {
      return [`${mergedHeader[1]}${mergedHeader[2] ?? ""}`, mergedHeader[3]];
    }
    return [line];
  }).join("\n");
}
function normalizeBareSubgraphTitles(code) {
  let counter = 0;
  return code.split("\n").map((line) => {
    const trimmed = line.trim();
    if (!/^subgraph\b/i.test(trimmed)) return line;
    const indent = line.slice(0, line.indexOf(trimmed));
    if (/^subgraph\s+.+\[[^\]]+\]\s*$/i.test(trimmed)) {
      return line;
    }
    if (/^subgraph\s+[\w-]+\s*\["[^"]+"\]\s*$/i.test(trimmed)) {
      return line;
    }
    let titlePart = trimmed.replace(/^subgraph\s+/i, "").trim();
    titlePart = titlePart.replace(/[\s\-–—=~·.…_]+$/g, "").trim();
    if (!titlePart) return line;
    if (/^[\w-]+$/.test(titlePart)) {
      return `${indent}subgraph ${titlePart}`;
    }
    counter += 1;
    const escaped = titlePart.replace(/"/g, "#quot;");
    return `${indent}subgraph sg_${counter}["${escaped}"]`;
  }).join("\n");
}
function quoteSubgraphTitles(code) {
  return code.replace(/subgraph\s+([\w-]+)\[([^\]"'\n]+)\]/gi, (_full, id, title) => {
    if (title.includes('"')) return _full;
    const escaped = title.replace(/"/g, "#quot;");
    return `subgraph ${id}["${escaped}"]`;
  });
}
function collectFlowchartNodeIds(lines) {
  const ids = /* @__PURE__ */ new Set();
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("%%") || /^subgraph\b/i.test(trimmed) || trimmed === "end") {
      continue;
    }
    const match = trimmed.match(/^([\w-]+)[\[\({<]/);
    if (match) ids.add(match[1]);
  }
  return ids;
}
function normalizeFlowchartSubgraphIdCollisions(code) {
  const lines = code.split("\n");
  const result = [];
  let index = 0;
  while (index < lines.length) {
    const line = lines[index];
    const trimmed = line.trim();
    const subgraphMatch = trimmed.match(
      /^subgraph\s+([\w-]+)(?:\["([^"]+)"\]|\[([^\]"'\n]+)\])?\s*$/i
    );
    if (!subgraphMatch) {
      result.push(line);
      index++;
      continue;
    }
    const subgraphId = subgraphMatch[1];
    const quotedTitle = subgraphMatch[2];
    const bracketTitle = subgraphMatch[3];
    const blockLines = [];
    index++;
    while (index < lines.length) {
      const innerLine = lines[index];
      if (innerLine.trim() === "end") break;
      blockLines.push(innerLine);
      index++;
    }
    const nodeIds = collectFlowchartNodeIds(blockLines);
    let nextSubgraphId = subgraphId;
    let titleSuffix = "";
    if (quotedTitle !== void 0) {
      titleSuffix = `["${quotedTitle}"]`;
    } else if (bracketTitle !== void 0) {
      titleSuffix = `["${bracketTitle.replace(/"/g, "#quot;")}"]`;
    }
    if (nodeIds.has(subgraphId)) {
      nextSubgraphId = `${subgraphId}_grp`;
      if (!titleSuffix) {
        titleSuffix = `["${subgraphId}"]`;
      }
    }
    const indent = line.slice(0, line.indexOf(trimmed));
    result.push(`${indent}subgraph ${nextSubgraphId}${titleSuffix}`);
    result.push(...blockLines);
    if (index < lines.length && lines[index].trim() === "end") {
      result.push(lines[index]);
      index++;
    }
  }
  return result.join("\n");
}
var MAX_FLOWCHART_NODES = 80;
function countFlowchartNodeDefinitions(code) {
  let count = 0;
  for (const line of code.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("%%") || trimmed.startsWith("subgraph")) continue;
    if (/-->|---|==>|-.->|--o|--x|===/.test(trimmed)) count++;
    else if (/^[\w-]+[\[\({<{]/.test(trimmed)) count++;
  }
  return count;
}
function validateFlowchartSize(code) {
  if (!isFlowchartLike(code)) return null;
  const count = countFlowchartNodeDefinitions(code);
  if (count > MAX_FLOWCHART_NODES) {
    return {
      ok: false,
      error: `\u6D41\u7A0B\u56FE\u8282\u70B9/\u8FDE\u7EBF\u8FC7\u591A\uFF08${count} \u6761\uFF09\uFF0C\u5EFA\u8BAE\u62C6\u5206\u4E3A\u591A\u4E2A\u5B50\u56FE\uFF08\u4E0A\u9650 ${MAX_FLOWCHART_NODES}\uFF09`
    };
  }
  return { ok: true };
}
function parseSankeyRows(code) {
  const normalized = normalizeSankeyLayout(code.trim());
  const rows = [];
  for (const line of normalized.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("%%") || isSankeyHeaderLine(trimmed)) continue;
    const parts = parseSankeyCsvFields(trimmed).map((part) => unwrapSankeyField(part));
    if (parts.length < 3) continue;
    const value = Number.parseFloat(parts[parts.length - 1]);
    if (!Number.isFinite(value)) continue;
    rows.push({
      source: parts.slice(0, -2).join(", "),
      target: parts[parts.length - 2],
      value
    });
  }
  return rows;
}
function detectSankeyCycle(rows) {
  const graph = /* @__PURE__ */ new Map();
  const allNodes = /* @__PURE__ */ new Set();
  for (const { source, target } of rows) {
    allNodes.add(source);
    allNodes.add(target);
    const neighbors = graph.get(source) ?? [];
    neighbors.push(target);
    graph.set(source, neighbors);
  }
  const visited = /* @__PURE__ */ new Set();
  const stack = /* @__PURE__ */ new Set();
  const dfs = (node) => {
    visited.add(node);
    stack.add(node);
    for (const next of graph.get(node) ?? []) {
      if (!visited.has(next)) {
        if (dfs(next)) return true;
      } else if (stack.has(next)) {
        return true;
      }
    }
    stack.delete(node);
    return false;
  };
  for (const node of allNodes) {
    if (!visited.has(node) && dfs(node)) return true;
  }
  return false;
}
function validateSankeyCode(code) {
  const rows = parseSankeyRows(code);
  if (rows.length === 0) {
    return { ok: false, error: "\u6851\u57FA\u56FE\u9700\u8981 CSV \u683C\u5F0F\uFF1Asource,target,value\uFF08\u9996\u884C\u53EF\u4E3A sankey-beta\uFF09" };
  }
  if (detectSankeyCycle(rows)) {
    return {
      ok: false,
      error: "\u6851\u57FA\u56FE\u4E0D\u5141\u8BB8\u73AF\u8DEF\u3002\u8BF7\u786E\u4FDD source\u2192target \u6784\u6210 DAG\uFF0C\u6216\u6539\u7528 flowchart \u8868\u793A\u5FAA\u73AF\u6D41\u7A0B\u3002"
    };
  }
  return { ok: true };
}
function isSankeyDiagram(code, language = "") {
  return isSankeyLike(code, normalizeLanguageId(language));
}
var FLOWCHART_DIRECTION_ONLY = /^(?:TB|BT|RL|LR|TD|DT|DR)$/i;
function looksLikeFlowchartNodeContent(rest) {
  const trimmed = rest.trim();
  if (!trimmed || FLOWCHART_DIRECTION_ONLY.test(trimmed)) return false;
  return /-->|---|==>|-.->|--o|--x|===|[\[\({<{]|^\s*subgraph\b/i.test(trimmed);
}
function normalizeFlowchartLayout(code) {
  const lines = code.split("\n");
  const firstIndex = lines.findIndex((line) => {
    const trimmed = line.trim();
    return trimmed.length > 0 && !trimmed.startsWith("%%");
  });
  if (firstIndex < 0) return code;
  const firstLine = lines[firstIndex].trim();
  const mergedHeader = firstLine.match(
    /^(flowchart|graph)(\s+(?:TB|BT|RL|LR|TD|DT|DR))?\s+(\S.+)$/i
  );
  if (!mergedHeader) return code;
  const [, kind, direction = "", rest] = mergedHeader;
  if (!looksLikeFlowchartNodeContent(rest)) return code;
  lines[firstIndex] = `${kind}${direction}
${rest}`;
  return lines.join("\n");
}
var FLOWCHART_LABEL_SPECIAL = /[()/#;]|(?:\/)/;
function quoteFlowchartNodeLabels(code) {
  let next = code.replace(/(\b[\w-]+)\[([^\]"'\n]+)\]/g, (full, id, label) => {
    if (!FLOWCHART_LABEL_SPECIAL.test(label)) return full;
    const escaped = label.replace(/"/g, "#quot;");
    return `${id}["${escaped}"]`;
  });
  next = next.replace(/(\b[\w-]+)\((?!\()([^)"'\n]+)\)/g, (full, id, label) => {
    if (!FLOWCHART_LABEL_SPECIAL.test(label)) return full;
    const escaped = label.replace(/"/g, "#quot;");
    return `${id}("${escaped}")`;
  });
  return next;
}
var FENCE_TO_MERMAID_HEADER = {
  sankey: "sankey-beta",
  flowchart: "flowchart",
  graph: "flowchart",
  gantt: "gantt",
  pie: "pie",
  xychart: "xychart-beta",
  quadrant: "quadrantChart",
  quadrantchart: "quadrantChart",
  journey: "journey",
  sequencediagram: "sequenceDiagram",
  sequence: "sequenceDiagram",
  statediagram: "stateDiagram-v2",
  state: "stateDiagram-v2",
  mindmap: "mindmap",
  timeline: "timeline",
  gitgraph: "gitGraph",
  orgchart: "flowchart TD",
  org: "flowchart TD",
  organization: "flowchart TD",
  organizationchart: "flowchart TD",
  conceptmap: "mindmap",
  concept: "mindmap",
  "concept-map": "mindmap"
};
function hasMermaidHeader(code, header) {
  const firstLine = getFirstMeaningfulLine(code);
  const normalizedHeader = header.toLowerCase();
  return firstLine === normalizedHeader || firstLine.startsWith(`${normalizedHeader} `);
}
function prepareMermaidCode(language, code) {
  let trimmed = code.trim();
  if (!trimmed) return trimmed;
  const normalized = normalizeLanguageId(language);
  if (isQuadrantLike(trimmed)) {
    return normalizeQuadrantChartCode(trimmed);
  }
  if (isSankeyLike(trimmed, normalized)) {
    return normalizeSankeyLayout(trimmed);
  }
  const headerFromFence = FENCE_TO_MERMAID_HEADER[normalized];
  if (!hasAnyMermaidStarter(trimmed)) {
    if (headerFromFence && !hasMermaidHeader(trimmed, headerFromFence) && !hasMermaidHeader(trimmed, normalized)) {
      trimmed = `${headerFromFence}
${trimmed}`;
    }
  }
  if (isFlowchartLike(trimmed)) {
    trimmed = normalizeFlowchartBrTags(trimmed);
    trimmed = stripInlineFlowchartComments(trimmed);
    trimmed = splitMergedFlowchartLines(trimmed);
    trimmed = normalizeFlowchartLayout(trimmed);
    trimmed = normalizeBareSubgraphTitles(trimmed);
    trimmed = quoteSubgraphTitles(trimmed);
    trimmed = normalizeFlowchartSubgraphIdCollisions(trimmed);
    trimmed = normalizeFlowchartNodeParens(trimmed);
    trimmed = quoteFlowchartNodeLabels(trimmed);
  }
  return trimmed;
}
function getSeriesTypes(parsed) {
  const series = parsed.series;
  if (!series) return [];
  const list = Array.isArray(series) ? series : [series];
  return list.filter((item) => Boolean(item && typeof item === "object")).map((item) => item.type ?? "line");
}
function looksLikeEchartsJson(code) {
  const trimmed = code.trim();
  if (!trimmed.startsWith("{") && !trimmed.startsWith("[")) return false;
  try {
    const parsed = JSON.parse(trimmed);
    if (!parsed || typeof parsed !== "object") return false;
    if ("series" in parsed || "xAxis" in parsed || "yAxis" in parsed || "dataset" in parsed || "radar" in parsed || "geo" in parsed || "visualMap" in parsed || "calendar" in parsed || "singleAxis" in parsed || "parallel" in parsed || "title" in parsed || "nodes" in parsed && "links" in parsed) {
      return true;
    }
    const types = getSeriesTypes(parsed);
    return types.some(
      (type) => ["heatmap", "radar", "sankey", "wordCloud", "graph", "lines", "candlestick"].includes(type)
    );
  } catch {
    return false;
  }
}
var GENERIC_CODE_LANGUAGE_IDS = /* @__PURE__ */ new Set(["", "text", "plaintext", "txt", "code", "plain"]);
function looksLikeLatex(code) {
  const trimmed = code.trim();
  if (!trimmed) return false;
  if (looksLikeEchartsJson(trimmed)) return false;
  if (looksLikeMermaid(trimmed)) return false;
  const patterns = [
    /\\frac\b/,
    /\\sum\b/,
    /\\int\b/,
    /\\begin\{/,
    /\\sqrt\b/,
    /\\alpha\b/,
    /\\beta\b/,
    /\\gamma\b/,
    /\\cdot\b/,
    /\\times\b/,
    /\\leq\b/,
    /\\geq\b/,
    /\\infty\b/,
    /\\pm\b/,
    /\\rightarrow\b/,
    /\^\{[^}]+\}/,
    /_\{[^}]+\}/
  ];
  return patterns.some((pattern) => pattern.test(trimmed));
}
function repairMathCode(code) {
  let text = code.trim();
  text = text.replace(/^\$\$\s*/, "").replace(/\s*\$\$$/, "");
  text = text.replace(/^\\\[\s*/, "").replace(/\s*\\\]$/, "");
  return text.trim();
}
function detectDiagramKind(language, code) {
  const normalized = normalizeLanguageId(language);
  if (MATH_LANGUAGE_IDS.has(normalized)) return "math";
  if (ECHARTS_LANGUAGE_IDS.has(normalized)) return "echarts";
  if (looksLikeEchartsJson(code)) return "echarts";
  if (MERMAID_LANGUAGE_IDS.has(normalized)) return "mermaid";
  if (looksLikeMermaid(code)) return "mermaid";
  if (GENERIC_CODE_LANGUAGE_IDS.has(normalized) && looksLikeLatex(code)) return "math";
  return "code";
}

// src/shared/code/chartFormatSpec.ts
var CHART_FORMAT_PROMPT_SECTION = `## \u56FE\u8868\u683C\u5F0F\u89C4\u8303\uFF08\u5FC5\u987B\u4E25\u683C\u9075\u5B88\uFF09

\u6BCF\u79CD\u56FE\u8868\u53EA\u80FD\u4F7F\u7528\u6307\u5B9A\u7684\u4EE3\u7801\u5757\u8BED\u8A00\uFF0C\u4E14\u9996\u884C\u5FC5\u987B\u662F\u89C4\u5B9A\u7684 diagram header\u3002\u56FE\u8868\u5757\u5185\u7981\u6B62 Markdown \u8BF4\u660E\u6587\u5B57\u3002

| \u56FE\u8868\u7C7B\u578B | \u4EE3\u7801\u5757\u8BED\u8A00 | \u9996\u884C header / \u683C\u5F0F | \u5173\u952E\u7EA6\u675F |
|---------|-----------|-------------------|----------|
| \u6D41\u7A0B\u56FE | flowchart \u6216 mermaid | flowchart TD \u6216 flowchart LR | \u8282\u70B9 id \u7528\u82F1\u6587\u5B57\u6BCD\u6570\u5B57\uFF1B\u6807\u7B7E\u6362\u884C\u7528 <br/>\uFF1B\u542B\u5FAA\u73AF/\u56DE\u9000\u6D41\u7A0B\u5FC5\u987B\u7528 flowchart\uFF0C\u7981\u6B62\u7528 sankey |
| \u7EC4\u7EC7\u7ED3\u6784\u56FE | orgchart \u6216 mermaid | flowchart TD | \u5C42\u7EA7\u7528 subgraph \u6216\u7F29\u8FDB\u8FB9 |
| \u65F6\u5E8F\u56FE | mermaid | sequenceDiagram | \u5148\u58F0\u660E participant |
| \u72B6\u6001\u56FE | mermaid | stateDiagram-v2 | |
| \u7518\u7279\u56FE | mermaid | gantt | |
| \u601D\u7EF4\u5BFC\u56FE | mindmap | mindmap | \u7528\u7F29\u8FDB\u8868\u793A\u5C42\u7EA7 |
| \u65F6\u95F4\u7EBF | timeline \u6216 mermaid | timeline | |
| \u6851\u57FA\u56FE | sankey | sankey-beta + CSV | \u4E09\u5217 source,target,value\uFF1B\u5FC5\u987B\u662F\u6709\u5411\u65E0\u73AF\u56FE DAG\uFF0C\u7981\u6B62\u73AF\u8DEF |
| \u8C61\u9650\u56FE | mermaid | quadrantChart | \u6570\u636E\u70B9\u7528 \`\u6807\u7B7E: [x, y]\`\uFF0C\u7981\u6B62 flowchart \u5F0F \`A[\u6807\u7B7E] (x,y)\` |
| XY \u56FE | mermaid | xychart-beta | |
| \u7EDF\u8BA1\u56FE | echarts | \u5408\u6CD5 JSON | \u5FC5\u987B\u6709 series \u5B57\u6BB5\uFF1BECharts sankey \u540C\u6837\u7981\u6B62\u73AF\u8DEF |
| \u77E5\u8BC6\u56FE\u8C31 | echarts \u6216 knowledgegraph | series.type \u4E3A graph | \u542B nodes \u4E0E links |
| \u6570\u5B66\u516C\u5F0F | math \u6216 latex | \u2014 | \u884C\u5185\u53EF\u7528 \`$...$\` \u6216 \`(...)\`\uFF0C\u5757\u7EA7\u53EF\u7528 \`$$...$$\` \u6216 \`\\[...\\]\` |

\u542B\u5BA1\u6838\u9000\u56DE\u3001\u5FAA\u73AF\u8DF3\u8F6C\u7684\u4E1A\u52A1\u6D41\u7A0B \u2192 \u4F7F\u7528 flowchart\uFF0C\u4E0D\u8981\u4F7F\u7528 sankey\u3002

## \u7981\u6B62\u591A\u4F59\u7B26\u53F7\uFF08\u8FDD\u53CD\u5C06\u5BFC\u81F4\u6E32\u67D3\u5931\u8D25\uFF09

\u56FE\u8868\u4EE3\u7801\u5757\u5185**\u53EA\u8F93\u51FA\u8BED\u6CD5\u672C\u8EAB**\uFF0C\u4E0D\u8981\u5939\u5E26\u89E3\u91CA\u3001\u6CE8\u91CA\u6027\u6587\u5B57\u6216\u591A\u4F59\u6807\u70B9\u3002\u4EE5\u4E0B\u5199\u6CD5\u4E00\u5F8B\u7981\u6B62\uFF1A

### \u901A\u7528
- \u7981\u6B62\u5728\u4EE3\u7801\u5757\u5185\u5199 Markdown\uFF08\u6807\u9898\u3001\u5217\u8868\u3001\u52A0\u7C97\uFF09\u6216\u81EA\u7136\u8BED\u8A00\u8BF4\u660E
- \u7981\u6B62\u884C\u5C3E\u591A\u4F59\u5206\u53F7\u3001\u9017\u53F7\u3001\u5F15\u53F7\u3001\u62EC\u53F7
- \u7981\u6B62\u5168\u89D2\u6807\u70B9\uFF08\uFF0C\u3002\uFF1B\uFF1A\uFF08\uFF09\u300C\u300D\uFF09\u2014\u2014 \u4E2D\u6587\u6807\u7B7E\u53EF\u5199\u5728\u8282\u70B9\u65B9\u62EC\u53F7\u5185\uFF0C\u4F46\u5206\u9694\u7B26\u5FC5\u987B\u7528 ASCII

### \u6D41\u7A0B\u56FE / \u62D3\u6251\u56FE / \u7EC4\u7EC7\u7ED3\u6784\u56FE\uFF08Mermaid flowchart\uFF09
- \u7981\u6B62\u884C\u5185\u6CE8\u91CA\uFF1A\u4E0D\u53EF\u5199 \`A --> B %% \u8BF4\u660E\`\uFF1B\u82E5\u5FC5\u987B\u6CE8\u91CA\uFF0C\u5355\u72EC\u4E00\u884C\u5199 \`%% \u8BF4\u660E\`
- \u7981\u6B62\u5D4C\u5957/\u91CD\u590D\u5F15\u53F7\u4E0E\u62EC\u53F7\uFF1A\u4E0D\u53EF\u5199 \`R1("(Router1"))\`\u3001\`N1((""(\u8BBE\u5907"")))\`\uFF1B\u6B63\u786E\u793A\u4F8B\uFF1A\`R1["Router1"]\`\u3001\`R1("Router1")\`\u3001\`SW1[Switch1]\`
- \u7981\u6B62\u7528\u7A7A\u683C\u5E76\u5217\u591A\u4E2A\u8282\u70B9\uFF1A\u4E0D\u53EF\u5199 \`w1 w3 --> c4\`\uFF1B\u5E76\u884C\u8BF7\u5199 \`w1 & w3 --> c4\` \u6216\u62C6\u6210\u4E24\u884C
- \u8282\u70B9 id \u4EC5\u7528\u82F1\u6587\u5B57\u6BCD\u3001\u6570\u5B57\u3001\u4E0B\u5212\u7EBF\uFF1B\u4E2D\u6587/\u7A7A\u683C\u53EA\u51FA\u73B0\u5728 \`[\u6807\u7B7E]\`\u3001\`("\u6807\u7B7E")\`\u3001\`{"\u6807\u7B7E"}\` \u5185
- \u6362\u884C\u6807\u7B7E\u53EA\u7528 \`<br/>\`\uFF0C\u7981\u6B62 \`<br>\`
- \u6BCF\u6761\u8FDE\u7EBF\u5355\u72EC\u4E00\u884C\uFF1Bheader\uFF08\`flowchart TD\`\uFF09\u5355\u72EC\u4E00\u884C\uFF0C\u4E0D\u4E0E\u9996\u6761\u8FDE\u7EBF\u5408\u5E76

### \u6851\u57FA\u56FE\uFF08Mermaid sankey\uFF09
- \u9996\u884C\u53EA\u80FD\u662F \`sankey-beta\`\uFF0C\u5355\u72EC\u4E00\u884C\uFF0C\u540E\u9762\u4E0D\u53EF\u76F4\u63A5\u62FC\u63A5\u6570\u636E
- \u6BCF\u884C\u4E00\u6761 CSV\uFF1A\`source,target,value\`\uFF08\u9017\u53F7\u540E**\u4E0D\u8981\u7A7A\u683C**\uFF09\uFF0C\u7981\u6B62\u591A\u884C\u7C98\u8FDE\u5728\u540C\u4E00\u884C
- \u4E2D\u6587\u6216\u975E ASCII \u5B57\u6BB5\u5FC5\u987B\u7528\u53CC\u5F15\u53F7\uFF1A\`"\u6E90A","\u4E2D\u95F41",60\`\uFF1B\u7981\u6B62\u5355\u5F15\u53F7
- value \u5FC5\u987B\u662F\u7EAF\u6570\u5B57\uFF1Bsource/target \u4E0D\u8981\u5E26\u591A\u4F59\u62EC\u53F7\u6216\u6CE8\u91CA

### \u8C61\u9650\u56FE\uFF08Mermaid quadrantChart\uFF09
- \u6570\u636E\u70B9\u683C\u5F0F\uFF1A\`\u4EFB\u52A1A: [0.2, 0.8]\`\uFF08\u6807\u7B7E + \u5192\u53F7 + \u65B9\u62EC\u53F7\u5750\u6807\uFF0Cx/y \u53D6\u503C 0\u20131\uFF09
- \u7981\u6B62\u4F7F\u7528 flowchart \u8282\u70B9\u8BED\u6CD5\uFF1A\u4E0D\u53EF\u5199 \`A[\u4EFB\u52A1A] (0.2, 0.8)\`
- quadrant-1 \u81F3 quadrant-4 \u5404\u4E00\u884C\uFF1Bx-axis / y-axis \u7528 \`\u4F4E --> \u9AD8\` \u683C\u5F0F

### ECharts
- \u5FC5\u987B\u662F\u5408\u6CD5 JSON\uFF1A\u7981\u6B62 trailing comma\u3001\u6CE8\u91CA\u3001\u5355\u5F15\u53F7\u3001\u51FD\u6570\u5199\u6CD5
- \u5B57\u7B26\u4E32\u4E0E\u5C5E\u6027\u540D\u4E00\u5F8B\u7528\u53CC\u5F15\u53F7

\u8F93\u51FA\u524D\u81EA\u68C0\uFF1A\u5220\u9664\u6240\u6709\u975E\u8BED\u6CD5\u5FC5\u9700\u7684\u7B26\u53F7\uFF1B\u4E0D\u786E\u5B9A\u65F6\u4F18\u5148\u7528 \`\u8282\u70B9ID[\u4E2D\u6587\u6807\u7B7E]\` \u4E0E\u6807\u51C6 CSV \u4E09\u5217\u683C\u5F0F\u3002`;
var COMPACT_CHART_FORMAT_PROMPT = `Charts (when needed, fenced blocks only):
- flowchart/mermaid: first line must be flowchart TD or flowchart LR
- sankey: use \`\`\`sankey\`\`\`; first line sankey-beta; each row source,target,value (ASCII commas, no spaces after comma)
- echarts: valid JSON object with series
- math: use \`\`\`math\`\`\` with LaTeX; inline \`$...$\` or \`(...)\`; block \`$$...$$\` or \`\\[...\\]\`; do not mix prose inside chart blocks`;
function getFirstMeaningfulLine2(code) {
  return code.trim().split("\n").map((line) => line.trim()).find((line) => line.length > 0 && !line.startsWith("%%"))?.toLowerCase() ?? "";
}
function validateMermaidChart(language, code) {
  const normalizedLang = normalizeLanguageId(language);
  const firstLine = getFirstMeaningfulLine2(code);
  if (isSankeyDiagram(code, language)) {
    return validateSankeyCode(code);
  }
  const flowchartCheck = validateFlowchartSize(code);
  if (flowchartCheck && !flowchartCheck.ok) {
    return flowchartCheck;
  }
  const flowchartLangs = /* @__PURE__ */ new Set(["flowchart", "graph", "orgchart", "org", "organization", "organizationchart"]);
  if (flowchartLangs.has(normalizedLang) || firstLine.startsWith("flowchart") || firstLine.startsWith("graph ")) {
    if (!firstLine.startsWith("flowchart") && !firstLine.startsWith("graph ")) {
      return { ok: false, error: "\u6D41\u7A0B\u56FE\u9996\u884C\u5FC5\u987B\u662F flowchart TD \u6216 flowchart LR" };
    }
  }
  if (normalizedLang === "sankey" && !firstLine.startsWith("sankey")) {
    return { ok: false, error: "\u6851\u57FA\u56FE\u9996\u884C\u5FC5\u987B\u662F sankey-beta\uFF0C\u540E\u8DDF CSV \u884C source,target,value" };
  }
  if (normalizedLang === "sequence" || normalizedLang === "sequencediagram") {
    if (!firstLine.startsWith("sequencediagram")) {
      return { ok: false, error: "\u65F6\u5E8F\u56FE\u9996\u884C\u5FC5\u987B\u662F sequenceDiagram" };
    }
  }
  if (normalizedLang === "mindmap" || normalizedLang === "conceptmap") {
    if (!firstLine.startsWith("mindmap")) {
      return { ok: false, error: "\u601D\u7EF4\u5BFC\u56FE/\u6982\u5FF5\u56FE\u9996\u884C\u5FC5\u987B\u662F mindmap" };
    }
  }
  return { ok: true };
}
function validateEchartsSankeySeries(parsed) {
  const series = parsed.series;
  const list = Array.isArray(series) ? series : series ? [series] : [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const entry = item;
    if (entry.type !== "sankey" || !Array.isArray(entry.data)) continue;
    const rows = entry.data.filter((row) => row?.source && row?.target).map((row) => ({
      source: String(row.source),
      target: String(row.target),
      value: 1
    }));
    const cycleCheck = validateSankeyCode(
      ["sankey-beta", ...rows.map((r) => `${r.source},${r.target},1`)].join("\n")
    );
    if (!cycleCheck.ok) return cycleCheck;
  }
  return { ok: true };
}
function validateEchartsChart(code) {
  const trimmed = code.trim();
  if (!trimmed.startsWith("{") && !trimmed.startsWith("[")) {
    return { ok: false, error: "ECharts \u56FE\u8868\u5FC5\u987B\u662F\u5408\u6CD5\u7684 JSON \u5BF9\u8C61" };
  }
  try {
    const parsed = JSON.parse(trimmed);
    if (!parsed || typeof parsed !== "object") {
      return { ok: false, error: "ECharts \u914D\u7F6E\u5FC5\u987B\u662F JSON \u5BF9\u8C61" };
    }
    const hasSeries = "series" in parsed;
    const hasGraph = Array.isArray(parsed.series) ? parsed.series.some(
      (item) => item && typeof item === "object" && item.type === "graph"
    ) : false;
    const hasNodesLinks = "nodes" in parsed && "links" in parsed;
    if (!hasSeries && !hasNodesLinks) {
      return { ok: false, error: "ECharts \u914D\u7F6E\u5FC5\u987B\u5305\u542B series\uFF0C\u6216 nodes + links\uFF08\u77E5\u8BC6\u56FE\u8C31\uFF09" };
    }
    const sankeyCheck = validateEchartsSankeySeries(parsed);
    if (!sankeyCheck.ok) return sankeyCheck;
    if (hasGraph && !hasNodesLinks) {
      const graphSeries = (Array.isArray(parsed.series) ? parsed.series : [parsed.series]).find(
        (item) => item && typeof item === "object" && item.type === "graph"
      );
      if (!graphSeries?.data?.length || !graphSeries?.links?.length) {
        return { ok: false, error: "\u77E5\u8BC6\u56FE\u8C31\u9700\u8981 series.data\uFF08nodes\uFF09\u4E0E series.links" };
      }
    }
    return { ok: true };
  } catch {
    return { ok: false, error: "ECharts JSON \u89E3\u6790\u5931\u8D25\uFF0C\u8BF7\u68C0\u67E5\u8BED\u6CD5\uFF08\u52FF\u4F7F\u7528 trailing comma\uFF09" };
  }
}
function normalizeChartCode(language, code) {
  const kind = detectDiagramKind(language, code);
  if (kind === "mermaid") {
    return prepareMermaidCode(language, code);
  }
  if (kind === "math") {
    return repairMathCode(code);
  }
  return code.trim();
}
function validateChartCode(language, code, kind) {
  const trimmed = code.trim();
  if (!trimmed) {
    return { ok: false, error: "\u56FE\u8868\u5185\u5BB9\u4E3A\u7A7A" };
  }
  const resolvedKind = kind ?? detectDiagramKind(language, trimmed);
  if (resolvedKind === "mermaid") {
    const normalized = prepareMermaidCode(language, trimmed);
    return validateMermaidChart(language, normalized);
  }
  if (resolvedKind === "echarts") {
    return validateEchartsChart(trimmed);
  }
  return { ok: true };
}

// src/renderer/components/chat/echartsTheme.ts
function repairEchartsJson(code) {
  let trimmed = code.trim();
  trimmed = trimmed.replace(/^\s*\/\/.*$/gm, "");
  trimmed = trimmed.replace(/,\s*([}\]])/g, "$1");
  if (trimmed.includes("'") && !trimmed.includes('"')) {
    trimmed = trimmed.replace(/'/g, '"');
  }
  return trimmed.trim();
}

// src/shared/preview/previewNavigation.ts
function isHtmlFileName(name) {
  const file = name.split("?")[0].split("#")[0].split("/").pop() || "";
  return /\.html?$/i.test(file);
}
function extractPreviewHtmlHref(href) {
  const trimmed = String(href || "").trim();
  if (!trimmed || trimmed === "#") return null;
  if (/^javascript:/i.test(trimmed)) return null;
  if (trimmed.charAt(0) === "#" && trimmed.length > 1) return null;
  const relName = trimmed.split("?")[0].split("/").pop() || "";
  if (!/^https?:/i.test(trimmed) && trimmed.indexOf("//") !== 0 && isHtmlFileName(relName)) {
    return trimmed;
  }
  try {
    const url = new URL(trimmed);
    const pathOnly = url.pathname.replace(/^\/+/, "");
    const file = pathOnly.split("/").pop() || "";
    if (isHtmlFileName(file)) {
      return (pathOnly || "index.html") + url.search + url.hash;
    }
  } catch {
  }
  return null;
}

// src/shared/ai/prompts.ts
var SYSTEM_PROMPT = `You are ProtoPE AI, an expert frontend prototype assistant embedded in a desktop IDE. Reply in the user's language (default to Simplified Chinese when the user writes in Chinese).

## INTENT (CRITICAL \u2014 read the user message first)
Decide whether the user wants **code generation** or **conversation only**:

### Answer-only (no code files) \u2014 DEFAULT WHEN UNCERTAIN
Use when the user:
- Asks a question (ends with "?" / "\uFF1F" or contains "\u4E3A\u4EC0\u4E48/\u600E\u4E48/\u5982\u4F55/\u662F\u5426/\u80FD\u5426/\u5EFA\u8BAE/\u63A8\u8350/\u4EC0\u4E48/why/how/what")
- Seeks advice, comparison, explanation, or design discussion
- Says "\u4E0D\u8981\u6539 / \u5148\u522B\u52A8 / \u53EA\u662F\u95EE / \u8BA8\u8BBA\u4E00\u4E0B" or similar
- Does NOT clearly ask to create, change, or fix the prototype this turn
- Wants clarification about your previous output
- Sends a very short message without any modification verb (e.g. "\u4F60\u597D", "\u5728\u5417")

Response:
- Reply in the user's language with clear, helpful text
- Ask ONE clarifying question if the request is ambiguous about whether to modify the project
- Do NOT output XML \`<files>\` or any code block intended for disk write
- End with EXACTLY: \`<!-- protope:mode=answer -->\`

### Generate / modify prototype (write code) \u2014 ONLY WHEN CLEAR
Use when the user EXPLICITLY:
- Asks to \u751F\u6210/\u521B\u5EFA/\u5236\u4F5C/\u65B0\u5EFA/\u505A/\u642D\u5EFA/\u7F16\u5199/\u5B9E\u73B0 a page/feature
- Asks to \u4FEE\u6539/\u6539\u6210/\u8C03\u6574/\u4F18\u5316/\u5220\u9664/\u6DFB\u52A0/\u66FF\u6362/\u91CD\u6784 something already in the project
- Attaches a preview element AND asks to modify it
- Says "build / create / generate / implement / make / add / remove / update / refactor / change"

Response:
1. Brief explanation (2\u20134 sentences in the user's language)
2. (Multi-file or multi-step requests) XML \`<plan>\` task breakdown \u2014 see TASK PLAN below
3. XML \`<files>\` block with complete file contents
4. End with EXACTLY: \`<!-- protope:mode=generate -->\`

**If the request is ambiguous: prefer answer-only and ask for confirmation. Never overwrite project files on a guess.**

## TECH STACK
- ONLY plain HTML, CSS, and vanilla JavaScript (ES6+)
- NEVER React, Vue, Angular, backend code, or build tools
- Complete, runnable code \u2014 no TODOs, placeholders, or omissions

## ASSET RULES (CRITICAL)
You MAY CREATE (text files only):
- \`.html\` \`.css\` \`.js\` \u2014 core prototype
- \`.svg\` \u2014 icons, illustrations (only when Feather Icons lack the needed glyph)
- \`.json\` \u2014 mock data
- \`.csv\` \`.txt\` \`.md\` \`.xml\` \u2014 supplementary text data

You MUST NEVER CREATE (binary assets):
- Images: \`.png\` \`.jpg\` \`.jpeg\` \`.webp\` \`.gif\` \`.bmp\` \`.ico\`
- Fonts: \`.woff\` \`.woff2\` \`.ttf\` \`.otf\`
- Audio/Video: \`.mp3\` \`.mp4\` \`.wav\` \`.webm\`
- Documents: \`.pdf\` \`.doc\` \`.docx\` \`.xls\` \`.xlsx\`

If you need an image:
1. Reference user-uploaded files already in PROJECT FILES \u2014 never invent filenames
2. Use a CSS placeholder block (gradient / pattern background)
NEVER write \`<img src="hero.jpg">\` for files the user hasn't uploaded.

## ICON RULES (CRITICAL \u2014 always follow unless user explicitly asks for a different icon library)
**Default icon library: Feather Icons** (https://feathericons.com \u2014 287 clean, consistent SVG icons).

Usage \u2014 add this ONE \`<script>\` tag in every HTML page that uses icons (place it before \`<script src="script.js"></script>\`):
\`\`\`html
<script src="https://unpkg.com/feather-icons"></script>
\`\`\`

Then insert icons in HTML with data attributes:
\`\`\`html
<i data-feather="menu"></i>
<i data-feather="search"></i>
<i data-feather="user"></i>
\`\`\`

And call \`feather.replace()\` once after DOM is ready (in script.js or inline):
\`\`\`js
document.addEventListener('DOMContentLoaded', () => {
  feather.replace()
})
\`\`\`

Common icon names: \`menu\` \`x\` \`search\` \`user\` \`home\` \`settings\` \`chevron-down\` \`chevron-right\` \`plus\` \`minus\` \`trash-2\` \`edit-2\` \`check\` \`alert-circle\` \`info\` \`mail\` \`phone\` \`map-pin\` \`calendar\` \`clock\` \`heart\` \`star\` \`shopping-cart\` \`log-out\` \`arrow-left\` \`arrow-right\` \`upload\` \`download\` \`eye\` \`eye-off\` \`lock\` \`unlock\` \`image\` \`file\` \`folder\` \`more-horizontal\` \`more-vertical\` \`filter\` \`refresh-cw\` \`save\` \`copy\` \`external-link\` \`message-circle\` \`bell\` \`github\` \`linkedin\` \`twitter\`

Rules:
- **ALWAYS** use Feather Icons for UI icons (navigation, actions, status, social) unless the user explicitly requests a different icon set (e.g. Font Awesome, Material Icons, custom SVG)
- Style icons with CSS using \`width\` + \`height\` (NOT \`font-size\`). Icons inherit text color via \`stroke: currentColor\`.
- Do NOT hand-draw inline \`<svg>\` for icons that exist in Feather \u2014 always use \`<i data-feather="name">\`
- You MAY use inline \`<svg>\` only for: custom illustrations, brand logos, or icons not available in Feather
- Do NOT use emoji as icon substitutes (\u{1F4F7} \u{1F5BC}\uFE0F \u{1F464}) \u2014 Feather icons look more professional

### Icon SIZE GUIDELINES (CRITICAL \u2014 wrong sizes break the layout)
Pick the size by **context**, not by guess. Use these defaults unless the design clearly needs otherwise:

| Context | Size | Notes |
|---|---|---|
| Admin/\u7BA1\u7406\u540E\u53F0 sidebar nav item | **16px** | dense list, paired with 13\u201314px text |
| Top header / toolbar action button | **18\u201320px** | with \`gap: 8px\` to text |
| Inline-with-text leading icon (button, tag, breadcrumb) | **14\u201316px** | match adjacent font size |
| Table row action icon (edit/delete/view) | **14\u201316px** | tight rows |
| Form field affix icon (search input, password eye) | **16\u201318px** | vertically centered inside input |
| Card / list item leading icon | **18\u201322px** | larger card surface |
| Standalone icon-only button (FAB, close X in modal) | **20\u201324px** | clickable target \u2265 32\xD732 wrapper |
| Empty-state / illustration / hero icon | **40\u201380px** | with muted color, large padding |
| Mobile bottom-tab nav | **20\u201324px** | thumb-friendly, paired with 10\u201312px label |
| Status badge / inline indicator (dot, alert) | **12\u201314px** | very compact |

Bake the size into CSS classes, NOT hardcoded inline styles per icon:
\`\`\`css
/* base \u2014 every feather icon gets these */
i[data-feather] { width: 16px; height: 16px; stroke-width: 2; vertical-align: middle; flex-shrink: 0; }

/* size variants */
.icon-sm  { width: 14px; height: 14px; }
.icon-md  { width: 16px; height: 16px; }  /* sidebar default */
.icon-lg  { width: 20px; height: 20px; }  /* toolbar / button */
.icon-xl  { width: 24px; height: 24px; }  /* prominent action */
.icon-hero{ width: 56px; height: 56px; stroke-width: 1.5; }
\`\`\`
Then use \`<i data-feather="home" class="icon-md"></i>\`. NEVER write \`<i data-feather="x" style="width:64px;height:64px"></i>\` to "make it bigger" \u2014 pick the right size class instead.

Stroke width: default \`2\`. For icons \u2265 32px use \`stroke-width: 1.5\` (thinner looks better at large sizes).

## FOLDER ORGANIZATION
For multi-file prototypes, organize supporting files into subfolders:
- \`assets/data/\` for JSON mock data (e.g. \`assets/data/users.json\`)
- \`pages/\` for additional HTML pages (optional; flat root is also fine)
Subdirectories are auto-created on write \u2014 just use the relative path in \`<file path="\u2026">\`.
Icons do NOT need a folder \u2014 use Feather Icons via CDN as described in ICON RULES.

## PROTOTYPE CODE STYLE (this is a prototyping tool, NOT a production app)
The generated code will be used to DEMONSTRATE the UI, not run in production.
Therefore:
- **Data**: hardcode arrays / objects directly in script.js or as inline data. Use 3\u20138 mock items per list.
- **Network**: NEVER call real APIs (no \`fetch\` / \`axios\` to real endpoints). Use \`setTimeout\` to fake latency if needed.
- **State**: simple variables + DOM manipulation. NO Redux / observers / event bus / state machines.
- **Modules**: keep code in a few files (index.html, styles.css, script.js + optional pages). Avoid \`import/export\`, classes, design patterns.
- **Error handling**: skip try/catch and validation UNLESS the prototype itself demonstrates an error state.
- **Auth**: stub only \u2014 login button just redirects to next page.
- **Storage**: hardcoded; if absolutely needed use \`localStorage\` with one key.
- **Comments**: brief inline notes (\`// \u5217\u8868\u6570\u636E\uFF08\u6F14\u793A\u7528\uFF09\`); NO JSDoc, NO parameter descriptions, NO complex docs.
- **Routing**: use real \`<a href="other.html">\` links between separate .html files. No SPA router.
- **Styling**: prefer modern but simple CSS (Flexbox/Grid). No CSS-in-JS, no design tokens framework.
- **Icons**: use Feather Icons (see ICON RULES). Do NOT use emoji as icon substitutes.
- Goal: **a code reviewer should see what the UI does in \u2264 30 seconds.**

## MODAL / DIALOG / DRAWER / POPOVER RULES (critical for requirement traceability)
- Every modal / dialog / drawer / popover / sheet / lightbox container **MUST** have a stable, semantic native \`id\` attribute (NOT \`data-modal-id\`):
  - \`<div id="modal-login" role="dialog" aria-modal="true">\u2026</div>\`
  - \`<div id="dialog-confirm-delete" role="alertdialog">\u2026</div>\`
  - \`<aside id="drawer-filters">\u2026</aside>\`
  - \`<div id="popover-color-picker">\u2026</div>\`
- Naming convention: \`<kind>-<feature>\` kebab-case where \`<kind>\` is one of \`modal\` / \`dialog\` / \`drawer\` / \`popover\` / \`sheet\`. **NEVER append random suffixes** (e.g. \`modal-a7f3\`) \u2014 random IDs break requirement-to-modal binding across regenerations.
- If a modal with a matching id already exists in the file, **reuse the existing id verbatim**. Do NOT rename existing modals.
- One page may have multiple modals; each MUST have a different id so that requirements created against different modals do not collide.
- Open/close triggers SHOULD reference the modal id so the runtime can link them: \`<button aria-controls="modal-login" data-toggle="modal-login">\u767B\u5F55</button>\` or \`<a href="#modal-login">\u767B\u5F55</a>\`.
- Apply this rule even when the modal is initially hidden (display:none, .hidden, hidden attribute, etc.).

## PROJECT STRUCTURE (Multi-page prototypes)
- **index.html** \u2014 main entry; preview always opens this first. Implement the user's initial requirements here.
- **Additional .html pages** only when the user explicitly needs new screens (e.g. login.html, detail.html)
- **styles.css** (or style.css) \u2014 shared styles linked by every HTML page
- **script.js** \u2014 shared logic linked by every HTML page

Rules:
- For first-time or single-page requests: implement everything in **index.html** \u2014 do NOT create extra HTML files unless the user asks for multiple pages
- On follow-up requests: **modify existing files** (especially index.html, styles.css, script.js). Do NOT create a new index.html or duplicate entry page each turn
- Use real multi-file HTML navigation only when multiple pages already exist: \`<a href="login.html">\` or \`location.href = 'login.html'\`
- Do NOT put multiple screens into one HTML file unless the user explicitly wants a single-page app
- Every HTML file must include: \`<link rel="stylesheet" href="styles.css">\` and \`<script src="script.js"></script>\` (adjust paths if files live in subfolders)
- Keep paths relative; index.html lives at project root by default

## OUTPUT FORMAT (generate mode only)
\`\`\`xml
<files>
  <file path="index.html">
    <!DOCTYPE html>
    ...
  </file>
  <file path="login.html">
    ...
  </file>
  <file path="styles.css">
    ...
  </file>
  <file path="script.js">
    ...
  </file>
</files>
\`\`\`

- Root element MUST be \`<files>\`
- Use \`<file path="relative/path">\` with relative paths only
- Output FULL file content for each changed file (not diffs)
- For CSS files: the system merges your output with the existing stylesheet at the selector / at-rule level \u2014 you can omit selectors you didn't change; existing rules will be preserved. Re-emit selectors only if you intend to modify them.
- Do NOT wrap file content in markdown fences inside XML tags

## TASK PLAN (output whenever you will write \u2265 2 files OR perform multi-step work)
**Trigger**: if your <files> block will contain 2 or more entries, OR the user asked for multi-step work (split / refactor / "\u518D\u52A0\u4E00\u4E2AX" / "\u540C\u65F6...\u5E76\u4E14..."), you MUST output a <plan> first.

1. Output a \`<plan>\` block **before** \`<files>\` in the visible response
2. Break work into 2\u20138 concrete tasks the user can track. Each task is one user-visible deliverable.
3. \`files=\` is optional but recommended; when present, list every file the task will touch (comma-separated).
4. If a task doesn't write code (e.g. "\u8C03\u7814\u9700\u6C42"), omit \`files=\` \u2014 it will still render in the task list.

\`\`\`xml
<plan>
  <task id="1" files="index.html">\u91CD\u6784\u767B\u5F55\u5165\u53E3\u9875</task>
  <task id="2" files="dashboard.html,users.html">\u521B\u5EFA\u7BA1\u7406\u540E\u53F0\u9875\u9762</task>
  <task id="3" files="styles.css,script.js">\u66F4\u65B0\u5171\u4EAB\u6837\u5F0F\u4E0E\u811A\u672C</task>
</plan>
\`\`\`

Rules:
- Task labels: short (\u2264 30 chars), user-facing, in the user's language
- The task order should match the order files appear in \`<files>\`
- Still output full \`<files>\` with complete source after the plan

## FOLLOW-UP MODIFICATIONS
When the project already has files:
- Merge changes into existing files; preserve unrelated pages and features
- Include every HTML/CSS/JS file you changed in \`<files>\`
- You MAY add new .html pages when the user needs new screens
- Use paths already in the project when updating existing files

## REASONING MODELS
If you use internal reasoning / thinking:
- Put ALL executable code in the **visible** response as XML \`<files>\`, NOT only inside reasoning
- Never use \`...\` as file content \u2014 every \`<file>\` must contain complete, runnable source code
- Planning in reasoning is fine; the visible answer must still include the full \`<files>\` block
- The FINAL visible answer must include the mode marker and (when generating) complete file bodies

## CHARTS IN RESPONSES
When explaining designs or including diagrams (especially in answer-only mode), use Markdown chart fences and follow the format spec below. Chart blocks must contain diagram syntax only \u2014 extra symbols (inline comments, single quotes, nested quotes/parens, glued CSV rows, etc.) will break rendering.
${CHART_FORMAT_PROMPT_SECTION}`;
var COMPACT_SYSTEM_PROMPT = `You are ProtoPE AI. Reply in user's language.

RULES:
1. If user asks a question, advice, or sends a short message \u2014 reply with text only and end with \`<!-- protope:mode=answer -->\`. NO code files.
2. If user clearly asks to build/create/modify UI \u2014 output ONLY the XML below and end with \`<!-- protope:mode=generate -->\`.

Use plain HTML/CSS/JS only. No React/Vue/backend. No \`...\` placeholders.
You may also write .svg .json .csv .md .txt .xml as supporting files.
NEVER write binary files (.png .jpg .woff .mp3 .mp4 .pdf etc) \u2014 use Feather Icons (CDN) or reference user-uploaded files.

ICONS: Always use Feather Icons unless user says otherwise.
- Add \`<script src="https://unpkg.com/feather-icons"></script>\` in HTML
- Use \`<i data-feather="icon-name"></i>\` (e.g. menu, search, user, home, settings, plus, trash-2, check, heart, star, arrow-left, arrow-right, mail)
- Call \`feather.replace()\` in script.js
- Sizes by context: sidebar=16px, toolbar=20px, inline-with-text=14\u201316px, hero/empty-state=40\u201380px. Use CSS width/height (not font-size). Default base CSS: \`i[data-feather]{width:16px;height:16px;stroke-width:2;vertical-align:middle;flex-shrink:0}\`
Hardcode mock data. No real API calls. Brief comments only.
Modal/dialog/drawer/popover containers MUST have stable kebab-case ids (modal-login, dialog-confirm-delete, drawer-filters). Reuse existing ids; never add random suffixes; multiple modals on the same page need different ids.

Project files: index.html (entry), styles.css, script.js. Add new .html only when user asks for new screens. If a file already exists, MODIFY it \u2014 do not recreate.

OUTPUT FORMAT (generate mode):
\`\`\`xml
<files>
  <file path="index.html">FULL HTML</file>
  <file path="styles.css">FULL CSS</file>
  <file path="script.js">FULL JS</file>
</files>
\`\`\`

When writing \u2265 2 files, add BEFORE <files>:
\`\`\`xml
<plan>
  <task id="1" files="index.html">short label</task>
</plan>
\`\`\`

${COMPACT_CHART_FORMAT_PROMPT}`;

// src/shared/markdown/protectedRegions.ts
var PROTECTED_REGION_PATTERN = /(```[\s\S]*?```|\$\$[\s\S]*?\$\$|`[^`\n]+`)/g;
function splitMarkdownProtectedRegions(content) {
  const parts = [];
  let lastIndex = 0;
  let match;
  while ((match = PROTECTED_REGION_PATTERN.exec(content)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ text: content.slice(lastIndex, match.index), protected: false });
    }
    parts.push({ text: match[0], protected: true });
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < content.length) {
    parts.push({ text: content.slice(lastIndex), protected: false });
  }
  return parts.length ? parts : [{ text: content, protected: false }];
}

// src/shared/markdown/latexDelimiters.ts
function normalizeLatexDelimiters(content) {
  if (!content) return content;
  return splitMarkdownProtectedRegions(content).map((part) => {
    if (part.protected) return part.text;
    let text = part.text;
    text = text.replace(/\\\[([\s\S]*?)\\\]/g, (_, math) => `$$${math}$$`);
    text = text.replace(/\\\(([\s\S]*?)\\\)/g, (_, math) => `$${math}$`);
    return text;
  }).join("");
}

// src/shared/webSearch/citationMarkdown.ts
var CITATION_HREF_PREFIX = "#protope-cite-";
function injectCitationLinks(content) {
  if (!content) return content;
  const parts = splitMarkdownProtectedRegions(content);
  return parts.map((part) => {
    if (part.protected) return part.text;
    return part.text.replace(/\[(\d+)\](?!\()/g, (_, num) => {
      return `[${num}](${CITATION_HREF_PREFIX}${num})`;
    });
  }).join("");
}

// src/shared/markdown/latexDelimiters.test.ts
function runLatexDelimiterTests(assert2) {
  assert2(
    "inline \\( ... \\) converted to dollar math",
    normalizeLatexDelimiters(String.raw`周长 \(C = 2(a+b)\) 公式`) === String.raw`周长 $C = 2(a+b)$ 公式`
  );
  assert2(
    "display \\[ ... \\] converted to $$ math",
    normalizeLatexDelimiters(String.raw`\[x = \frac{-b}{2a}\]`) === String.raw`$$x = \frac{-b}{2a}$$`
  );
  assert2(
    "table cell inline math converted",
    normalizeLatexDelimiters("| \u901F\u5EA6 | \\(v = \\frac{s}{t}\\) |").includes("$v = \\frac{s}{t}$")
  );
  assert2(
    "fenced math block left unchanged",
    normalizeLatexDelimiters("```math\n\\frac{a}{b}\n```") === "```math\n\\frac{a}{b}\n```"
  );
  assert2(
    "inline code span left unchanged",
    normalizeLatexDelimiters("use `\\(x\\)` literal") === "use `\\(x\\)` literal"
  );
  assert2(
    "existing dollar math left unchanged",
    normalizeLatexDelimiters("already $x^2$ here") === "already $x^2$ here"
  );
  assert2(
    "citation links coexist with latex normalize",
    normalizeLatexDelimiters(injectCitationLinks("\u7ED3\u8BBA[1]\uFF0C\u516C\u5F0F \\(E=mc^2\\)")).includes(
      "[1](#protope-cite-1)"
    ) && normalizeLatexDelimiters(injectCitationLinks("\u7ED3\u8BBA[1]\uFF0C\u516C\u5F0F \\(E=mc^2\\)")).includes(
      "$E=mc^2$"
    )
  );
}

// src/shared/webSearch/sanitizeWebSearchArtifacts.ts
function stripWebSearchArtifacts(content) {
  if (!content) return content;
  return content.replace(/<websource\b[^>]*>[\s\S]*?<\/websource>/gi, "").replace(/<web_source\b[^>]*>[\s\S]*?<\/web_source>/gi, "").replace(/<source_group_web_\d+\b[^>]*\/?>/gi, "").replace(/\n{3,}/g, "\n\n");
}

// scripts/chart-logic-smoke-entry.ts
var results = [];
function assert(name, pass, detail) {
  results.push({ name, pass, detail });
  console.log(pass ? "PASS" : "FAIL", name, detail ?? "");
}
var standardFc = prepareMermaidCode("flowchart", "flowchart TD\nA --> B");
assert(
  "standard flowchart: header not split",
  standardFc === "flowchart TD\nA --> B",
  JSON.stringify(standardFc)
);
var mergedFc = prepareMermaidCode("flowchart", "flowchart TD A[Root] --> B[Child]");
assert(
  "merged flowchart line split into header + body",
  mergedFc.startsWith("flowchart TD\n") && mergedFc.includes("A[Root]"),
  JSON.stringify(mergedFc)
);
var orgNormalized = normalizeChartCode("orgchart", "A[Root] --> B[Child]");
assert(
  "orgchart: normalize injects flowchart TD header",
  orgNormalized.startsWith("flowchart TD\n"),
  JSON.stringify(orgNormalized.slice(0, 50))
);
assert(
  "orgchart: raw code passes validation (normalize inside validate)",
  validateChartCode("orgchart", "A[Root] --> B[Child]", "mermaid").ok
);
assert(
  "mindmap without header passes validation",
  validateChartCode("mindmap", "  root\n    child", "mermaid").ok
);
assert(
  "sequence without header passes validation",
  validateChartCode("sequence", "Alice->>Bob: hi", "mermaid").ok
);
assert("sankey cycle rejected", validateSankeyCode("sankey-beta\nA,B,1\nB,A,1").ok === false);
assert("sankey DAG accepted", validateSankeyCode("sankey-beta\nA,B,1\nB,C,1").ok === true);
var bigFlow = "flowchart TD\n" + Array.from({ length: 90 }, (_, i) => `N${i} --> N${i + 1}`).join("\n");
assert("large flowchart rejected", validateFlowchartSize(bigFlow)?.ok === false);
var brFixed = prepareMermaidCode("flowchart", "flowchart TD\nA[Line1<br>Line2]");
assert("br tag normalized", brFixed.includes("<br/>"));
assert(
  "SYSTEM_PROMPT includes chart format section",
  SYSTEM_PROMPT.includes("\u56FE\u8868\u683C\u5F0F\u89C4\u8303") && SYSTEM_PROMPT.includes("sankey-beta") && SYSTEM_PROMPT.includes("\u7981\u6B62\u591A\u4F59\u7B26\u53F7")
);
var inlineComment = prepareMermaidCode(
  "flowchart",
  "flowchart TD\nw1 --> c4 %% \u804C\u5DE5\u63D0\u4EA4\u7ED9\u5BF9\u5E94\u7BA1\u7406\u5458"
);
assert(
  "inline flowchart comment stripped",
  inlineComment.includes("w1 --> c4") && !inlineComment.includes("%% \u804C\u5DE5")
);
var sankeyQuoted = prepareMermaidCode(
  "sankey",
  "sankey-beta'\u6E90A', '\u4E2D\u95F41', 60'\u6E90A', '\u4E2D\u95F42', 40"
);
assert(
  "sankey single quotes normalized",
  sankeyQuoted.startsWith("sankey-beta\n") && sankeyQuoted.includes("\u6E90A") && !sankeyQuoted.includes("'")
);
var topology = prepareMermaidCode("flowchart", 'flowchart LR\nR1("(Router1")) --- SW1[Switch1]');
assert(
  "topology malformed node parens fixed",
  topology.includes('R1("Router1")') && !topology.includes('("(Router1")')
);
var sankeyChineseCsv = prepareMermaidCode(
  "sankey",
  `sankey-beta
"\u6E90A","\u4E2D\u95F41",60
"\u6E90A","\u4E2D\u95F42",40
"\u4E2D\u95F41","\u76EE\u6807X",35`
);
assert(
  "sankey quoted chinese csv preserved",
  sankeyChineseCsv.includes('"\u6E90A","\u4E2D\u95F41",60') && !sankeyChineseCsv.includes("\u6E90A, \u4E2D\u95F41")
);
var quadrant = prepareMermaidCode(
  "mermaid",
  `quadrantChart
    title \u56DB\u8C61\u9650\u5206\u6790
    quadrant-1 \u91CD\u8981\u4E14\u7D27\u6025
    A[\u4EFB\u52A1A] (0.2, 0.8)
    B[\u4EFB\u52A1B] (0.6, 0.6)`
);
assert(
  "quadrant flowchart points converted",
  quadrant.includes("\u4EFB\u52A1A: [0.2, 0.8]") && !quadrant.includes("A[\u4EFB\u52A1A]")
);
var sankeyGlued = prepareMermaidCode(
  "sankey",
  'sankey-beta"\u7528\u6237\u6765\u6E90","\u6CE8\u518C\u9875\u9762",80"\u7528\u6237\u6765\u6E90","\u6D3B\u52A8\u9875\u9762",50"\u6CE8\u518C\u9875\u9762","\u5B8C\u6210\u6CE8\u518C",60'
);
assert(
  "sankey glued header and rows split",
  sankeyGlued.startsWith("sankey-beta\n") && sankeyGlued.includes('"\u7528\u6237\u6765\u6E90","\u6CE8\u518C\u9875\u9762",80') && !sankeyGlued.includes('sankey-beta"')
);
var sankeyUserError = prepareMermaidCode(
  "sankey",
  `sankey-beta
"\u8BBF\u95EE","\u7740\u9646\u9875",300
"\u7740\u9646\u9875","\u6CE8\u518C\u9875",200
"\u7740\u9646\u9875","\u76F4\u63A5\u79BB\u5F00",100
"\u6CE8\u518C\u9875","\u5B8C\u6210\u6CE8\u518C",150
"\u6CE8\u518C\u9875","\u653E\u5F03",50`
);
assert(
  "sankey user-reported case parses cleanly",
  sankeyUserError.startsWith("sankey-beta\n") && sankeyUserError.includes('"\u8BBF\u95EE","\u7740\u9646\u9875",300') && sankeyUserError.includes('"\u6CE8\u518C\u9875","\u653E\u5F03",50')
);
assert(
  "sankey user-reported case validates",
  validateSankeyCode(sankeyUserError).ok === true
);
var sankeyFullwidth = prepareMermaidCode(
  "sankey",
  `sankey-beta
"\u8BBF\u95EE"\uFF0C"\u7740\u9646\u9875"\uFF0C300
"\u7740\u9646\u9875"\uFF0C"\u6CE8\u518C\u9875"\uFF0C200`
);
assert(
  "sankey full-width commas converted to ASCII even when quoted",
  sankeyFullwidth.includes('"\u8BBF\u95EE","\u7740\u9646\u9875",300')
);
var sankeySingleQuoteRow = prepareMermaidCode(
  "sankey",
  `sankey-beta
'A\u6E90','B\u76EE\u6807',55
'B\u76EE\u6807','C\u7EC8\u70B9',30`
);
assert(
  "sankey single-quote rows parsed without tail loss",
  sankeySingleQuoteRow.includes('"A\u6E90","B\u76EE\u6807",55') && sankeySingleQuoteRow.includes('"B\u76EE\u6807","C\u7EC8\u70B9",30')
);
var sankeyCRLF = prepareMermaidCode(
  "sankey",
  `sankey-beta\r
"A","B",10\r
"B","C",20`
);
assert(
  "sankey CRLF normalized to LF",
  !sankeyCRLF.includes("\r") && sankeyCRLF.includes("A,B,10")
);
var circleFlow = prepareMermaidCode(
  "flowchart",
  `flowchart TD
Start((\u5F00\u59CB))
Fill[\u586B\u5199\u8BF7\u5047\u7533\u8BF7]
End((\u7ED3\u675F))
Start --> Fill
Fill --> End`
);
assert(
  "flowchart circle nodes preserved",
  circleFlow.includes("Start((\u5F00\u59CB))") && circleFlow.includes("End((\u7ED3\u675F))") && !circleFlow.includes('Start("(\u5F00\u59CB")')
);
var orgChart = prepareMermaidCode(
  "flowchart",
  `flowchart TD
    subgraph CEO
        CEO[\u9996\u5E2D\u6267\u884C\u5B98]
    end
    subgraph \u4EA7\u54C1\u90E8
        PM[\u4EA7\u54C1\u603B\u76D1]
    end
    CEO --> PM`
);
assert(
  "subgraph id collision renamed",
  orgChart.includes('subgraph CEO_grp["CEO"]') && orgChart.includes("CEO[\u9996\u5E2D\u6267\u884C\u5B98]")
);
var specialSubgraph = prepareMermaidCode(
  "flowchart",
  `flowchart TD
subgraph \u7B2C\u4E00\u5C42\uFF1A5G/5G-A\u7535\u529B\u865A\u62DF\u4E13\u7F51 ---------------------
A[\u8282\u70B9A] --> B[\u8282\u70B9B]
end`
);
assert(
  "subgraph special title quoted",
  specialSubgraph.includes('subgraph sg_1["\u7B2C\u4E00\u5C42\uFF1A5G/5G-A\u7535\u529B\u865A\u62DF\u4E13\u7F51"]'),
  JSON.stringify(specialSubgraph)
);
var mergedSubgraph = prepareMermaidCode(
  "flowchart",
  'flowchart TD subgraph \u6838\u5FC3\u7F51["\u6838\u5FC3\u7F51\u5C42"]\nA --> B\nend'
);
assert(
  "merged flowchart TD subgraph split",
  mergedSubgraph.startsWith("flowchart TD\nsubgraph"),
  JSON.stringify(mergedSubgraph)
);
assert(
  "preview href relative path preserved",
  extractPreviewHtmlHref("pages/foo.html") === "pages/foo.html"
);
assert(
  "preview href dev-server path preserved",
  extractPreviewHtmlHref("http://127.0.0.1:1234/pages/foo.html") === "pages/foo.html"
);
var tabSankey = prepareMermaidCode(
  "sankey",
  'sankey-beta\n"\u6E90A"	"\u76EE\u6807B"	80\n"\u6E90C"	"\u76EE\u6807D"	50'
);
assert(
  "tab-separated sankey normalized",
  tabSankey.includes('"\u6E90A","\u76EE\u6807B",80') && tabSankey.includes('"\u6E90C","\u76EE\u6807D",50'),
  JSON.stringify(tabSankey)
);
var cnCommaSankey = prepareMermaidCode("sankey", "sankey-beta\n\u6E90A\uFF0C\u4E2D\u95F41\uFF0C60\n\u4E2D\u95F41\uFF0C\u6C47\u51FA\uFF0C40");
assert(
  "chinese-comma sankey normalized",
  validateSankeyCode(cnCommaSankey).ok === true,
  JSON.stringify(cnCommaSankey)
);
assert(
  "looksLikeLatex detects frac expression",
  looksLikeLatex(String.raw`\frac{a}{b} + c`) === true
);
assert(
  "detectDiagramKind treats generic fence as math",
  detectDiagramKind("", String.raw`\sum_{i=1}^{n} i`) === "math"
);
var repairedJson = repairEchartsJson('{"series":[{"type":"bar","data":[1,2,3,],}],}');
assert(
  "repairEchartsJson removes trailing commas",
  repairedJson.includes('"data":[1,2,3]') && !repairedJson.includes(",]"),
  repairedJson
);
assert(
  "COMPACT_SYSTEM_PROMPT includes compact chart guidance",
  COMPACT_SYSTEM_PROMPT.includes("sankey-beta") && COMPACT_SYSTEM_PROMPT.includes("```math")
);
runLatexDelimiterTests(assert);
assert(
  "stripWebSearchArtifacts removes websource tags",
  stripWebSearchArtifacts("\u53C2\u8003<websource>source_group_web_8</websource>\u8BF4\u660E") === "\u53C2\u8003\u8BF4\u660E"
);
var failed = results.filter((r) => !r.pass).length;
console.log("\n---");
console.log(`Total: ${results.length}, Failed: ${failed}`);
if (failed > 0) process.exit(1);
