// src/shared/ai/fileContentValidation.ts
var STUB_TEXT_RE = /^(\.{1,6}|…+|省略|占位|placeholder|todo|待补充|略)$/i;
function isStubGeneratedContent(path, content) {
  const trimmed2 = content.trim();
  if (!trimmed2) return true;
  if (STUB_TEXT_RE.test(trimmed2)) return true;
  const ext = path.split(".").pop()?.toLowerCase();
  if (ext === "html") {
    if (trimmed2.length < 40) return true;
    return !/<[a-z!/]/i.test(trimmed2);
  }
  if (ext === "css") {
    if (trimmed2.length < 15) return true;
    return !/[{@]/.test(trimmed2);
  }
  if (ext === "js") {
    if (trimmed2.length < 15) return true;
    return !/[a-z_$]/i.test(trimmed2);
  }
  if (ext === "svg") {
    if (trimmed2.length < 20) return true;
    return !/<svg/i.test(trimmed2);
  }
  if (ext === "json") {
    if (trimmed2.length < 2) return true;
    try {
      JSON.parse(trimmed2);
      return false;
    } catch {
      return true;
    }
  }
  if (ext === "csv" || ext === "txt" || ext === "md" || ext === "xml") {
    return trimmed2.length < 3;
  }
  return trimmed2.length < 10;
}
function filterValidGeneratedFiles(files) {
  return files.filter((file) => !isStubGeneratedContent(file.path, file.content));
}

// src/shared/ai/xmlParser.ts
var FILE_TAG_REGEX = /<file\s+path=["']([^"']+)["'][^>]*>([\s\S]*?)<\/file>/gi;
var INCOMPLETE_FILE_REGEX = /<file\s+path=["']([^"']+)["'][^>]*>([\s\S]*)$/i;
function extractXmlBlock(text) {
  const fenced = text.match(/```(?:xml)?\s*\n([\s\S]*?)```/i);
  if (fenced) {
    const inner = fenced[1].trim();
    if (/<file\s+path=/i.test(inner)) return inner;
    if (/<files[\s>]/i.test(inner)) return inner;
  }
  const complete = text.match(/<files[\s\S]*?<\/files>/i);
  if (complete) return complete[0];
  const partial = text.match(/<files[\s>][\s\S]*/i);
  if (partial) return partial[0];
  if (/<file\s+path=/i.test(text)) return text;
  return null;
}
function parseXmlFiles(text) {
  const errors = [];
  const xml = extractXmlBlock(text);
  if (!xml && !/<file\s+path=/i.test(text)) {
    return { files: [], message: extractMessageOutsideXml(text), errors: [], recovered: false };
  }
  const files = [];
  let match;
  const regex = new RegExp(FILE_TAG_REGEX.source, FILE_TAG_REGEX.flags);
  const source = xml ?? text;
  while ((match = regex.exec(source)) !== null) {
    const filePath = match[1].trim();
    const content = normalizeFileContent(match[2]);
    if (!validateExtension(filePath)) {
      errors.push(`Skipped "${filePath}": invalid extension`);
      continue;
    }
    files.push({ path: filePath, content });
  }
  const recovered = tryRecoverIncompleteFiles(xml ?? text, files, errors);
  return {
    files,
    message: extractMessageOutsideXml(text),
    errors,
    recovered
  };
}
function parseAllStreamingXmlFiles(buffer) {
  const xml = extractXmlBlock(buffer);
  const source = xml ?? (/<file\s+path=/i.test(buffer) ? buffer : null);
  if (!source) return [];
  const byPath = /* @__PURE__ */ new Map();
  const regex = new RegExp(FILE_TAG_REGEX.source, FILE_TAG_REGEX.flags);
  let match;
  while ((match = regex.exec(source)) !== null) {
    const filePath = match[1].trim();
    if (!validateExtension(filePath)) continue;
    byPath.set(filePath, { path: filePath, content: normalizeFileContent(match[2]) });
  }
  const incomplete = INCOMPLETE_FILE_REGEX.exec(source);
  if (incomplete) {
    const filePath = incomplete[1].trim();
    if (validateExtension(filePath)) {
      let content = normalizeFileContent(incomplete[2]);
      content = content.replace(/<\/file>[\s\S]*$/i, "").trimEnd();
      byPath.set(filePath, { path: filePath, content });
    }
  }
  return Array.from(byPath.values());
}
function tryRecoverIncompleteFiles(xml, files, errors) {
  if (xml.includes("</files>")) return false;
  const incomplete = INCOMPLETE_FILE_REGEX.exec(xml);
  if (!incomplete) return false;
  const filePath = incomplete[1].trim();
  if (files.some((f) => f.path === filePath)) return false;
  if (!validateExtension(filePath)) return false;
  let content = normalizeFileContent(incomplete[2]);
  content = content.replace(/<\/file>[\s\S]*$/i, "").trimEnd();
  if (content.length < 1) return false;
  files.push({ path: filePath, content });
  errors.push(`Recovered partial file "${filePath}" from incomplete XML`);
  return true;
}
function normalizeFileContent(raw) {
  let content = raw.trim();
  const cdata = /^<!\[CDATA\[([\s\S]*?)\]\]>$/s.exec(content);
  if (cdata) content = cdata[1];
  return decodeBasicEntities(content).trimEnd();
}
function decodeBasicEntities(text) {
  return text.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&apos;/g, "'");
}
function validateExtension(filePath) {
  return /\.(html|css|js|svg|json|csv|md|txt|xml)$/i.test(filePath);
}
function extractMessageOutsideXml(text) {
  return text.replace(/```(?:xml)?\s*[\s\S]*?```/gi, "").replace(/<files[\s\S]*?<\/files>/gi, "").replace(/<files[\s>][\s\S]*/gi, "").replace(/<plan[\s\S]*?<\/plan>/gi, "").replace(/<plan[\s>][\s\S]*?(?=<files[\s>]|$)/gi, "").replace(/<task\s+[^>]*>[\s\S]*?<\/task>/gi, "").replace(/<file\s+path=["'][^"']+["'][^>]*>[\s\S]*?<\/file>/gi, "").replace(/<!--\s*protope:mode=(?:answer|generate)\s*-->/gi, "").replace(/\n{3,}/g, "\n\n").trim();
}

