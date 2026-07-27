import {
  pickApplyDelay,
  countClosedFileTags,
  isLikelyUnchanged,
  APPLY_IMMEDIATE_MS,
  APPLY_SHORT_MS,
  APPLY_LONG_MS,
  LARGE_FILE_THRESHOLD
} from '@shared/ai/streamScheduling'

type Case = { name: string; pass: boolean; detail?: string }
const results: Case[] = []
function assert(name: string, pass: boolean, detail?: string) {
  results.push({ name, pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, detail ?? '')
}

// ---------- pickApplyDelay ----------
assert(
  '首次有闭合 file → 立即 flush',
  pickApplyDelay({
    closedFileCount: 1,
    bufferDeltaChars: 5000,
    lastFlushMaxFileSize: 0,
    hasFlushedOnce: false
  }) === APPLY_IMMEDIATE_MS
)

assert(
  '已 flush 过 + 小文件 → SHORT 防抖',
  pickApplyDelay({
    closedFileCount: 2,
    bufferDeltaChars: 200,
    lastFlushMaxFileSize: 5000,
    hasFlushedOnce: true
  }) === APPLY_SHORT_MS
)

assert(
  '已 flush 过 + 大文件 → LONG 防抖',
  pickApplyDelay({
    closedFileCount: 2,
    bufferDeltaChars: 200,
    lastFlushMaxFileSize: LARGE_FILE_THRESHOLD + 10,
    hasFlushedOnce: true
  }) === APPLY_LONG_MS
)

assert(
  '尚未 flush 且尚无闭合 file → SHORT',
  pickApplyDelay({
    closedFileCount: 0,
    bufferDeltaChars: 100,
    lastFlushMaxFileSize: 0,
    hasFlushedOnce: false
  }) === APPLY_SHORT_MS
)

// ---------- countClosedFileTags ----------
assert('无 </file> → 0', countClosedFileTags('<file path="a">abc') === 0)
assert(
  '一个 </file> → 1',
  countClosedFileTags('<file path="a">abc</file>') === 1
)
assert(
  '多个 </file>',
  countClosedFileTags(
    '<file path="a">x</file><file path="b">y</file><file path="c">z</file>'
  ) === 3
)
assert(
  '大小写无关',
  countClosedFileTags('<FILE path="a">x</FILE>') === 1
)

// ---------- isLikelyUnchanged ----------
assert('完全相同 → unchanged', isLikelyUnchanged('hello world', 'hello world'))
assert('长度不同 → changed', isLikelyUnchanged('hello', 'hello!') === false)
assert(
  '长字符串末尾 200 字符相同 → unchanged',
  isLikelyUnchanged('x'.repeat(500) + 'tail', 'x'.repeat(500) + 'tail')
)
assert(
  '长字符串末尾不同 → changed',
  isLikelyUnchanged('x'.repeat(500) + 'tail', 'x'.repeat(500) + 'TAIL') === false
)
assert('空字符串 → unchanged', isLikelyUnchanged('', ''))

const failed = results.filter((r) => !r.pass)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
if (failed.length > 0) {
  console.error('FAILURES:', failed)
  process.exit(1)
}
