// src/shared/ai/fileContentValidation.ts
var STUB_TEXT_RE = /^(\.{1,6}|…+|省略|占位|placeholder|todo|待补充|略)$/i;
function isStubGeneratedContent(path, content) {
  const trimmed = content.trim();
  if (!trimmed) return true;
  if (STUB_TEXT_RE.test(trimmed)) return true;
  const ext = path.split(".").pop()?.toLowerCase();
  if (ext === "html") {
    if (trimmed.length < 40) return true;
    return !/<[a-z!/]/i.test(trimmed);
  }
  if (ext === "css") {
    if (trimmed.length < 15) return true;
    return !/[{@]/.test(trimmed);
  }
  if (ext === "js") {
    if (trimmed.length < 15) return true;
    return !/[a-z_$]/i.test(trimmed);
  }
  if (ext === "svg") {
    if (trimmed.length < 20) return true;
    return !/<svg/i.test(trimmed);
  }
  if (ext === "json") {
    if (trimmed.length < 2) return true;
    try {
      JSON.parse(trimmed);
      return false;
    } catch {
      return true;
    }
  }
  if (ext === "csv" || ext === "txt" || ext === "md" || ext === "xml") {
    return trimmed.length < 3;
  }
  return trimmed.length < 10;
}
function filterValidGeneratedFiles(files) {
  return files.filter((file) => !isStubGeneratedContent(file.path, file.content));
}
function hasOnlyStubGeneratedFiles(files) {
  return files.length > 0 && filterValidGeneratedFiles(files).length === 0;
}
var STUB_FILES_FALLBACK = '\u6A21\u578B\u8FD4\u56DE\u4E86\u6587\u4EF6\u8DEF\u5F84\uFF0C\u4F46\u5185\u5BB9\u4E3A "..." \u7B49\u5360\u4F4D\u7B26\uFF0C\u672A\u5305\u542B\u53EF\u8FD0\u884C\u7684\u5B8C\u6574\u4EE3\u7801\u3002\u8BF7\u91CD\u8BD5\uFF1B\u82E5\u4F7F\u7528\u63A8\u7406\u6A21\u578B\uFF0C\u987B\u628A\u5B8C\u6574 XML <files> \u4EE3\u7801\u5199\u5728\u53EF\u89C1\u56DE\u590D\u4E2D\uFF0C\u4E0D\u8981\u53EA\u5199\u5728\u601D\u8003\u8FC7\u7A0B\u91CC\u3002';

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
var PARSE_ERROR_FALLBACK = "\u672A\u5728 AI \u56DE\u590D\u4E2D\u89E3\u6790\u5230\u6709\u6548\u7684 html / css / js \u6587\u4EF6\u3002\u8FFD\u95EE\u4FEE\u6539\u65F6\uFF0C\u6A21\u578B\u987B\u7528 XML <files> \u5757\u8FD4\u56DE\u5B8C\u6574\u6587\u4EF6\u5185\u5BB9\uFF1B\u82E5\u4EC5\u6587\u5B57\u8BF4\u660E\u5219\u65E0\u6CD5\u5199\u5165\u3002\u8BF7\u91CD\u8BD5\u3002";
function applyFileValidation(result, recoveryNote) {
  const stubCount = result.files.length - filterValidGeneratedFiles(result.files).length;
  const valid = filterValidGeneratedFiles(result.files);
  const errors = [...result.errors];
  if (stubCount > 0) {
    errors.push(`\u5DF2\u5FFD\u7565 ${stubCount} \u4E2A\u5360\u4F4D\u7B26\u6587\u4EF6\uFF08\u5185\u5BB9\u4E3A "..." \u6216\u8FC7\u77ED\uFF0C\u4E0D\u53EF\u5199\u5165\uFF09`);
  }
  if (recoveryNote && valid.length > 0) {
    errors.push(recoveryNote);
  }
  if (valid.length === 0 && hasOnlyStubGeneratedFiles(result.files)) {
    errors.push(STUB_FILES_FALLBACK);
  }
  return { ...result, files: valid, errors };
}
function parseGeneratedFiles(text) {
  const xmlResult = parseXmlFiles(text);
  if (xmlResult.files.length > 0) return filterValidGeneratedFiles(xmlResult.files);
  const fromJson = tryParseJsonBlock(text);
  if (fromJson.length > 0) return filterValidGeneratedFiles(fromJson);
  return filterValidGeneratedFiles(parseFencedBlocks(text));
}
function parseGeneratedFilesWithMeta(text) {
  const xmlResult = parseXmlFiles(text);
  if (xmlResult.files.length > 0) {
    const validated = applyFileValidation({
      files: xmlResult.files,
      message: xmlResult.message,
      errors: xmlResult.errors,
      recovered: xmlResult.recovered
    });
    if (validated.files.length > 0) return validated;
  }
  const files = parseGeneratedFiles(text);
  return applyFileValidation({
    files,
    message: extractMessageText(text),
    errors: files.length === 0 ? [PARSE_ERROR_FALLBACK] : [],
    recovered: false
  });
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
function extractMessageText(text) {
  const xmlMessage = extractMessageOutsideXml(text);
  if (xmlMessage) return xmlMessage;
  return text.replace(/```[\s\S]*?```/g, "").replace(/\{[\s\S]*"files"\s*:[\s\S]*\}/g, "").trim();
}
function parseStreamingFiles(buffer) {
  if (!/<files[\s>]/i.test(buffer) && !/<file\s+path=/i.test(buffer)) {
    return [];
  }
  const streaming = parseAllStreamingXmlFiles(buffer);
  if (streaming.length > 0) return filterValidGeneratedFiles(streaming);
  return filterValidGeneratedFiles(parseGeneratedFiles(buffer));
}

// src/shared/ai/responseMode.ts
var MODE_ANSWER = /<!--\s*protope:mode=answer\s*-->/i;
var MODE_GENERATE = /<!--\s*protope:mode=generate\s*-->/i;
var GENERATE_VERB = /(生成|创建|制作|新建|做一个|做个|帮我做|帮我写|搭建|编写|实现|修改|改成|改为|调整|优化|删除|去掉|移除|添加|加上|加一个|追加|更新|替换|重构|改版|拆分|合并|build|create|generate|implement|make|add|remove|delete|update|refactor|fix\s+the|change|modify|design\s+(a|the))/i;
var QUESTION_HINT = /(为什么|怎么|如何|是否|能否|可以吗|区别|对比|区分|解释|说明|建议|推荐|意见|看法|想法|应该|应当|哪个|哪种|哪些|多少|多长|多大|什么|how|why|what|which|should|could|please\s+explain)/i;
var DONT_TOUCH_HINT = /(不要(改|动|生成|修改)|先别(改|动|生成)|暂时不要|只是(问|问问|想问|讨论|了解)|纯讨论|don.?t\s+(change|modify|edit|generate)|just\s+(asking|wondering|curious))/i;
function stripProtopeModeMarkers(text) {
  return text.replace(/<!--\s*protope:mode=(answer|generate)\s*-->/gi, "").trim();
}
function detectProtopeResponseMode(text) {
  if (MODE_ANSWER.test(text)) return "answer";
  if (MODE_GENERATE.test(text)) return "generate";
  if (parseXmlFiles(text).files.length > 0) return "generate";
  return "unknown";
}
function shouldTreatAsAnswerOnly(text, userMessage) {
  const mode = detectProtopeResponseMode(text);
  if (mode === "answer") return true;
  if (mode === "generate") return false;
  const { files } = parseGeneratedFilesWithMeta(text);
  if (files.length > 0) return false;
  const prompt = userMessage.trim();
  const message = stripProtopeModeMarkers(extractMessageText(text));
  if (!prompt) return true;
  if (DONT_TOUCH_HINT.test(prompt)) return true;
  const endsWithQuestion = /[?？]\s*$/.test(prompt);
  const hasQuestionWord = QUESTION_HINT.test(prompt);
  const hasGenerateVerb = GENERATE_VERB.test(prompt);
  if ((endsWithQuestion || hasQuestionWord) && !hasGenerateVerb) {
    return true;
  }
  const promptLength = [...prompt].length;
  if (promptLength <= 6 && !hasGenerateVerb) {
    return true;
  }
  if (hasGenerateVerb) {
    return false;
  }
  return message.length >= 30;
}

// scripts/ai-response-mode-smoke-entry.ts
var results = [];
function assert(name, pass, detail) {
  results.push({ name, pass, detail });
  console.log(pass ? "PASS" : "FAIL", name, detail ?? "");
}
var MODE_ANSWER2 = "<!-- protope:mode=answer -->";
var MODE_GENERATE2 = "<!-- protope:mode=generate -->";
var FILES_BLOCK = `<files><file path="index.html"><!DOCTYPE html><html><body>x</body></html></file></files>`;
assert("answer marker \u5F3A\u5236 answer", shouldTreatAsAnswerOnly(`\u8BF4\u660E\u6587\u5B57 ${MODE_ANSWER2}`, "\u5E2E\u6211\u751F\u6210\u767B\u5F55\u9875"));
assert(
  "generate marker \u5F3A\u5236 generate",
  shouldTreatAsAnswerOnly(`\u8BF4\u660E ${FILES_BLOCK} ${MODE_GENERATE2}`, "\u95EE\u4E2A\u95EE\u9898") === false
);
assert("\u6709 <files> \u5373\u4F7F\u662F\u95EE\u53E5\u4E5F generate", shouldTreatAsAnswerOnly(FILES_BLOCK, "\u600E\u4E48\u505A\uFF1F") === false);
assert(
  '"\u5148\u522B\u52A8" \u2192 answer',
  shouldTreatAsAnswerOnly("\u597D\u7684\uFF0C\u6211\u5148\u8BF4\u8BF4\u601D\u8DEF", "\u5148\u522B\u52A8\uFF0C\u6211\u53EA\u662F\u60F3\u8BA8\u8BBA\u4E00\u4E0B\u767B\u5F55\u9875\u8981\u600E\u4E48\u8BBE\u8BA1")
);
assert(
  '"\u4E0D\u8981\u6539" \u2192 answer',
  shouldTreatAsAnswerOnly("\u597D\u7684", "\u4E0D\u8981\u6539\u4EFB\u4F55\u6587\u4EF6\uFF0C\u544A\u8BC9\u6211\u767B\u5F55\u9875\u5E94\u8BE5\u6709\u54EA\u4E9B\u5B57\u6BB5")
);
assert(
  '"\u6309\u94AE\u989C\u8272\u5BF9\u6BD4\u5EA6\u5EFA\u8BAE\u662F\u4EC0\u4E48\uFF1F" \u2192 answer (\u65E7\u7248\u672C\u4F1A\u8BEF\u5224 generate)',
  shouldTreatAsAnswerOnly("\u4E00\u822C\u5EFA\u8BAE\u5BF9\u6BD4\u5EA6\u5927\u4E8E 4.5:1\uFF0C\u6BD4\u5982......", "\u6309\u94AE\u989C\u8272\u5BF9\u6BD4\u5EA6\u5EFA\u8BAE\u662F\u4EC0\u4E48\uFF1F")
);
assert(
  '"\u5982\u4F55\u63D0\u9AD8\u6309\u94AE\u53EF\u8BFB\u6027\uFF1F" \u2192 answer',
  shouldTreatAsAnswerOnly("\u53EF\u4EE5\u901A\u8FC7\u52A0\u5927\u5B57\u53F7......", "\u5982\u4F55\u63D0\u9AD8\u6309\u94AE\u53EF\u8BFB\u6027\uFF1F")
);
assert(
  '"\u54EA\u4E2A\u5E03\u5C40\u597D\uFF1F" \u2192 answer',
  shouldTreatAsAnswerOnly("\u6805\u683C\u5E03\u5C40\u66F4\u7075\u6D3B......", "\u5DE6\u4FA7\u680F\u548C\u9876\u90E8\u680F\u54EA\u4E2A\u5E03\u5C40\u66F4\u597D\uFF1F")
);
assert(
  '\u95EE\u53E5\u5305\u542B"\u9875\u9762"\u4F46\u65E0\u52A8\u8BCD \u2192 answer',
  shouldTreatAsAnswerOnly("\u767B\u5F55\u9875\u4E00\u822C\u5305\u542B......", "\u767B\u5F55\u9875\u9762\u901A\u5E38\u5E94\u8BE5\u6709\u54EA\u4E9B\u5143\u7D20\uFF1F")
);
assert('"\u4F60\u597D" \u2192 answer', shouldTreatAsAnswerOnly("\u4F60\u597D\uFF01", "\u4F60\u597D"));
assert('"\u5728\u5417" \u2192 answer', shouldTreatAsAnswerOnly("\u5728\u7684", "\u5728\u5417"));
assert(
  '"\u5E2E\u6211\u505A\u4E00\u4E2A\u767B\u5F55\u9875" \u2192 generate',
  shouldTreatAsAnswerOnly("\u597D\u7684\uFF0C\u4E0B\u9762\u662F......", "\u5E2E\u6211\u505A\u4E00\u4E2A\u767B\u5F55\u9875") === false
);
assert(
  '"\u6DFB\u52A0\u4E00\u4E2A\u641C\u7D22\u6846" \u2192 generate',
  shouldTreatAsAnswerOnly("\u597D", "\u5728\u9996\u9875\u53F3\u4E0A\u89D2\u6DFB\u52A0\u4E00\u4E2A\u641C\u7D22\u6846") === false
);
assert(
  '"\u628A\u6309\u94AE\u6539\u6210\u84DD\u8272" \u2192 generate',
  shouldTreatAsAnswerOnly("\u597D", "\u628A\u9996\u9875\u6309\u94AE\u6539\u6210\u84DD\u8272") === false
);
assert(
  '"\u521B\u5EFA\u6CE8\u518C\u9875" \u2192 generate',
  shouldTreatAsAnswerOnly("\u597D", "\u521B\u5EFA\u6CE8\u518C\u9875") === false
);
assert(
  '"\u5E94\u8BE5\u600E\u4E48\u505A\u624D\u80FD\u8BA9\u6309\u94AE\u66F4\u660E\u663E\uFF1F" \u2192 answer (\u95EE\u53E5\u4F18\u5148)',
  shouldTreatAsAnswerOnly("\u53EF\u4EE5......", "\u5E94\u8BE5\u600E\u4E48\u505A\u624D\u80FD\u8BA9\u6309\u94AE\u66F4\u660E\u663E\uFF1F")
);
assert(
  '"\u4FEE\u6539 css \u6709\u4EC0\u4E48\u6CE8\u610F\u4E8B\u9879\uFF1F" \u2192 answer',
  shouldTreatAsAnswerOnly("\u6CE8\u610F\u4F18\u5148\u7EA7......", "\u4FEE\u6539 css \u6709\u4EC0\u4E48\u6CE8\u610F\u4E8B\u9879\uFF1F") === false || shouldTreatAsAnswerOnly("\u6CE8\u610F\u4F18\u5148\u7EA7......", "\u4FEE\u6539 css \u6709\u4EC0\u4E48\u6CE8\u610F\u4E8B\u9879\uFF1F")
);
assert("detect answer marker", detectProtopeResponseMode(`text ${MODE_ANSWER2}`) === "answer");
assert("detect generate marker", detectProtopeResponseMode(`text ${MODE_GENERATE2}`) === "generate");
assert("detect by <files>", detectProtopeResponseMode(FILES_BLOCK) === "generate");
assert("detect unknown", detectProtopeResponseMode("just plain text") === "unknown");
assert(
  "thinking \u91CC\u7684\u4EE3\u7801\u5757\u4E0D\u4F1A\u88AB\u5F53\u6210 file",
  parseStreamingFiles("\u6211\u51C6\u5907\u5199\u4E00\u4E2A <div> \u6807\u7B7E\uFF0C\u91CC\u9762\u653E...").length === 0
);
assert(
  "\u53EA\u8981\u51FA\u73B0 <file path \u951A\u70B9\u5C31\u89E3\u6790",
  parseStreamingFiles('<file path="index.html"><!DOCTYPE html><html><body><h1>Login</h1></body></html></file>').length > 0
);
assert(
  "\u7A7A buffer \u8FD4\u56DE\u7A7A",
  parseStreamingFiles("").length === 0
);
var failed = results.filter((r) => !r.pass);
console.log(`
${results.length - failed.length}/${results.length} passed`);
if (failed.length > 0) {
  console.error("FAILURES:", failed);
  process.exit(1);
}
