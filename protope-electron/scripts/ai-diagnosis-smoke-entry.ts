import {
  diagnoseGenerationOutcome,
  formatDiagnosisForSummary
} from '@shared/ai/diagnosis'

type Case = { name: string; pass: boolean; detail?: string }
const results: Case[] = []
function assert(name: string, pass: boolean, detail?: string) {
  results.push({ name, pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, detail ?? '')
}

// answer-only 模式
const dAnswer = diagnoseGenerationOutcome({
  parsedFileCount: 0,
  normalizedFileCount: 0,
  changedFileCount: 0,
  writtenPathCount: 0,
  existingIndexHtml: true,
  isAnswerOnly: true,
  writePermissionDenied: false
})
assert('answer-only → success', dAnswer.ok && dAnswer.code === 'answer_only')
assert('answer-only → no tail', formatDiagnosisForSummary(dAnswer) === '')

// 权限拒绝
const dDenied = diagnoseGenerationOutcome({
  parsedFileCount: 3,
  normalizedFileCount: 3,
  changedFileCount: 3,
  writtenPathCount: 0,
  existingIndexHtml: true,
  isAnswerOnly: false,
  writePermissionDenied: true
})
assert('permission denied → error', !dDenied.ok && dDenied.code === 'permission_denied')

// 解析 0 文件
const dParsedZero = diagnoseGenerationOutcome({
  parsedFileCount: 0,
  normalizedFileCount: 0,
  changedFileCount: 0,
  writtenPathCount: 0,
  existingIndexHtml: true,
  isAnswerOnly: false,
  writePermissionDenied: false
})
assert('parsed 0 → parsed_zero', dParsedZero.code === 'parsed_zero')
assert(
  'parsed_zero tail contains suggestion',
  formatDiagnosisForSummary(dParsedZero).includes('点击重新生成')
)

// normalize 后变 0
const dNormZero = diagnoseGenerationOutcome({
  parsedFileCount: 2,
  normalizedFileCount: 0,
  changedFileCount: 0,
  writtenPathCount: 0,
  existingIndexHtml: true,
  isAnswerOnly: false,
  writePermissionDenied: false
})
assert('normalize → 0', dNormZero.code === 'normalized_to_zero')

// 内容无变化（写盘 0 但 normalize 后非 0）
const dNoChange = diagnoseGenerationOutcome({
  parsedFileCount: 2,
  normalizedFileCount: 2,
  changedFileCount: 0,
  writtenPathCount: 0,
  existingIndexHtml: true,
  isAnswerOnly: false,
  writePermissionDenied: false
})
assert('no content change → warning', dNoChange.code === 'no_content_change')

// 写盘返回 0（changed > 0 但 written 0）
const dWriteZero = diagnoseGenerationOutcome({
  parsedFileCount: 2,
  normalizedFileCount: 2,
  changedFileCount: 2,
  writtenPathCount: 0,
  existingIndexHtml: true,
  isAnswerOnly: false,
  writePermissionDenied: false
})
assert('write 0 → write_returned_zero', dWriteZero.code === 'write_returned_zero')

// 部分写入
const dPartial = diagnoseGenerationOutcome({
  parsedFileCount: 3,
  normalizedFileCount: 3,
  changedFileCount: 3,
  writtenPathCount: 2,
  existingIndexHtml: true,
  isAnswerOnly: false,
  writePermissionDenied: false
})
assert('partial write → warning', dPartial.ok && dPartial.code === 'partial_write')

// 没有 index.html
const dNoIndex = diagnoseGenerationOutcome({
  parsedFileCount: 1,
  normalizedFileCount: 1,
  changedFileCount: 1,
  writtenPathCount: 1,
  existingIndexHtml: false,
  isAnswerOnly: false,
  writePermissionDenied: false
})
assert('no index.html → warning', dNoIndex.ok && dNoIndex.code === 'index_html_missing')

// 成功
const dOk = diagnoseGenerationOutcome({
  parsedFileCount: 2,
  normalizedFileCount: 2,
  changedFileCount: 2,
  writtenPathCount: 2,
  existingIndexHtml: true,
  isAnswerOnly: false,
  writePermissionDenied: false
})
assert('success', dOk.ok && dOk.code === 'success')
assert('success tail empty', formatDiagnosisForSummary(dOk) === '')

const failed = results.filter((c) => !c.pass)
if (failed.length > 0) {
  console.log('\n=== FAILED:', failed.length, '/', results.length)
  process.exit(1)
} else {
  console.log('\n=== ALL PASS:', results.length)
}
