// src/shared/ai/diagnosis.ts
function diagnoseGenerationOutcome(input) {
  if (input.isAnswerOnly) {
    return {
      ok: true,
      level: "success",
      code: "answer_only",
      reason: "\u672C\u6B21\u4E3A\u56DE\u7B54\u6A21\u5F0F\uFF0C\u65E0\u9700\u4FEE\u6539\u9879\u76EE\u6587\u4EF6\u3002",
      suggestion: ""
    };
  }
  if (input.writePermissionDenied) {
    return {
      ok: false,
      level: "error",
      code: "permission_denied",
      reason: "\u5DF2\u62D2\u7EDD\u5199\u5165\u6743\u9650\uFF0C\u6587\u4EF6\u672A\u4FDD\u5B58\u5230\u9879\u76EE\u3002",
      suggestion: "\u8BF7\u5728\u7CFB\u7EDF\u5F39\u7A97\u4E2D\u6388\u4E88 ProtoPE \u5199\u5165\u9879\u76EE\u76EE\u5F55\u7684\u6743\u9650\uFF0C\u6216\u5C06\u9879\u76EE\u79FB\u52A8\u5230\u975E\u4FDD\u62A4\u76EE\u5F55\u540E\u91CD\u8BD5\u3002"
    };
  }
  if (input.parsedFileCount === 0) {
    return {
      ok: false,
      level: "error",
      code: "parsed_zero",
      reason: "AI \u56DE\u590D\u4E2D\u672A\u89E3\u6790\u5230\u4EFB\u4F55 <file> \u5757\u3002",
      suggestion: '\u53EF\u80FD\u662F\u6A21\u578B\u53EA\u5728"\u601D\u8003\u8FC7\u7A0B"\u91CC\u5199\u4EE3\u7801\u3001\u6216 XML \u683C\u5F0F\u4E0D\u6B63\u786E\u3002\u53EF\u70B9\u51FB\u91CD\u65B0\u751F\u6210\uFF0C\u6216\u5728\u8F93\u5165\u6846\u8865\u5145"\u8BF7\u7528 <files> \u5B8C\u6574\u8FD4\u56DE"\u3002'
    };
  }
  if (input.normalizedFileCount === 0) {
    return {
      ok: false,
      level: "error",
      code: "normalized_to_zero",
      reason: `AI \u751F\u6210\u4E86 ${input.parsedFileCount} \u4E2A\u6587\u4EF6\uFF0C\u4F46\u5F52\u4E00\u5316\u540E\u5269 0 \u4E2A\uFF08\u8DEF\u5F84\u5168\u90E8\u4E0D\u7B26\u5408\u767D\u540D\u5355\uFF09\u3002`,
      suggestion: "\u68C0\u67E5\u6587\u4EF6\u8DEF\u5F84\u662F\u5426\u5305\u542B protected \u76EE\u5F55\uFF08node_modules / src / .git \u7B49\uFF09\u6216\u672A\u5141\u8BB8\u7684\u6269\u5C55\u540D\u3002"
    };
  }
  if (input.writtenPathCount === 0 && input.changedFileCount === 0) {
    return {
      ok: false,
      level: "warning",
      code: "no_content_change",
      reason: `AI \u751F\u6210\u7684 ${input.normalizedFileCount} \u4E2A\u6587\u4EF6\u4E0E\u73B0\u6709\u5185\u5BB9\u5B8C\u5168\u4E00\u81F4\uFF0C\u672A\u89E6\u53D1\u5199\u5165\u3002`,
      suggestion: '\u82E5\u4F60\u5E0C\u671B\u5F3A\u5236\u8986\u76D6\uFF0C\u8BF7\u660E\u786E\u544A\u77E5\u6539\u52A8\u70B9\uFF08\u4F8B\u5982"\u628A\u6309\u94AE\u989C\u8272\u6362\u6210\u84DD\u8272"\uFF09\uFF0C\u6216\u5148\u5728\u8F93\u5165\u6846\u63CF\u8FF0\u5177\u4F53\u5DEE\u5F02\u3002'
    };
  }
  if (input.writtenPathCount === 0) {
    return {
      ok: false,
      level: "error",
      code: "write_returned_zero",
      reason: `\u51C6\u5907\u5199\u5165 ${input.normalizedFileCount} \u4E2A\u6587\u4EF6\uFF0C\u4F46\u78C1\u76D8\u5199\u5165\u8FD4\u56DE 0 \u4E2A\u3002`,
      suggestion: "\u53EF\u80FD\u662F\u8DEF\u5F84\u51B2\u7A81\u6216\u6587\u4EF6\u7CFB\u7EDF\u6743\u9650\u95EE\u9898\u3002\u8BF7\u68C0\u67E5\u9879\u76EE\u76EE\u5F55\u53EF\u5199\uFF0C\u6216\u91CD\u542F ProtoPE \u540E\u91CD\u8BD5\u3002"
    };
  }
  if (input.writtenPathCount < input.normalizedFileCount) {
    return {
      ok: true,
      level: "warning",
      code: "partial_write",
      reason: `\u90E8\u5206\u6587\u4EF6\u672A\u5199\u5165\uFF1A\u8BA1\u5212 ${input.normalizedFileCount} \u4E2A\uFF0C\u5B9E\u9645\u5199\u5165 ${input.writtenPathCount} \u4E2A\u3002`,
      suggestion: "\u53EF\u5728\u63A7\u5236\u53F0\u6216\u6B65\u9AA4\u8BE6\u60C5\u4E2D\u67E5\u770B\u5931\u8D25\u6587\u4EF6\uFF0C\u9488\u5BF9\u6027\u91CD\u65B0\u751F\u6210\u3002"
    };
  }
  if (!input.existingIndexHtml) {
    return {
      ok: true,
      level: "warning",
      code: "index_html_missing",
      reason: `\u5DF2\u5199\u5165 ${input.writtenPathCount} \u4E2A\u6587\u4EF6\uFF0C\u4F46\u9879\u76EE\u5C1A\u65E0 index.html \u5165\u53E3\u3002`,
      suggestion: "\u8BF7\u8BA9 AI \u81F3\u5C11\u751F\u6210\u4E00\u4E2A index.html\uFF0C\u6216\u5728\u8D44\u6E90\u7BA1\u7406\u5668\u624B\u52A8\u521B\u5EFA\u5165\u53E3\u9875\u3002"
    };
  }
  return {
    ok: true,
    level: "success",
    code: "success",
    reason: `\u5DF2\u6210\u529F\u5199\u5165 ${input.writtenPathCount} \u4E2A\u6587\u4EF6\u3002`,
    suggestion: ""
  };
}
function formatDiagnosisForSummary(diagnosis) {
  if (diagnosis.code === "success" || diagnosis.code === "answer_only") return "";
  const icon = diagnosis.level === "error" ? "\u26A0\uFE0F" : "\u2139\uFE0F";
  const parts = [`${icon} ${diagnosis.reason}`];
  if (diagnosis.suggestion) parts.push(diagnosis.suggestion);
  return parts.join("\n");
}

