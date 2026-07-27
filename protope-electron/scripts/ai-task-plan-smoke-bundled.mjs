// src/shared/ai/complexRequest.ts
function isComplexGenerationRequest(userMessage) {
  const text = userMessage.trim();
  if (text.length === 0) return false;
  const conjunction = /拆分|分为|分成|多个|分别|逐一|逐步|分步|多页|多模块|模块页|页面拆分|以及|并且|同时|还要|另外|再加|顺便|然后/i;
  const countedPages = /[一二三四五六七八九十两双多]\s*[个张]?\s*(页面|页|弹窗|模块|tab|页签|section)/i;
  const arabicCountedPages = /\b\d+\s*(?:个|个?)?(?:页面|页|弹窗|模块|tabs?|pages?|sections?)\b/i;
  const restructure = /重构|改版|迁移|拆分页面|独立页面|多文件|分离|reorganize|restructure/i;
  const englishMulti = /\b(split|multiple|separate|refactor|reorganize)\b/i;
  if (conjunction.test(text)) return true;
  if (countedPages.test(text)) return true;
  if (arabicCountedPages.test(text)) return true;
  if (restructure.test(text)) return true;
  if (englishMulti.test(text)) return true;
  const commaSeparated = (text.match(/[，,、]/g) ?? []).length;
  if (commaSeparated >= 2 && text.length >= 20) return true;
  if ([...text].length >= 30) return true;
  return false;
}

// src/shared/ai/taskProgress.ts
function normalizePath(path) {
  return path.replace(/\\/g, "/").replace(/^\/+/, "").toLowerCase();
}
function fileName(path) {
  return normalizePath(path).split("/").pop() ?? path;
}
var CHINESE_FILE_ALIASES = [
  { regex: /登录|login|signin/i, matches: (p) => /login|signin/i.test(p) },
  { regex: /注册|sign[\s-]?up|register/i, matches: (p) => /register|signup/i.test(p) },
  { regex: /首页|主页|home|index|入口/i, matches: (p) => /index|home/i.test(p) },
  { regex: /仪表盘|控制台|dashboard/i, matches: (p) => /dashboard/i.test(p) },
  { regex: /详情|detail/i, matches: (p) => /detail/i.test(p) },
  { regex: /设置|偏好|settings|preferences?/i, matches: (p) => /settings|preferences?/i.test(p) },
  { regex: /列表|清单|list/i, matches: (p) => /list/i.test(p) },
  { regex: /用户|账户|users?|accounts?/i, matches: (p) => /users?|accounts?/i.test(p) },
  { regex: /样式|主题|styles?|theme|css/i, matches: (p) => /\.css$/i.test(p) },
  { regex: /脚本|逻辑|交互|script|js/i, matches: (p) => /\.js$/i.test(p) }
];
function fuzzyLabelMatchesPath(label, writtenPath) {
  const base = fileName(writtenPath);
  const baseNoExt = base.replace(/\.(html|css|js)$/i, "");
  const normalizedLabel = label.toLowerCase();
  if (normalizedLabel.includes(base) || normalizedLabel.includes(baseNoExt)) {
    return true;
  }
  for (const alias of CHINESE_FILE_ALIASES) {
    if (alias.regex.test(normalizedLabel) && alias.matches(writtenPath)) {
      return true;
    }
  }
  return false;
}
function taskMatchesFile(task, writtenPath) {
  const normalizedWritten = normalizePath(writtenPath);
  if (task.files?.some((file) => normalizePath(file) === normalizedWritten)) {
    return true;
  }
  return fuzzyLabelMatchesPath(task.label, writtenPath);
}
function applyWrittenFilesToTasks(tasks, writtenPaths) {
  if (tasks.length === 0 || writtenPaths.length === 0) return tasks;
  const written = new Set(writtenPaths.map(normalizePath));
  return tasks.map((task) => {
    if (task.status === "completed") return task;
    if (task.files && task.files.length > 0) {
      const normalizedFiles = task.files.map(normalizePath);
      const allWritten = normalizedFiles.every((file) => written.has(file));
      if (allWritten) return { ...task, status: "completed" };
      const someWritten = normalizedFiles.some((file) => written.has(file));
      if (someWritten) return { ...task, status: "running" };
      return task;
    }
    const matched = writtenPaths.some((path) => taskMatchesFile(task, path));
    if (matched) return { ...task, status: "completed" };
    return task;
  });
}
function applyStreamingFilesToTasks(tasks, streamingPaths) {
  if (tasks.length === 0 || streamingPaths.length === 0) return tasks;
  let next = tasks.map((task) => ({ ...task }));
  const hasRunning = next.some((task) => task.status === "running");
  for (const path of streamingPaths) {
    next = next.map((task) => {
      if (task.status === "completed") return task;
      if (taskMatchesFile(task, path)) {
        return { ...task, status: "running" };
      }
      return task;
    });
  }
  if (!hasRunning) {
    const firstPending = next.find((task) => task.status === "pending");
    if (firstPending) {
      next = next.map(
        (task) => task.id === firstPending.id ? { ...task, status: "running" } : task
      );
    }
  }
  return next;
}
function finalizeTaskStatuses(tasks, outcome) {
  return tasks.map((task) => {
    if (task.status === "completed") return task;
    if (outcome === "failed") {
      return { ...task, status: task.status === "running" ? "failed" : task.status };
    }
    return { ...task, status: "completed" };
  });
}
function countCompletedTasks(tasks) {
  return tasks.filter((task) => task.status === "completed").length;
}