// src/shared/ai/codeParser.ts
var DEFAULT_NAMES = {
  html: "index.html",
  css: "styles.css",
  javascript: "script.js",
  js: "script.js"
};
function parseGeneratedFiles(text) {
  const xmlResult = parseXmlFiles(text);
  if (xmlResult.files.length > 0) return filterValidGeneratedFiles(xmlResult.files);
  const fromJson = tryParseJsonBlock(text);
  if (fromJson.length > 0) return filterValidGeneratedFiles(fromJson);
  return filterValidGeneratedFiles(parseFencedBlocks(text));
}
function tryParseJsonBlock(text) {
  const jsonBlock = text.match(/```json\s*([\s\S]*?)```/);
  if (jsonBlock) {
    try {
      const data = JSON.parse(jsonBlock[1].trim());
      if (Array.isArray(data.files) && data.files.length > 0) {
        return data.files.filter(validateFile);
      }
    } catch {
    }
  }
  try {
    const raw = text.match(/\{[\s\S]*"files"\s*:\s*\[[\s\S]*\][\s\S]*\}/);
    if (raw) {
      const data = JSON.parse(raw[0]);
      if (Array.isArray(data.files)) return data.files.filter(validateFile);
    }
  } catch {
  }
  return [];
}
function parseFencedBlocks(text) {
  const byPath = /* @__PURE__ */ new Map();
  const regex = /```([^\n`]*)\n([\s\S]*?)```/g;
  let match;
  while ((match = regex.exec(text)) !== null) {
    const info = match[1].trim();
    const body = match[2];
    if (!body.trim()) continue;
    const parsed = parseFenceInfo(info);
    if (!parsed) continue;
    if (parsed.lang === "json" || parsed.lang === "xml") continue;
    const filename = parsed.filename ?? inferFilenameFromFenceBody(body) ?? inferFilenameFromContext(text, match.index) ?? DEFAULT_NAMES[parsed.lang];
    if (!filename) continue;
    const ext = filename.split(".").pop()?.toLowerCase();
    if (!ext || !["html", "css", "js"].includes(ext)) continue;
    byPath.set(filename, { path: filename, content: body.trimEnd() });
  }
  return Array.from(byPath.values());
}
function parseFenceInfo(info) {
  if (!info) return null;
  const filenameAttr = info.match(/filename=["']([^"']+)["']/i);
  if (filenameAttr) {
    const lang2 = info.split(/\s+/)[0]?.toLowerCase() ?? "";
    return { lang: lang2 || guessLangFromFilename(filenameAttr[1]), filename: filenameAttr[1] };
  }
  const parts = info.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return null;
  const lang = parts[0].toLowerCase();
  const maybeFile = parts[1];
  if (maybeFile && /\.(html|css|js)$/i.test(maybeFile)) {
    return { lang: lang || guessLangFromFilename(maybeFile), filename: maybeFile };
  }
  if (["html", "css", "js", "javascript", "json", "xml"].includes(lang)) {
    return { lang: lang === "javascript" ? "javascript" : lang };
  }
  return null;
}
function guessLangFromFilename(filename) {
  const ext = filename.split(".").pop()?.toLowerCase();
  if (ext === "css") return "css";
  if (ext === "js") return "javascript";
  return "html";
}
function inferFilenameFromFenceBody(body) {
  const firstLines = body.split("\n").slice(0, 3).join("\n");
  const patterns = [
    /<!--\s*file:\s*([^\s>]+)\s*-->/i,
    /\/\/\s*file:\s*([^\s]+)/i,
    /\/\*\s*file:\s*([^\s*]+)\s*\*\//i
  ];
  for (const pattern of patterns) {
    const hit = pattern.exec(firstLines);
    if (hit && /\.(html|css|js)$/i.test(hit[1])) return hit[1];
  }
  return void 0;
}
function inferFilenameFromContext(text, fenceIndex) {
  const before = text.slice(Math.max(0, fenceIndex - 240), fenceIndex);
  const patterns = [
    /(?:^|\n)\s*#{1,3}\s*`?([^\s`]+\.(?:html|css|js))`?\s*$/i,
    /(?:^|\n)\s*\*\*([^\s*]+\.(?:html|css|js))\*\*\s*$/i,
    /(?:^|\n)\s*`([^\s`]+\.(?:html|css|js))`\s*$/i,
    /(?:file|文件名|文件)[:：]\s*([^\s]+\.(?:html|css|js))/i
  ];
  for (const pattern of patterns) {
    const hits = [...before.matchAll(new RegExp(pattern.source, pattern.flags + "g"))];
    const last = hits.at(-1);
    if (last?.[1]) return last[1];
  }
  return void 0;
}
function validateFile(f) {
  return typeof f.path === "string" && typeof f.content === "string" && /\.(html|css|js)$/i.test(f.path);
}
function parseStreamingFiles(buffer) {
  if (!/<files[\s>]/i.test(buffer) && !/<file\s+path=/i.test(buffer)) {
    return [];
  }
  const streaming = parseAllStreamingXmlFiles(buffer);
  if (streaming.length > 0) return filterValidGeneratedFiles(streaming);
  return filterValidGeneratedFiles(parseGeneratedFiles(buffer));
}

// src/shared/ai/historySummary.ts
var TOPIC_KEYWORDS = [
  "\u767B\u5F55",
  "\u6CE8\u518C",
  "\u9996\u9875",
  "\u4E3B\u9875",
  "\u8BE6\u60C5",
  "\u5217\u8868",
  "\u8BBE\u7F6E",
  "\u7528\u6237",
  "\u8D26\u6237",
  "\u641C\u7D22",
  "\u5BFC\u822A",
  "\u83DC\u5355",
  "\u5F39\u7A97",
  "\u8868\u5355",
  "\u6309\u94AE",
  "\u5361\u7247",
  "\u56FE\u8868",
  "\u4E3B\u9898",
  "\u76AE\u80A4",
  "\u54CD\u5E94\u5F0F",
  "\u79FB\u52A8\u7AEF",
  "pc \u7AEF",
  "\u591C\u95F4",
  "\u6DF1\u8272",
  "\u6D45\u8272",
  "\u52A8\u753B",
  "\u8FC7\u6E21",
  "\u8DEF\u7531",
  "\u6743\u9650",
  "\u7BA1\u7406\u540E\u53F0",
  "\u4EEA\u8868\u76D8",
  "\u8BA2\u5355",
  "\u5546\u54C1",
  "\u8D2D\u7269\u8F66",
  "\u652F\u4ED8",
  "\u804A\u5929",
  "\u901A\u77E5"
];
var ACTION_KEYWORDS = [
  "\u521B\u5EFA",
  "\u65B0\u5EFA",
  "\u751F\u6210",
  "\u505A",
  "\u642D\u5EFA",
  "\u7F16\u5199",
  "\u5B9E\u73B0",
  "\u4FEE\u6539",
  "\u8C03\u6574",
  "\u4F18\u5316",
  "\u6539",
  "\u66FF\u6362",
  "\u91CD\u6784",
  "\u5220\u9664",
  "\u53BB\u6389",
  "\u79FB\u9664",
  "\u6DFB\u52A0",
  "\u52A0",
  "\u8FFD\u52A0"
];
function extractTopic(message) {
  const trimmed2 = message.trim().replace(/\s+/g, " ");
  if (!trimmed2) return null;
  for (const keyword of TOPIC_KEYWORDS) {
    if (trimmed2.includes(keyword)) {
      const idx = trimmed2.indexOf(keyword);
      const start = Math.max(0, idx - 8);
      const end = Math.min(trimmed2.length, idx + keyword.length + 12);
      return trimmed2.slice(start, end).trim();
    }
  }
  return trimmed2.slice(0, 40);
}
function extractAction(message) {
  for (const action of ACTION_KEYWORDS) {
    if (message.includes(action)) return action;
  }
  return "\u8BA8\u8BBA";
}
function extractWrittenFiles(assistantContent) {
  const files = parseStreamingFiles(assistantContent);
  return Array.from(new Set(files.map((file) => file.path))).slice(0, 6);
}
function buildTurnSummaries(history2) {
  const summaries = [];
  let index = 1;
  for (let i = 0; i < history2.length; i++) {
    const current = history2[i];
    if (current.role !== "user") continue;
    const nextAssistant = history2[i + 1];
    const topic = extractTopic(current.content) ?? "\uFF08\u65E0\u660E\u786E\u8BDD\u9898\uFF09";
    const action = extractAction(current.content);
    const writtenFiles = nextAssistant && nextAssistant.role === "assistant" ? extractWrittenFiles(nextAssistant.content) : [];
    summaries.push({
      index: index++,
      action,
      topic,
      writtenFiles
    });
  }
  return summaries;
}
function buildStructuredHistorySummary(history2) {
  if (history2.length === 0) return "";
  const summaries = buildTurnSummaries(history2);
  if (summaries.length === 0) return "";
  const fileFrequency = /* @__PURE__ */ new Map();
  for (const turn of summaries) {
    for (const file of turn.writtenFiles) {
      fileFrequency.set(file, (fileFrequency.get(file) ?? 0) + 1);
    }
  }
  const lines = [
    `## \u4F1A\u8BDD\u8FDB\u5C55 (\u5171 ${summaries.length} \u8F6E)`,
    "",
    "### \u7528\u6237\u63D0\u51FA\u8FC7\u7684\u8BC9\u6C42"
  ];
  const compactedTurns = summaries.slice(0, 12).map(
    (turn) => `${turn.index}. [${turn.action}] ${turn.topic}${turn.writtenFiles.length > 0 ? ` \u2192 \u6539\u52A8 ${turn.writtenFiles.join(", ")}` : ""}`
  );
  lines.push(...compactedTurns);
  if (summaries.length > 12) {
    lines.push(`\u2026\uFF08\u66F4\u65E9 ${summaries.length - 12} \u8F6E\u5DF2\u7701\u7565\uFF09`);
  }
  if (fileFrequency.size > 0) {
    const fileList = Array.from(fileFrequency.entries()).sort((a, b) => b[1] - a[1]).map(([file, count]) => count > 1 ? `${file} (\xD7${count})` : file);
    lines.push("", "### \u6D89\u53CA\u8FC7\u7684\u9879\u76EE\u6587\u4EF6", fileList.map((entry) => `- ${entry}`).join("\n"));
  }
  lines.push(
    "",
    "> \u8BF7\u57FA\u4E8E\u4EE5\u4E0A\u8FDB\u5C55\u7EE7\u7EED\u5DE5\u4F5C\uFF1B\u5F53\u524D\u8F6E\u6B21\u7684\u7528\u6237\u6D88\u606F\u89C1\u540E\u7EED user message\u3002",
    "> \u4FEE\u6539\u5DF2\u5B58\u5728\u6587\u4EF6\u65F6\uFF0C\u6CE8\u610F\u4FDD\u7559\u4E4B\u524D\u8F6E\u6B21\u7D2F\u79EF\u7684\u529F\u80FD\u3002"
  );
  return lines.join("\n");
}

