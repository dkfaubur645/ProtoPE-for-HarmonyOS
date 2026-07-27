// src/shared/ai/planConfirmation.ts
var PLAN_TRIGGER_LENGTH = 220;
var PLAN_TRIGGER_LINE_COUNT = 6;
var MULTI_REQUIREMENT_HINTS = [
  /\b\d+\s*[、.,]/,
  /（\s*\d+\s*）/,
  /\(\s*\d+\s*\)/,
  /[一二三四五六七八九十]+[、.,]/
];
var PLAN_KEYWORDS = [
  "\u9875\u9762",
  "\u529F\u80FD",
  "\u6A21\u5757",
  "\u9700\u6C42",
  "\u6D41\u7A0B",
  "\u6B65\u9AA4",
  "\u89C4\u5212",
  "\u7CFB\u7EDF",
  "\u540E\u53F0",
  "\u8BBE\u8BA1\u7A3F"
];
function shouldRequirePlanConfirmation(userMessage) {
  const text = userMessage.trim();
  if (!text) return false;
  if (text.length >= PLAN_TRIGGER_LENGTH) return true;
  const lineCount = text.split(/\n+/).filter((line) => line.trim().length > 0).length;
  if (lineCount >= PLAN_TRIGGER_LINE_COUNT) return true;
  const enumerationHits = MULTI_REQUIREMENT_HINTS.filter((re) => re.test(text)).length;
  if (enumerationHits > 0) {
    const enumerationCount = countEnumerationItems(text);
    if (enumerationCount >= 3) return true;
  }
  const keywordHits = PLAN_KEYWORDS.filter((kw) => text.includes(kw)).length;
  if (keywordHits >= 3 && text.length >= 40) return true;
  if (keywordHits >= 2 && text.length >= 60) return true;
  return false;
}
function countEnumerationItems(text) {
  let count = 0;
  const lines = text.split(/\n+/);
  for (const line of lines) {
    const stripped = line.trim();
    if (/^(\d+[、.,)]|\(\d+\)|（\d+）|[一二三四五六七八九十]+[、.])\s*\S/.test(stripped)) {
      count++;
    }
  }
  if (count === 0) {
    const inlineMatches = text.match(/\b\d+[、.,]\s*[\u4e00-\u9fa5A-Za-z]/g);
    if (inlineMatches) count = inlineMatches.length;
  }
  return count;
}
function buildPlanOnlyInstruction(userMessage) {
  return `${userMessage}

---
**[\u7CFB\u7EDF\u6A21\u5F0F\uFF1A\u4EC5\u68B3\u7406\u9700\u6C42 + \u8BA1\u5212\uFF0C\u7981\u6B62\u751F\u6210\u4EE3\u7801]**

\u7531\u4E8E\u4E0A\u8FF0\u9700\u6C42\u8F83\u4E3A\u590D\u6742\uFF0C\u8BF7\u4F60**\u53EA**\u505A\u4E24\u4EF6\u4E8B\uFF1A

1. \u7528 \`<requirements>\` \u5757\u5217\u51FA\u4F60\u7406\u89E3\u5230\u7684\u6240\u6709\u7528\u6237\u9700\u6C42\uFF08\u6700\u591A 8 \u6761\uFF0C\u6BCF\u6761 \u2264 30 \u5B57\uFF09
2. \u7528 \`<plan>\` \u5757\u5217\u51FA 2\u20138 \u4E2A\u5177\u4F53\u53EF\u6267\u884C\u7684\u4EFB\u52A1\uFF08label \u2264 30 \u5B57\uFF0C\u53EF\u5305\u542B files \u5C5E\u6027\uFF09

\u683C\u5F0F\u793A\u4F8B\uFF1A
\`\`\`xml
<requirements>
  <item>\u767B\u5F55\u9875\u652F\u6301\u8D26\u53F7\u5BC6\u7801\u4E0E\u77ED\u4FE1\u9A8C\u8BC1\u7801\u4E24\u79CD\u65B9\u5F0F</item>
  <item>\u9996\u9875 dashboard \u5C55\u793A\u6570\u636E\u770B\u677F\u4E0E\u6700\u8FD1\u6D3B\u52A8</item>
</requirements>

<plan>
  <task id="1" files="login.html">\u5B9E\u73B0\u767B\u5F55\u5165\u53E3\u9875\uFF08\u8D26\u5BC6 + \u9A8C\u8BC1\u7801\uFF09</task>
  <task id="2" files="index.html,dashboard.css">\u5B9E\u73B0\u9996\u9875\u6570\u636E\u770B\u677F</task>
</plan>
\`\`\`

\u8981\u6C42\uFF1A
- **\u7EDD\u5BF9\u4E0D\u8981**\u8F93\u51FA \`<files>\` \u4EE3\u7801\u5757\uFF08\u5373\u4F7F\u662F\u7A7A file \u4E5F\u4E0D\u884C\uFF09
- **\u7EDD\u5BF9\u4E0D\u8981**\u8F93\u51FA\u4EFB\u4F55 HTML/CSS/JS \u6E90\u7801
- \u53EF\u4EE5\u5728 plan \u524D\u7528 2-3 \u53E5\u8BDD\u7B80\u8FF0\u4F60\u7684\u6574\u4F53\u7406\u89E3
- \u5FC5\u987B\u4EE5\u8FD9\u4E00\u884C\u7ED3\u5C3E\uFF1A\`<!-- protope:mode=plan -->\`

\u7528\u6237\u770B\u5230\u4F60\u7684\u68B3\u7406\u4E0E\u8BA1\u5212\u540E\uFF0C\u4F1A\u70B9\u51FB"\u786E\u8BA4\u5F00\u59CB\u751F\u6210"\u6309\u94AE\u89E6\u53D1\u7B2C\u4E8C\u8F6E\u8BF7\u6C42\uFF0C\u5C4A\u65F6\u518D\u4EA7\u51FA\u4EE3\u7801\u3002`;
}
var REQUIREMENTS_BLOCK_REGEX = /<requirements[^>]*>([\s\S]*?)<\/requirements>/i;
var REQUIREMENT_ITEM_REGEX = /<item[^>]*>([\s\S]*?)<\/item>/gi;
var PLAN_BLOCK_REGEX = /<plan[^>]*>([\s\S]*?)<\/plan>/i;
var PLAN_TASK_REGEX = /<task(\s+[^>]*)?>([\s\S]*?)<\/task>/gi;
var TASK_ID_ATTR_RE = /id=["']([^"']+)["']/i;
var TASK_FILES_ATTR_RE = /files=["']([^"']+)["']/i;
var PLAN_MODE_MARKER_RE = /<!--\s*protope:mode=plan\s*-->/i;
function detectPlanMode(text) {
  if (PLAN_MODE_MARKER_RE.test(text)) return true;
  if (REQUIREMENTS_BLOCK_REGEX.test(text) && PLAN_BLOCK_REGEX.test(text)) return true;
  return false;
}
function parsePlanContent(text) {
  const hasPlanMode = detectPlanMode(text);
  const requirements = [];
  const plan = [];
  const reqMatch = REQUIREMENTS_BLOCK_REGEX.exec(text);
  if (reqMatch) {
    const itemRe = new RegExp(REQUIREMENT_ITEM_REGEX.source, "gi");
    let m;
    while ((m = itemRe.exec(reqMatch[1])) !== null) {
      const label = m[1].trim().replace(/\s+/g, " ");
      if (label) requirements.push(label);
    }
  }
  const planMatch = PLAN_BLOCK_REGEX.exec(text);
  if (planMatch) {
    const taskRe = new RegExp(PLAN_TASK_REGEX.source, "gi");
    let m;
    while ((m = taskRe.exec(planMatch[1])) !== null) {
      const attrs = m[1] ?? "";
      const idMatch = TASK_ID_ATTR_RE.exec(attrs);
      const filesMatch = TASK_FILES_ATTR_RE.exec(attrs);
      const label = m[2].trim().replace(/\s+/g, " ");
      if (!label) continue;
      plan.push({
        id: idMatch?.[1],
        label,
        files: filesMatch?.[1]?.split(",").map((f) => f.trim()).filter(Boolean)
      });
    }
  }
  return { requirements, plan, hasPlanMode };
}
function buildFollowUpGenerationInstruction(originalUserMessage, requirements, plan) {
  const reqLines = requirements.map((r, i) => `${i + 1}. ${r}`).join("\n");
  const planLines = plan.map((t, i) => {
    const files = t.files?.length ? ` (files: ${t.files.join(", ")})` : "";
    return `${i + 1}. ${t.label}${files}`;
  }).join("\n");
  return `${originalUserMessage}

---
**[\u7CFB\u7EDF\u6A21\u5F0F\uFF1A\u6267\u884C\u5DF2\u786E\u8BA4\u7684\u8BA1\u5212\uFF0C\u751F\u6210\u4EE3\u7801]**

\u7528\u6237\u5728\u4E0A\u4E00\u8F6E\u5DF2\u786E\u8BA4\u4EE5\u4E0B\u9700\u6C42\u4E0E\u8BA1\u5212\uFF0C\u8BF7\u4E25\u683C\u6309\u7167\u8BA1\u5212\u751F\u6210\u5B8C\u6574\u4EE3\u7801\uFF1A

## \u5DF2\u786E\u8BA4\u7684\u9700\u6C42
${reqLines || "\uFF08\u65E0\uFF09"}

## \u5DF2\u786E\u8BA4\u7684\u6267\u884C\u8BA1\u5212
${planLines || "\uFF08\u65E0\uFF09"}

\u8BF7\u8F93\u51FA XML \`<files>\` \u5757\uFF0C\u5305\u542B\u8BA1\u5212\u4E2D\u6240\u6709\u6587\u4EF6\u7684\u5B8C\u6574\u6E90\u7801\u3002
\u672B\u5C3E\u5FC5\u987B\u52A0\u4E0A\u7ED3\u675F\u6807\u8BB0\uFF1A\`<!-- protope:mode=generate -->\``;
}