// src/shared/ai/taskParser.ts
var TASK_TAG_REGEX = /<task\s+id=["']([^"']+)["'](?:\s+files=["']([^"']*)["'])?[^>]*>([\s\S]*?)<\/task>/gi;
var INCOMPLETE_TASK_REGEX = /<task\s+id=["']([^"']+)["'](?:\s+files=["']([^"']*)["'])?[^>]*>([\s\S]*)$/i;
function normalizeFileList(raw) {
  if (!raw?.trim()) return [];
  return raw.split(/[,，;；\s]+/).map((part) => part.trim().replace(/^\/+/, "")).filter(Boolean);
}
function normalizeTaskLabel(raw) {
  return raw.trim().replace(/\s+/g, " ");
}
function extractPlanBlock(text) {
  const fenced = text.match(/```(?:xml)?\s*\n([\s\S]*?)```/i);
  if (fenced) {
    const inner = fenced[1];
    if (/<plan[\s>]/i.test(inner)) return inner;
  }
  const complete = text.match(/<plan[\s\S]*?<\/plan>/i);
  if (complete) return complete[0];
  const partial = text.match(/<plan[\s>][\s\S]*/i);
  if (partial) return partial[0];
  if (/<task\s+id=/i.test(text)) return text;
  return null;
}
function parsePlanTasks(text) {
  const plan = extractPlanBlock(text);
  if (!plan) return [];
  const byId = /* @__PURE__ */ new Map();
  let match;
  const regex = new RegExp(TASK_TAG_REGEX.source, TASK_TAG_REGEX.flags);
  while ((match = regex.exec(plan)) !== null) {
    const id = match[1].trim();
    const label = normalizeTaskLabel(match[3]);
    if (!id || !label) continue;
    byId.set(id, {
      id,
      label,
      files: normalizeFileList(match[2])
    });
  }
  const incomplete = INCOMPLETE_TASK_REGEX.exec(plan);
  if (incomplete) {
    const id = incomplete[1].trim();
    const label = normalizeTaskLabel(incomplete[3].replace(/<\/task>[\s\S]*$/i, ""));
    if (id && label && !byId.has(id)) {
      byId.set(id, {
        id,
        label,
        files: normalizeFileList(incomplete[2])
      });
    }
  }
  return Array.from(byId.values());
}
function buildFallbackTasksFromFiles(filePaths, previous = [], status = "pending") {
  const unique = Array.from(new Set(filePaths.map((path) => path.replace(/^\/+/, ""))));
  const prevByFile = /* @__PURE__ */ new Map();
  for (const task of previous) {
    for (const file of task.files ?? []) {
      prevByFile.set(file.replace(/^\/+/, "").toLowerCase(), task);
    }
  }
  return unique.map((path, index) => {
    const prev = prevByFile.get(path.toLowerCase());
    const name = path.split("/").pop() ?? path;
    return {
      id: prev?.id ?? `file-${index + 1}`,
      label: prev?.label ?? `\u751F\u6210 ${name}`,
      files: [path],
      status: prev?.status ?? status
    };
  });
}
function mergePlanTasksWithPrevious(tasks, previous) {
  const prevById = new Map(
    previous.filter((task) => task.id !== "planning" && task.id !== "retry").map((task) => [task.id, task])
  );
  return tasks.map((task) => {
    const prev = prevById.get(task.id);
    return {
      id: task.id,
      label: task.label,
      files: task.files.length > 0 ? task.files : void 0,
      status: prev?.status ?? "pending"
    };
  });
}