// src/shared/ai/projectFiles.ts
function normalizePath(filePath) {
  return filePath.replace(/\\/g, "/").replace(/^\/+/, "");
}
function depth(filePath) {
  return normalizePath(filePath).split("/").filter(Boolean).length;
}
function pickShallowest(paths, preferredNames = []) {
  if (paths.length === 0) return void 0;
  for (const name of preferredNames) {
    const hit = paths.find((path) => path.split("/").pop()?.toLowerCase() === name.toLowerCase());
    if (hit) return normalizePath(hit);
  }
  return [...paths].sort((a, b) => depth(a) - depth(b) || a.localeCompare(b))[0];
}
function resolveCanonicalProjectFiles(projectFiles2) {
  const paths = projectFiles2.map((file) => normalizePath(file.path)).filter((path) => /\.(html|css|js)$/i.test(path));
  if (paths.length === 0) return null;
  return {
    html: pickShallowest(
      paths.filter((path) => /\.html$/i.test(path)),
      ["index.html"]
    ),
    css: pickShallowest(
      paths.filter((path) => /\.css$/i.test(path)),
      ["styles.css", "style.css"]
    ),
    js: pickShallowest(
      paths.filter((path) => /\.js$/i.test(path)),
      ["script.js"]
    ),
    paths
  };
}
function buildCanonicalFilesInstruction(canonical) {
  const htmlPages = canonical.paths.filter((path) => /\.html$/i.test(path));
  const lines = [
    "## Project Layout (Multi-page)",
    `- Entry HTML (preview home): ${canonical.html ?? "index.html"}`,
    htmlPages.length > 0 ? `- HTML pages in project: ${htmlPages.join(", ")}` : "- No HTML pages yet",
    canonical.css ? `- Shared CSS: ${canonical.css}` : "- Shared CSS: styles.css",
    canonical.js ? `- Shared JS: ${canonical.js}` : "- Shared JS: script.js",
    "",
    "When generating code:",
    "- Keep index.html as the main entry",
    "- Add or update separate .html files for additional screens",
    "- Link the same styles.css and script.js from every HTML page",
    '- Navigate between pages with relative links (href="other.html")',
    "- Output FULL merged content for each file you change in XML <files>"
  ];
  return lines.join("\n");
}