// scripts/ai-diagnosis-smoke-entry.ts
var results = [];
function assert(name, pass, detail) {
  results.push({ name, pass, detail });
  console.log(pass ? "PASS" : "FAIL", name, detail ?? "");
}
var dAnswer = diagnoseGenerationOutcome({
  parsedFileCount: 0,
  normalizedFileCount: 0,
  changedFileCount: 0,
  writtenPathCount: 0,
  existingIndexHtml: true,
  isAnswerOnly: true,
  writePermissionDenied: false
});
assert("answer-only \u2192 success", dAnswer.ok && dAnswer.code === "answer_only");
assert("answer-only \u2192 no tail", formatDiagnosisForSummary(dAnswer) === "");
var dDenied = diagnoseGenerationOutcome({
  parsedFileCount: 3,
  normalizedFileCount: 3,
  changedFileCount: 3,
  writtenPathCount: 0,
  existingIndexHtml: true,
  isAnswerOnly: false,
  writePermissionDenied: true
});
assert("permission denied \u2192 error", !dDenied.ok && dDenied.code === "permission_denied");
var dParsedZero = diagnoseGenerationOutcome({
  parsedFileCount: 0,
  normalizedFileCount: 0,
  changedFileCount: 0,
  writtenPathCount: 0,
  existingIndexHtml: true,
  isAnswerOnly: false,
  writePermissionDenied: false
});
assert("parsed 0 \u2192 parsed_zero", dParsedZero.code === "parsed_zero");
assert(
  "parsed_zero tail contains suggestion",
  formatDiagnosisForSummary(dParsedZero).includes("\u70B9\u51FB\u91CD\u65B0\u751F\u6210")
);
var dNormZero = diagnoseGenerationOutcome({
  parsedFileCount: 2,
  normalizedFileCount: 0,
  changedFileCount: 0,
  writtenPathCount: 0,
  existingIndexHtml: true,
  isAnswerOnly: false,
  writePermissionDenied: false
});
assert("normalize \u2192 0", dNormZero.code === "normalized_to_zero");
var dNoChange = diagnoseGenerationOutcome({
  parsedFileCount: 2,
  normalizedFileCount: 2,
  changedFileCount: 0,
  writtenPathCount: 0,
  existingIndexHtml: true,
  isAnswerOnly: false,
  writePermissionDenied: false
});
assert("no content change \u2192 warning", dNoChange.code === "no_content_change");
var dWriteZero = diagnoseGenerationOutcome({
  parsedFileCount: 2,
  normalizedFileCount: 2,
  changedFileCount: 2,
  writtenPathCount: 0,
  existingIndexHtml: true,
  isAnswerOnly: false,
  writePermissionDenied: false
});
assert("write 0 \u2192 write_returned_zero", dWriteZero.code === "write_returned_zero");
var dPartial = diagnoseGenerationOutcome({
  parsedFileCount: 3,
  normalizedFileCount: 3,
  changedFileCount: 3,
  writtenPathCount: 2,
  existingIndexHtml: true,
  isAnswerOnly: false,
  writePermissionDenied: false
});
assert("partial write \u2192 warning", dPartial.ok && dPartial.code === "partial_write");
var dNoIndex = diagnoseGenerationOutcome({
  parsedFileCount: 1,
  normalizedFileCount: 1,
  changedFileCount: 1,
  writtenPathCount: 1,
  existingIndexHtml: false,
  isAnswerOnly: false,
  writePermissionDenied: false
});
assert("no index.html \u2192 warning", dNoIndex.ok && dNoIndex.code === "index_html_missing");
var dOk = diagnoseGenerationOutcome({
  parsedFileCount: 2,
  normalizedFileCount: 2,
  changedFileCount: 2,
  writtenPathCount: 2,
  existingIndexHtml: true,
  isAnswerOnly: false,
  writePermissionDenied: false
});
assert("success", dOk.ok && dOk.code === "success");
assert("success tail empty", formatDiagnosisForSummary(dOk) === "");
var failed = results.filter((c) => !c.pass);
if (failed.length > 0) {
  console.log("\n=== FAILED:", failed.length, "/", results.length);
  process.exit(1);
} else {
  console.log("\n=== ALL PASS:", results.length);
}