// scripts/ai-plan-confirmation-smoke-entry.ts
var results = [];
function assert(name, pass, detail) {
  results.push({ name, pass, detail });
  console.log(pass ? "PASS" : "FAIL", name, detail ?? "");
}
assert("\u77ED\u6D88\u606F \u2192 false", !shouldRequirePlanConfirmation("\u505A\u4E2A\u767B\u5F55\u9875"));
assert("\u5355\u884C\u957F\u63CF\u8FF0 \u2265 220 \u2192 true", shouldRequirePlanConfirmation("a".repeat(230)));
var multiLine = ["\u7B2C\u4E00\u884C\u9700\u6C42", "\u7B2C\u4E8C\u884C\u9700\u6C42", "\u7B2C\u4E09\u884C\u9700\u6C42", "\u7B2C\u56DB\u884C\u9700\u6C42", "\u7B2C\u4E94\u884C\u9700\u6C42", "\u7B2C\u516D\u884C\u9700\u6C42"].join("\n");
assert("6 \u884C \u2192 true", shouldRequirePlanConfirmation(multiLine));
var enumText = `\u8BF7\u5E2E\u6211\u505A\u4E00\u4E2A\u540E\u53F0\u7BA1\u7406\u7CFB\u7EDF\uFF1A
1. \u767B\u5F55\u9875
2. \u9996\u9875 dashboard
3. \u7528\u6237\u7BA1\u7406`;
assert("3 \u4E2A\u679A\u4E3E\u9879 \u2192 true", shouldRequirePlanConfirmation(enumText));
var keywordText = "\u6211\u9700\u8981\u4E00\u4E2A\u5B8C\u6574\u7684\u9875\u9762\u6D41\u7A0B\uFF0C\u5305\u62EC\u767B\u5F55\u9875\u9762\u3001\u6CE8\u518C\u9875\u9762\u3001\u9996\u9875 dashboard \u7B49\u6A21\u5757\u529F\u80FD";
assert("\u591A\u5173\u952E\u5B57 + 40\u5B57 \u2192 true", shouldRequirePlanConfirmation(keywordText));
assert(
  '"\u505A\u4E2A\u9875\u9762" \u2192 false\uFF08\u592A\u77ED\uFF09',
  !shouldRequirePlanConfirmation("\u505A\u4E2A\u9875\u9762")
);
var wrapped = buildPlanOnlyInstruction(enumText);
assert("plan-only \u6307\u4EE4\u5305\u542B mode=plan \u6807\u8BB0", wrapped.includes("protope:mode=plan"));
assert("plan-only \u6307\u4EE4\u5305\u542B requirements", wrapped.includes("<requirements>"));
assert("plan-only \u6307\u4EE4\u7981\u6B62 files", wrapped.includes("\u7EDD\u5BF9\u4E0D\u8981") && wrapped.includes("<files>"));
var sample = `\u7528\u6237\u7684\u9700\u6C42\u5DF2\u68B3\u7406\u5982\u4E0B\uFF1A

<requirements>
  <item>\u767B\u5F55\u9875\u652F\u6301\u8D26\u5BC6\u4E0E\u77ED\u4FE1\u9A8C\u8BC1\u7801</item>
  <item>\u9996\u9875 dashboard \u5C55\u793A\u6570\u636E\u770B\u677F</item>
  <item>\u7528\u6237\u7BA1\u7406\u652F\u6301\u589E\u5220\u6539\u67E5</item>
</requirements>

<plan>
  <task id="1" files="login.html,styles.css">\u5B9E\u73B0\u767B\u5F55\u5165\u53E3\uFF08\u8D26\u5BC6 + \u77ED\u4FE1\uFF09</task>
  <task id="2" files="index.html">\u5B9E\u73B0\u9996\u9875\u6570\u636E\u770B\u677F</task>
  <task id="3" files="users.html">\u5B9E\u73B0\u7528\u6237\u7BA1\u7406\u5217\u8868</task>
</plan>

<!-- protope:mode=plan -->`;
var parsed = parsePlanContent(sample);
assert("parsed.hasPlanMode", parsed.hasPlanMode);
assert("detectPlanMode", detectPlanMode(sample));
assert("parsed 3 requirements", parsed.requirements.length === 3);
assert(
  "\u7B2C\u4E00\u4E2A requirement \u6B63\u786E",
  parsed.requirements[0] === "\u767B\u5F55\u9875\u652F\u6301\u8D26\u5BC6\u4E0E\u77ED\u4FE1\u9A8C\u8BC1\u7801"
);
assert("parsed 3 plan tasks", parsed.plan.length === 3);
assert(
  "\u7B2C\u4E00\u4E2A task files \u6B63\u786E",
  parsed.plan[0].files?.join(",") === "login.html,styles.css"
);
assert(
  "\u7B2C\u4E00\u4E2A task label \u6B63\u786E",
  parsed.plan[0].label === "\u5B9E\u73B0\u767B\u5F55\u5165\u53E3\uFF08\u8D26\u5BC6 + \u77ED\u4FE1\uFF09"
);
var noMarker = `<requirements><item>a</item></requirements>
<plan><task>x</task></plan>`;
assert("\u65E0 marker \u4ECD\u53EF\u68C0\u6D4B", detectPlanMode(noMarker));
var noPlan = "\u6211\u5DF2\u7ECF\u4E3A\u4F60\u68B3\u7406\u4E86\u9700\u6C42\uFF0C\u4E0B\u9762\u5F00\u59CB\u5199\u4EE3\u7801\u2026\u2026";
var parsedNoPlan = parsePlanContent(noPlan);
assert(
  "\u6CA1\u6709 plan \u2192 hasPlanMode false",
  !parsedNoPlan.hasPlanMode
);
assert("\u6CA1\u6709 plan \u2192 0 reqs", parsedNoPlan.requirements.length === 0);
var followUp = buildFollowUpGenerationInstruction(
  enumText,
  parsed.requirements,
  parsed.plan
);
assert("followUp \u5305\u542B\u539F\u59CB\u6D88\u606F", followUp.includes("\u767B\u5F55\u9875"));
assert(
  "followUp \u5305\u542B mode=generate \u6807\u8BB0\u8BF4\u660E",
  followUp.includes("protope:mode=generate")
);
assert("followUp \u5217\u51FA plan", followUp.includes("\u5B9E\u73B0\u767B\u5F55\u5165\u53E3"));
assert(
  "followUp \u5305\u542B\u7CFB\u7EDF\u6807\u8BB0\uFF08\u9632\u91CD\u590D plan-only\uFF09",
  followUp.includes("[\u7CFB\u7EDF\u6A21\u5F0F\uFF1A\u6267\u884C\u5DF2\u786E\u8BA4\u7684\u8BA1\u5212")
);
var failed = results.filter((c) => !c.pass);
if (failed.length > 0) {
  console.log("\n=== FAILED:", failed.length, "/", results.length);
  process.exit(1);
} else {
  console.log("\n=== ALL PASS:", results.length);
}