// src/shared/ai/htmlOutline.ts
var SECTION_REGEX = /<(h1|h2|section|nav|header|footer|aside|main)[^>]*>/gi;
var TITLE_REGEX = /<title[^>]*>([\s\S]*?)<\/title>/i;
var HEADING_REGEX = /<h[12][^>]*>([\s\S]*?)<\/h[12]>/gi;
var ARIA_LABEL_REGEX = /<section[^>]*aria-label=["']([^"']+)["']/gi;
var DATA_PAGE_REGEX = /<[^>]*data-(?:page|view)=["']([^"']+)["']/gi;
var MODAL_TAG_REGEX = /<(?:div|aside|section|dialog|form)\b[^>]*?(?:role=["'](?:dialog|alertdialog)["']|aria-modal=["']true["']|data-modal\b|class=["'][^"']*\b(?:modal|dialog|drawer|popover|sheet|lightbox|overlay)\b[^"']*["'])[^>]*>/gi;
var ID_ATTR_REGEX = /\bid=["']([A-Za-z_][\w-]*)["']/i;
function stripTags(text) {
  return text.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}
function uniqueSorted(items) {
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const item of items) {
    const key = item.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
    if (out.length >= 8) break;
  }
  return out;
}
function buildHtmlOutline(path, content) {
  const titleMatch = TITLE_REGEX.exec(content);
  const title = titleMatch ? stripTags(titleMatch[1]).slice(0, 60) : void 0;
  const sections = [];
  for (const m of content.matchAll(HEADING_REGEX)) {
    const text = stripTags(m[1]);
    if (text && text.length <= 60) sections.push(text);
  }
  for (const m of content.matchAll(ARIA_LABEL_REGEX)) {
    if (m[1]) sections.push(`[section] ${m[1]}`);
  }
  for (const m of content.matchAll(DATA_PAGE_REGEX)) {
    if (m[1]) sections.push(`[view] ${m[1]}`);
  }
  const features = [];
  if (/<script\b/i.test(content)) features.push("inline-script");
  if (/<style\b/i.test(content)) features.push("inline-style");
  if (/<form\b/i.test(content)) features.push("form");
  if (/<table\b/i.test(content)) features.push("table");
  if (/<dialog\b|class=["'][^"']*modal/i.test(content)) features.push("modal");
  if (/<canvas\b/i.test(content)) features.push("canvas");
  if (/<svg\b/i.test(content)) features.push("svg");
  const modalIdsSeen = /* @__PURE__ */ new Set();
  const modalIds = [];
  for (const m of content.matchAll(MODAL_TAG_REGEX)) {
    const idMatch = ID_ATTR_REGEX.exec(m[0]);
    if (!idMatch) continue;
    const id = idMatch[1];
    if (modalIdsSeen.has(id)) continue;
    modalIdsSeen.add(id);
    modalIds.push(id);
    if (modalIds.length >= 20) break;
  }
  const structuralCount = (content.match(SECTION_REGEX) ?? []).length;
  if (structuralCount >= 6) features.push(`structural:${structuralCount}`);
  return {
    path,
    title,
    sections: uniqueSorted(sections),
    size: content.length,
    features,
    modalIds
  };
}
function formatHtmlOutline(outline) {
  const lines = [`### ${outline.path} (${outline.size} chars)`];
  if (outline.title) lines.push(`- title: ${outline.title}`);
  if (outline.sections.length > 0) {
    lines.push(`- sections: ${outline.sections.join(" / ")}`);
  }
  if (outline.features.length > 0) {
    lines.push(`- features: ${outline.features.join(", ")}`);
  }
  if (outline.modalIds.length > 0) {
    lines.push(`- modals: ${outline.modalIds.map((id) => `#${id}`).join(", ")} (REUSE these ids, do not rename)`);
  }
  return lines.join("\n");
}
function isLikelyCurrentPagePath(filePath, currentPreviewPath) {
  if (!currentPreviewPath) return false;
  const norm = (p) => p.replace(/\\/g, "/").toLowerCase().replace(/^\/+/, "");
  const candidate = norm(filePath);
  const current = norm(currentPreviewPath);
  return current.endsWith(candidate) || candidate.endsWith(current.split("/").pop() ?? "");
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

// src/shared/ai/prompts.ts
var FILE_CONTENT_HARD_LIMIT = 24e3;
var TOTAL_CONTENT_BUDGET = 6e4;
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
function buildMemoryPrompt(summary2) {
  return `## Conversation Memory
The following is a summary of earlier conversation context:
${summary2}

Continue from this context. Maintain consistency with previously generated designs.`;
}
function buildFileContextPrompt(attachedFiles, projectFiles2, currentPreviewPath, budget) {
  const sections = [];
  const totalBudget = budget ?? TOTAL_CONTENT_BUDGET;
  const hasElementAttachment = attachedFiles.some((file) => file.kind === "element");
  if (hasElementAttachment) {
    sections.push(
      "## Selected Preview Element",
      "The user selected a UI element in the preview. If they want it changed, merge into existing project files and output XML <files>.",
      "If they only ask about the element without requesting changes, answer in text only (mode=answer)."
    );
  }
  if (attachedFiles.length > 0) {
    sections.push("## User-Attached Files (reference these in your response)");
    for (const file of attachedFiles) {
      const lang = file.language === "javascript" ? "javascript" : file.language ?? "text";
      const heading = file.kind === "element" ? `### Preview Element: ${file.name}` : `### ${file.name} (${file.path})`;
      sections.push(`${heading}
\`\`\`${lang}
${file.content.slice(0, FILE_CONTENT_HARD_LIMIT)}
\`\`\``);
    }
  }
  if (projectFiles2 && projectFiles2.length > 0) {
    const canonical = resolveCanonicalProjectFiles(projectFiles2);
    if (canonical) {
      sections.push(buildCanonicalFilesInstruction(canonical));
    }
    const { fullFiles, outlines, omitted, totalBytes } = selectProjectFilesForPrompt(
      projectFiles2,
      currentPreviewPath ?? null,
      canonical,
      totalBudget
    );
    if (fullFiles.length > 0) {
      sections.push(
        "## Current Project Files (full source \u2014 merge changes into these when generating code)"
      );
      for (const file of fullFiles) {
        const ext = file.path.split(".").pop() ?? "txt";
        const lang = ext === "js" ? "javascript" : ext;
        sections.push(`### ${file.path}
\`\`\`${lang}
${file.content.slice(0, FILE_CONTENT_HARD_LIMIT)}
\`\`\``);
      }
    }
    if (outlines.length > 0) {
      sections.push(
        "## Other HTML Pages in Project (outline only \u2014 these files ALREADY EXIST, do not recreate)",
        ...outlines.map(formatHtmlOutline),
        "> When the user asks to modify any of these pages, request the full file by name first, OR output the full updated file content in <files>."
      );
    }
    if (omitted.length > 0) {
      sections.push(
        `## Other Project Files (${omitted.length} files, not included due to budget)`,
        omitted.map((path) => `- ${path}`).join("\n")
      );
    }
    sections.push(
      `_Context budget: ${totalBytes}/${totalBudget} chars sent in full, ${outlines.length} outlined, ${omitted.length} omitted._`
    );
  }
  return sections.join("\n\n");
}
function selectProjectFilesForPrompt(projectFiles2, currentPreviewPath, canonical, budget = TOTAL_CONTENT_BUDGET) {
  const fullFiles = [];
  const outlines = [];
  const omitted = [];
  let totalBytes = 0;
  const seen = /* @__PURE__ */ new Set();
  const norm = (p) => p.replace(/\\/g, "/").replace(/^\/+/, "");
  const canonicalHtml = canonical?.html ? norm(canonical.html) : null;
  const canonicalCss = canonical?.css ? norm(canonical.css) : null;
  const canonicalJs = canonical?.js ? norm(canonical.js) : null;
  const pushFull = (file) => {
    const path = norm(file.path);
    if (seen.has(path)) return;
    const trimmedContent = file.content.slice(0, FILE_CONTENT_HARD_LIMIT);
    if (totalBytes + trimmedContent.length > budget && fullFiles.length > 0) {
      if (/\.html$/i.test(path)) {
        outlines.push(buildHtmlOutline(path, file.content));
      } else {
        omitted.push(path);
      }
      seen.add(path);
      return;
    }
    fullFiles.push({ path, content: trimmedContent });
    totalBytes += trimmedContent.length;
    seen.add(path);
  };
  const pushOutline = (file) => {
    const path = norm(file.path);
    if (seen.has(path)) return;
    outlines.push(buildHtmlOutline(path, file.content));
    seen.add(path);
  };
  for (const file of projectFiles2) {
    if (isLikelyCurrentPagePath(file.path, currentPreviewPath)) {
      pushFull(file);
    }
  }
  for (const file of projectFiles2) {
    const path = norm(file.path);
    if (path === canonicalCss || path === canonicalJs) {
      pushFull(file);
    }
  }
  for (const file of projectFiles2) {
    const path = norm(file.path);
    if (path === canonicalHtml) {
      pushFull(file);
    }
  }
  for (const file of projectFiles2) {
    const path = norm(file.path);
    if (seen.has(path)) continue;
    if (/\.html$/i.test(path)) {
      pushOutline(file);
    } else if (/\.(css|js)$/i.test(path)) {
      pushFull(file);
    } else if (/\.(svg|json|csv|md|txt|xml)$/i.test(path)) {
      pushFull(file);
    } else {
      omitted.push(path);
      seen.add(path);
    }
  }
  return { fullFiles, outlines, omitted, totalBytes };
}
function buildGenerationPrompt(userRequest, projectFiles2, currentPreviewPath) {
  const canonical = projectFiles2?.length ? resolveCanonicalProjectFiles(projectFiles2) : null;
  const intentHint = `First decide: answer-only (questions/advice) OR generate/modify code (build/change prototype). Follow SYSTEM_PROMPT intent rules and include the correct <!-- protope:mode=... --> marker.`;
  if (canonical) {
    const htmlPages = canonical.paths.filter((path) => /\.html$/i.test(path));
    const shared = [canonical.css, canonical.js].filter(Boolean);
    const currentPageLine = currentPreviewPath ? `- **Currently previewed page (focus modifications here unless user says otherwise)**: ${currentPreviewPath}` : "";
    return `## User Message
${userRequest}

${intentHint}

## If generating code (mode=generate)
- Entry page: ${canonical.html ?? "index.html"}
- Existing HTML pages (DO NOT recreate, modify instead): ${htmlPages.length > 0 ? htmlPages.join(", ") : "(none yet)"}
- Shared assets: ${shared.length > 0 ? shared.join(", ") : "styles.css, script.js"}
${currentPageLine}

### Hard rules (read carefully):
1. **CHECK the existing HTML page list above before writing any <file>.** If a page like \`${canonical.html ?? "index.html"}\` already exists, you MUST modify it \u2014 do NOT output a fresh \`<file path="index.html">\` that ignores the current content.
2. If the user's request can be satisfied by editing ONE existing file, output ONLY that file in <files>. Do NOT include other files just to "be complete".
3. For new screens that the user explicitly asks for, create a NEW \`.html\` file alongside the existing pages (do NOT replace the entry).
4. For multi-file or multi-step requests: output \`<plan>\` with 2\u20138 tasks BEFORE \`<files>\`. Each task should reference the files it touches.
5. Use relative links between pages (e.g. \`href="login.html"\`).
6. Every changed file must appear in \`<files>\` with COMPLETE merged content (not diffs, not partials). For CSS files: the system automatically merges your output with the existing stylesheet at the selector/at-rule level \u2014 you may emit only the selectors you want to add or change; existing selectors you omit will be preserved.
7. When adding or modifying a modal/dialog/drawer/popover, give the container a stable semantic kebab-case \`id\` (e.g. \`modal-login\`, \`dialog-confirm-delete\`). REUSE existing modal ids verbatim \u2014 never rename them or add random suffixes. Multiple modals on the same page MUST each have a distinct id.`;
  }
  return `## User Message
${userRequest}

${intentHint}

## If generating code (mode=generate)
This is a fresh project. Create:
- \`index.html\` as the entry page (implement the user's requirements here)
- \`styles.css\` as shared styles
- \`script.js\` as shared logic

Add more \`.html\` pages only when the user explicitly needs multiple screens.
For multi-file requests, include a \`<plan>\` task list before \`<files>\`.
Output the XML <files> block as specified in system instructions.`;
}
function assembleLLMMessages(options) {
  const messages2 = [
    { role: "system", content: options.systemPrompt ?? SYSTEM_PROMPT }
  ];
  if (options.memorySummary) {
    messages2.push({ role: "system", content: buildMemoryPrompt(options.memorySummary) });
  }
  const fileContext = buildFileContextPrompt(
    options.attachedFiles,
    options.projectFiles,
    options.currentPreviewPath,
    options.contextBudget
  );
  if (fileContext) {
    messages2.push({ role: "system", content: fileContext });
  }
  for (const msg of options.history.slice(-20)) {
    messages2.push(msg);
  }
  messages2.push({
    role: "user",
    content: buildGenerationPrompt(
      options.userMessage,
      options.projectFiles,
      options.currentPreviewPath
    )
  });
  return messages2;
}
function summarizeHistory(history2) {
  if (history2.length <= 10) return "";
  return buildStructuredHistorySummary(history2);
}

// scripts/ai-history-summary-smoke-entry.ts
var results = [];
function assert(name, pass, detail) {
  results.push({ name, pass, detail });
  console.log(pass ? "PASS" : "FAIL", name, detail ?? "");
}
var FILES_LOGIN = `<files>
  <file path="login.html"><!DOCTYPE html><html><body><h1>Login</h1></body></html></file>
</files>`;
var FILES_DASHBOARD = `<files>
  <file path="dashboard.html"><!DOCTYPE html><html><body><h1>Dashboard</h1></body></html></file>
  <file path="styles.css">.btn { color: red; }</file>
</files>`;
var history = [
  { role: "user", content: "\u5E2E\u6211\u505A\u4E00\u4E2A\u767B\u5F55\u9875" },
  { role: "assistant", content: `\u597D\u7684\uFF0C\u4E0B\u9762\u662F\u767B\u5F55\u9875\u3002${FILES_LOGIN}` },
  { role: "user", content: "\u628A\u6309\u94AE\u989C\u8272\u6539\u6210\u84DD\u8272" },
  { role: "assistant", content: "\u5DF2\u4FEE\u6539\u6837\u5F0F" },
  { role: "user", content: "\u518D\u6DFB\u52A0\u4E00\u4E2A\u4EEA\u8868\u76D8\u9875\u9762" },
  { role: "assistant", content: `\u597D\u7684\uFF0C\u65B0\u589E\u4EEA\u8868\u76D8\u9875\u9762\u3002${FILES_DASHBOARD}` },
  { role: "user", content: "\u641C\u7D22\u6846\u653E\u53F3\u4E0A\u89D2" },
  { role: "assistant", content: "\u5DF2\u8C03\u6574\u641C\u7D22\u6846" },
  { role: "user", content: "\u8BA2\u5355\u5217\u8868\u5462\uFF1F" },
  { role: "assistant", content: "\u8BA2\u5355\u5217\u8868\u6682\u65F6\u672A\u5B9E\u73B0" },
  { role: "user", content: "\u52A0\u4E00\u4E2A\u7528\u6237\u7BA1\u7406\u83DC\u5355" },
  { role: "assistant", content: "\u5DF2\u6DFB\u52A0\u7528\u6237\u7BA1\u7406\u83DC\u5355" }
];
var turns = buildTurnSummaries(history);
assert("summaries: 6 \u4E2A user turn", turns.length === 6, String(turns.length));
var turnWithLogin = turns.find((t) => t.topic.includes("\u767B\u5F55"));
assert('topic \u62BD\u53D6\u5230"\u767B\u5F55"', turnWithLogin !== void 0);
var dashboardTurn = turns.find((t) => t.writtenFiles.includes("dashboard.html"));
assert(
  "\u5199\u5165\u6587\u4EF6\u62BD\u53D6\uFF1Adashboard.html",
  dashboardTurn !== void 0,
  JSON.stringify(dashboardTurn?.writtenFiles ?? [])
);
var loginTurn = turns.find((t) => t.writtenFiles.includes("login.html"));
assert("\u5199\u5165\u6587\u4EF6\u62BD\u53D6\uFF1Alogin.html", loginTurn !== void 0);
assert(
  'action \u62BD\u53D6\uFF1A\u542B"\u6DFB\u52A0"',
  turns.some((t) => t.action === "\u6DFB\u52A0")
);
assert(
  'action \u62BD\u53D6\uFF1A\u542B"\u6539"',
  turns.some((t) => t.action === "\u6539")
);
var summary = buildStructuredHistorySummary(history);
assert(
  "summary: \u542B ## \u4F1A\u8BDD\u8FDB\u5C55",
  summary.includes("## \u4F1A\u8BDD\u8FDB\u5C55")
);
assert(
  "summary: \u542B\u767B\u5F55\u6761\u76EE",
  summary.includes("\u767B\u5F55")
);
assert(
  "summary: \u542B dashboard.html",
  summary.includes("dashboard.html")
);
assert(
  "summary: \u542B\u6D89\u53CA\u6587\u4EF6\u6E05\u5355",
  summary.includes("### \u6D89\u53CA\u8FC7\u7684\u9879\u76EE\u6587\u4EF6") && summary.includes("login.html")
);
assert(
  'summary: \u4E0D\u542B\u65E7\u62FC\u63A5\u5F0F\u7684 "Previous topics discussed"',
  !summary.includes("Previous topics discussed")
);
var triggered = summarizeHistory(history);
assert("history > 10 \u2192 \u89E6\u53D1\u7ED3\u6784\u5316\u6458\u8981", triggered.length > 0 && triggered.includes("## \u4F1A\u8BDD\u8FDB\u5C55"));
var notTriggered = summarizeHistory(history.slice(0, 8));
assert("history \u2264 10 \u2192 \u4E0D\u89E6\u53D1", notTriggered === "");
var messages = assembleLLMMessages({
  history: history.slice(-6),
  userMessage: "\u7EE7\u7EED\u6539\u4E00\u4E0B",
  attachedFiles: [],
  projectFiles: [],
  memorySummary: triggered
});
var memoryMsg = messages.find((m) => m.role === "system" && m.content.includes("Conversation Memory"));
assert(
  "assemble: memory \u6CE8\u5165\u4E3A\u5355\u72EC system message",
  memoryMsg !== void 0 && memoryMsg.content.includes("## \u4F1A\u8BDD\u8FDB\u5C55")
);
var projectFiles = [
  { path: "index.html", content: "<html>" + "x".repeat(5e3) + "</html>" },
  { path: "styles.css", content: "a" + "b".repeat(5e3) },
  { path: "large.html", content: "<html>" + "y".repeat(2e4) + "</html>" }
];
var fitsAll = buildFileContextPrompt([], projectFiles, "/abs/index.html", 1e5);
var trimmed = buildFileContextPrompt([], projectFiles, "/abs/index.html", 8e3);
assert(
  "budget \u5927 \u2192 index.html / styles.css \u5B8C\u6574\u53D1\u9001",
  fitsAll.includes("### index.html") && fitsAll.includes("### styles.css")
);
assert(
  "\u975E\u5F53\u524D\u9884\u89C8\u9875 large.html \u8D70 outline\uFF08\u4E0D\u8BBA\u9884\u7B97\uFF09",
  fitsAll.includes("outline only") && fitsAll.includes("### large.html")
);
assert(
  "budget \u5C0F \u2192 \u62A5\u544A\u5269\u4F59\u6587\u4EF6\u88AB\u622A\u6389",
  trimmed.length < fitsAll.length,
  `trimmed=${trimmed.length}, full=${fitsAll.length}`
);
assert("\u7A7A\u5386\u53F2\u8FD4\u56DE\u7A7A\u5B57\u7B26\u4E32", buildStructuredHistorySummary([]) === "");
var failed = results.filter((r) => !r.pass);
console.log(`
${results.length - failed.length}/${results.length} passed`);
if (failed.length > 0) {
  console.error("FAILURES:", failed);
  process.exit(1);
}