// scripts/ai-task-plan-smoke-entry.ts
var results = [];
function assert(name, pass, detail) {
  results.push({ name, pass, detail });
  console.log(pass ? "PASS" : "FAIL", name, detail ?? "");
}
assert('"\u505A\u4E2A\u767B\u5F55\u9875" \u2192 simple', isComplexGenerationRequest("\u505A\u4E2A\u767B\u5F55\u9875") === false);
assert(
  '"\u518D\u52A0\u4E2A\u767B\u5F55\u9875\u548C\u6CE8\u518C\u9875" \u2192 complex\uFF08"\u548C"\u4F5C\u5E76\u5217\uFF09',
  isComplexGenerationRequest("\u518D\u52A0\u4E2A\u767B\u5F55\u9875\u548C\u6CE8\u518C\u9875") || isComplexGenerationRequest("\u518D\u52A0\u4E00\u4E2A\u767B\u5F55\u9875\u548C\u4E00\u4E2A\u6CE8\u518C\u9875")
);
assert(
  '"\u62C6\u5206\u4E3A\u767B\u5F55\u9875\u548C\u6CE8\u518C\u9875" \u2192 complex',
  isComplexGenerationRequest("\u62C6\u5206\u4E3A\u767B\u5F55\u9875\u548C\u6CE8\u518C\u9875")
);
assert(
  '"\u4E09\u4E2A\u9875\u9762" \u2192 complex (\u6570\u91CF+\u9875\u9762)',
  isComplexGenerationRequest("\u6211\u8981\u4E09\u4E2A\u9875\u9762")
);
assert(
  '"\u4E24\u4E2A\u6A21\u5757" \u2192 complex',
  isComplexGenerationRequest("\u505A\u4E24\u4E2A\u6A21\u5757")
);
assert(
  '"\u91CD\u6784\u6837\u5F0F" \u2192 complex',
  isComplexGenerationRequest("\u91CD\u6784\u6837\u5F0F")
);
assert(
  '"split into multiple pages" \u2192 complex',
  isComplexGenerationRequest("split into multiple pages")
);
assert(
  '"\u52A0\u641C\u7D22\u6846\uFF0C\u540C\u65F6\u6539\u4E0B\u6807\u9898\u989C\u8272" \u2192 complex (\u5E76\u5217+\u957F\u5EA6)',
  isComplexGenerationRequest("\u52A0\u641C\u7D22\u6846\uFF0C\u540C\u65F6\u6539\u4E0B\u6807\u9898\u989C\u8272")
);
assert(
  "\u957F\u63CF\u8FF0\uFF08>30\u5B57\uFF09 \u2192 complex",
  isComplexGenerationRequest(
    "\u6211\u60F3\u505A\u4E00\u4E2A\u9002\u5408\u79FB\u52A8\u7AEF\u7684\u7535\u5546\u9996\u9875\uFF0C\u8981\u6709\u9876\u90E8\u641C\u7D22\u6761\u548C\u5E95\u90E8 tab bar \u8FD8\u8981\u6709\u5546\u54C1\u5217\u8868"
  )
);
assert(
  '"\u5728\u6309\u94AE\u65C1\u52A0\u4E2A\u56FE\u6807" \u2192 simple',
  isComplexGenerationRequest("\u5728\u6309\u94AE\u65C1\u52A0\u4E2A\u56FE\u6807") === false
);
assert(
  "\u7A7A\u5B57\u7B26\u4E32 \u2192 false",
  isComplexGenerationRequest("") === false
);
var tasksWithoutFiles = [
  { id: "1", label: "\u521B\u5EFA\u767B\u5F55\u9875", status: "pending" },
  { id: "2", label: "\u521B\u5EFA\u6CE8\u518C\u9875", status: "pending" },
  { id: "3", label: "\u66F4\u65B0\u5171\u4EAB\u6837\u5F0F", status: "pending" }
];
var written1 = applyWrittenFilesToTasks(tasksWithoutFiles, ["login.html"]);
assert(
  '"\u521B\u5EFA\u767B\u5F55\u9875" \u901A\u8FC7\u4E2D\u6587\u522B\u540D\u5339\u914D\u5230 login.html',
  written1[0].status === "completed",
  JSON.stringify(written1[0])
);
assert(
  '"\u521B\u5EFA\u6CE8\u518C\u9875" \u672A\u5199\u5165\u6CE8\u518C\u6587\u4EF6 \u2192 \u4ECD pending',
  written1[1].status === "pending"
);
var written2 = applyWrittenFilesToTasks(tasksWithoutFiles, [
  "login.html",
  "register.html",
  "styles.css"
]);
assert(
  "\u5168\u90E8\u522B\u540D\u5339\u914D \u2192 \u5168\u90E8 completed",
  written2.every((t) => t.status === "completed"),
  JSON.stringify(written2.map((t) => t.status))
);
var explicitTasks = [
  { id: "1", label: "\u968F\u4FBF\u5199\u4E2A\u540D\u5B57", files: ["pages/foo.html"], status: "pending" }
];
var writtenExplicit = applyWrittenFilesToTasks(explicitTasks, ["pages/foo.html"]);
assert(
  "\u663E\u5F0F files \u5339\u914D\u4F18\u5148\u751F\u6548",
  writtenExplicit[0].status === "completed"
);
var writtenNoMatch = applyWrittenFilesToTasks(explicitTasks, ["login.html"]);
assert(
  "\u663E\u5F0F files \u6CA1\u5339\u914D\u5230 \u2192 \u4ECD pending\uFF08\u4E0D\u88AB fuzzy \u8986\u76D6\uFF09",
  writtenNoMatch[0].status === "pending"
);
var streamRunning = applyStreamingFilesToTasks(tasksWithoutFiles, ["login.html"]);
assert(
  '\u6D41\u5F0F\u4E2D login.html \u51FA\u73B0 \u2192 "\u521B\u5EFA\u767B\u5F55\u9875" \u8FDB\u5165 running',
  streamRunning[0].status === "running"
);
var previousItems = [
  { id: "1", label: "\u65E7\u6807\u7B7E", status: "running", files: ["a.html"] }
];
var merged = mergePlanTasksWithPrevious(
  [{ id: "1", label: "\u65B0\u6807\u7B7E", files: ["a.html", "b.html"] }],
  previousItems
);
assert(
  "merge: \u4FDD\u7559 previous status\uFF0C\u4F46\u7528\u65B0 label \u548C files",
  merged[0].status === "running" && merged[0].label === "\u65B0\u6807\u7B7E" && merged[0].files?.length === 2
);
var planText = `<plan>
  <task id="1" files="index.html">\u91CD\u505A\u9996\u9875</task>
  <task id="2">\u8C03\u7814\u7528\u6237\u9700\u6C42</task>
  <task id="3" files="login.html, register.html">\u521B\u5EFA\u767B\u5F55\u548C\u6CE8\u518C</task>
</plan>`;
var parsed = parsePlanTasks(planText);
assert(
  "parsePlanTasks: 3 \u4E2A task",
  parsed.length === 3,
  JSON.stringify(parsed.map((t) => t.id))
);
assert(
  "parsePlanTasks: \u7B2C\u4E8C\u4E2A task files \u4E3A\u7A7A\u6570\u7EC4",
  parsed[1].files.length === 0
);
assert(
  "parsePlanTasks: \u7B2C\u4E09\u4E2A task \u62C6\u5206 2 \u4E2A\u6587\u4EF6",
  parsed[2].files.length === 2 && parsed[2].files.includes("login.html")
);
var fallback = buildFallbackTasksFromFiles(["index.html", "styles.css"]);
assert(
  "fallback: \u6BCF\u4E2A\u6587\u4EF6\u4E00\u4E2A task",
  fallback.length === 2 && fallback[0].files?.[0] === "index.html"
);
var finalized = finalizeTaskStatuses(tasksWithoutFiles, "completed");
assert(
  "finalize completed: \u5168\u90E8\u5B8C\u6210",
  finalized.every((t) => t.status === "completed")
);
var finalizedFail = finalizeTaskStatuses(
  [
    { id: "1", label: "a", status: "running" },
    { id: "2", label: "b", status: "pending" },
    { id: "3", label: "c", status: "completed" }
  ],
  "failed"
);
assert(
  "finalize failed: running \u2192 failed, pending \u4FDD\u7559, completed \u4FDD\u7559",
  finalizedFail[0].status === "failed" && finalizedFail[1].status === "pending" && finalizedFail[2].status === "completed"
);
assert(
  "count completed",
  countCompletedTasks([
    { id: "1", label: "a", status: "completed" },
    { id: "2", label: "b", status: "pending" },
    { id: "3", label: "c", status: "completed" }
  ]) === 2
);
var failed = results.filter((r) => !r.pass);
console.log(`
${results.length - failed.length}/${results.length} passed`);
if (failed.length > 0) {
  console.error("FAILURES:", failed);
  process.exit(1);
}
