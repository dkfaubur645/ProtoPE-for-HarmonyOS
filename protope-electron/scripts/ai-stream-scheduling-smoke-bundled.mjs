// src/shared/ai/streamScheduling.ts
var APPLY_IMMEDIATE_MS = 0;
var APPLY_SHORT_MS = 250;
var APPLY_LONG_MS = 800;
var LARGE_FILE_THRESHOLD = 2e4;
function pickApplyDelay(ctx) {
  if (!ctx.hasFlushedOnce && ctx.closedFileCount >= 1) {
    return APPLY_IMMEDIATE_MS;
  }
  if (ctx.lastFlushMaxFileSize >= LARGE_FILE_THRESHOLD) {
    return APPLY_LONG_MS;
  }
  return APPLY_SHORT_MS;
}
function countClosedFileTags(buffer) {
  const matches = buffer.match(/<\/file>/gi);
  return matches ? matches.length : 0;
}
function isLikelyUnchanged(prev, next) {
  if (prev.length !== next.length) return false;
  if (prev === next) return true;
  const tail = 200;
  if (prev.length < tail) return prev === next;
  return prev.slice(-tail) === next.slice(-tail) && prev.slice(0, tail) === next.slice(0, tail);
}

// scripts/ai-stream-scheduling-smoke-entry.ts
var results = [];
function assert(name, pass, detail) {
  results.push({ name, pass, detail });
  console.log(pass ? "PASS" : "FAIL", name, detail ?? "");
}
assert(
  "\u9996\u6B21\u6709\u95ED\u5408 file \u2192 \u7ACB\u5373 flush",
  pickApplyDelay({
    closedFileCount: 1,
    bufferDeltaChars: 5e3,
    lastFlushMaxFileSize: 0,
    hasFlushedOnce: false
  }) === APPLY_IMMEDIATE_MS
);
assert(
  "\u5DF2 flush \u8FC7 + \u5C0F\u6587\u4EF6 \u2192 SHORT \u9632\u6296",
  pickApplyDelay({
    closedFileCount: 2,
    bufferDeltaChars: 200,
    lastFlushMaxFileSize: 5e3,
    hasFlushedOnce: true
  }) === APPLY_SHORT_MS
);
assert(
  "\u5DF2 flush \u8FC7 + \u5927\u6587\u4EF6 \u2192 LONG \u9632\u6296",
  pickApplyDelay({
    closedFileCount: 2,
    bufferDeltaChars: 200,
    lastFlushMaxFileSize: LARGE_FILE_THRESHOLD + 10,
    hasFlushedOnce: true
  }) === APPLY_LONG_MS
);
assert(
  "\u5C1A\u672A flush \u4E14\u5C1A\u65E0\u95ED\u5408 file \u2192 SHORT",
  pickApplyDelay({
    closedFileCount: 0,
    bufferDeltaChars: 100,
    lastFlushMaxFileSize: 0,
    hasFlushedOnce: false
  }) === APPLY_SHORT_MS
);
assert("\u65E0 </file> \u2192 0", countClosedFileTags('<file path="a">abc') === 0);
assert(
  "\u4E00\u4E2A </file> \u2192 1",
  countClosedFileTags('<file path="a">abc</file>') === 1
);
assert(
  "\u591A\u4E2A </file>",
  countClosedFileTags(
    '<file path="a">x</file><file path="b">y</file><file path="c">z</file>'
  ) === 3
);
assert(
  "\u5927\u5C0F\u5199\u65E0\u5173",
  countClosedFileTags('<FILE path="a">x</FILE>') === 1
);
assert("\u5B8C\u5168\u76F8\u540C \u2192 unchanged", isLikelyUnchanged("hello world", "hello world"));
assert("\u957F\u5EA6\u4E0D\u540C \u2192 changed", isLikelyUnchanged("hello", "hello!") === false);
assert(
  "\u957F\u5B57\u7B26\u4E32\u672B\u5C3E 200 \u5B57\u7B26\u76F8\u540C \u2192 unchanged",
  isLikelyUnchanged("x".repeat(500) + "tail", "x".repeat(500) + "tail")
);
assert(
  "\u957F\u5B57\u7B26\u4E32\u672B\u5C3E\u4E0D\u540C \u2192 changed",
  isLikelyUnchanged("x".repeat(500) + "tail", "x".repeat(500) + "TAIL") === false
);
assert("\u7A7A\u5B57\u7B26\u4E32 \u2192 unchanged", isLikelyUnchanged("", ""));
var failed = results.filter((r) => !r.pass);
console.log(`
${results.length - failed.length}/${results.length} passed`);
if (failed.length > 0) {
  console.error("FAILURES:", failed);
  process.exit(1);
}
