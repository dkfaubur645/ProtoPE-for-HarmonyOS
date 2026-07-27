/**
 * Patch 11 — 生成流程诊断
 *
 * 解决"AI 分析/思考/生成/写入都显示完成，但实际项目文件没改"的静默失败问题。
 * 在生成流程结束时调用 `diagnoseGenerationOutcome`，根据各阶段的实际数量
 * 给出 user-facing 的原因 + 建议。
 */

export type GenerationDiagnosisLevel = 'success' | 'warning' | 'error'

export type GenerationDiagnosisCode =
  | 'success'
  | 'answer_only'
  | 'parsed_zero'
  | 'normalized_to_zero'
  | 'no_content_change'
  | 'write_returned_zero'
  | 'partial_write'
  | 'permission_denied'
  | 'index_html_missing'

export interface GenerationDiagnosis {
  ok: boolean
  level: GenerationDiagnosisLevel
  code: GenerationDiagnosisCode
  reason: string
  suggestion: string
}

export interface GenerationDiagnosisInput {
  /** 解析 XML 得到的文件数 */
  parsedFileCount: number
  /** normalize 到 canonical 之后的文件数 */
  normalizedFileCount: number
  /** 与磁盘内容比对后实际"有变化"的文件数（写之前） */
  changedFileCount: number
  /** writeFiles 实际写盘成功的文件数 */
  writtenPathCount: number
  /** 项目此次是否包含 HTML 入口（写盘后） */
  existingIndexHtml: boolean
  /** 是否被识别为 answer-only 模式 */
  isAnswerOnly: boolean
  /** 用户/系统是否拒绝了写入权限 */
  writePermissionDenied: boolean
}

/**
 * 根据各阶段统计输出诊断结论。规则按"最先匹配优先"。
 */
export function diagnoseGenerationOutcome(input: GenerationDiagnosisInput): GenerationDiagnosis {
  if (input.isAnswerOnly) {
    return {
      ok: true,
      level: 'success',
      code: 'answer_only',
      reason: '本次为回答模式，无需修改项目文件。',
      suggestion: ''
    }
  }

  if (input.writePermissionDenied) {
    return {
      ok: false,
      level: 'error',
      code: 'permission_denied',
      reason: '已拒绝写入权限，文件未保存到项目。',
      suggestion: '请在系统弹窗中授予 ProtoPE 写入项目目录的权限，或将项目移动到非保护目录后重试。'
    }
  }

  if (input.parsedFileCount === 0) {
    return {
      ok: false,
      level: 'error',
      code: 'parsed_zero',
      reason: 'AI 回复中未解析到任何 <file> 块。',
      suggestion: '可能是模型只在"思考过程"里写代码、或 XML 格式不正确。可点击重新生成，或在输入框补充"请用 <files> 完整返回"。'
    }
  }

  if (input.normalizedFileCount === 0) {
    return {
      ok: false,
      level: 'error',
      code: 'normalized_to_zero',
      reason: `AI 生成了 ${input.parsedFileCount} 个文件，但归一化后剩 0 个（路径全部不符合白名单）。`,
      suggestion: '检查文件路径是否包含 protected 目录（node_modules / src / .git 等）或未允许的扩展名。'
    }
  }

  if (input.writtenPathCount === 0 && input.changedFileCount === 0) {
    return {
      ok: false,
      level: 'warning',
      code: 'no_content_change',
      reason: `AI 生成的 ${input.normalizedFileCount} 个文件与现有内容完全一致，未触发写入。`,
      suggestion: '若你希望强制覆盖，请明确告知改动点（例如"把按钮颜色换成蓝色"），或先在输入框描述具体差异。'
    }
  }

  if (input.writtenPathCount === 0) {
    return {
      ok: false,
      level: 'error',
      code: 'write_returned_zero',
      reason: `准备写入 ${input.normalizedFileCount} 个文件，但磁盘写入返回 0 个。`,
      suggestion: '可能是路径冲突或文件系统权限问题。请检查项目目录可写，或重启 ProtoPE 后重试。'
    }
  }

  if (input.writtenPathCount < input.normalizedFileCount) {
    return {
      ok: true,
      level: 'warning',
      code: 'partial_write',
      reason: `部分文件未写入：计划 ${input.normalizedFileCount} 个，实际写入 ${input.writtenPathCount} 个。`,
      suggestion: '可在控制台或步骤详情中查看失败文件，针对性重新生成。'
    }
  }

  if (!input.existingIndexHtml) {
    return {
      ok: true,
      level: 'warning',
      code: 'index_html_missing',
      reason: `已写入 ${input.writtenPathCount} 个文件，但项目尚无 index.html 入口。`,
      suggestion: '请让 AI 至少生成一个 index.html，或在资源管理器手动创建入口页。'
    }
  }

  return {
    ok: true,
    level: 'success',
    code: 'success',
    reason: `已成功写入 ${input.writtenPathCount} 个文件。`,
    suggestion: ''
  }
}

/** 将诊断结果格式化为追加在 summary 末尾的文本（仅在非 success 时返回非空）。 */
export function formatDiagnosisForSummary(diagnosis: GenerationDiagnosis): string {
  if (diagnosis.code === 'success' || diagnosis.code === 'answer_only') return ''

  const icon = diagnosis.level === 'error' ? '⚠️' : 'ℹ️'
  const parts = [`${icon} ${diagnosis.reason}`]
  if (diagnosis.suggestion) parts.push(diagnosis.suggestion)
  return parts.join('\n')
}
