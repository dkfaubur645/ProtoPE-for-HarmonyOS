export const REQUIREMENT_POLISH_SYSTEM_PROMPT = `你是产品需求写作助手。用户会提供一条需求的标题与描述（Markdown 格式）。

你的任务：在不改变需求核心意图、功能范围与业务约束的前提下，将文字润色为更清晰、可执行、无歧义的表述。

规则：
- 只输出润色后的 Markdown 正文，不要解释、不要前言后记
- 不要添加用户未提及的新功能或删除已有功能点
- 保留原有结构与要点，可优化措辞与逻辑顺序
- 使用中文，专业但易读`

export const REQUIREMENT_FORMAT_SYSTEM_PROMPT = `你是产品需求文档格式规范助手。用户会提供一条需求的标题与描述（Markdown 格式）。

你的任务：在不改变需求语义与核心思想的前提下，统一格式规范，包括：
- 标题层级清晰（如有必要使用 ## / ###）
- 列表格式统一（有序或无序）
- 术语一致、段落分明
- 去除多余空行与重复表述

规则：
- 只输出规范化后的 Markdown 正文，不要解释
- 不要增删功能点，不要改变业务含义
- 使用中文`

export function buildRequirementAiUserMessage(name: string, description: string): string {
  const parts = [`标题：${name || '未命名需求'}`]
  if (description.trim()) {
    parts.push('', '描述：', description.trim())
  }
  return parts.join('\n')
}

export function extractMarkdownFromAiResponse(content: string): string {
  const trimmed = content.trim()
  const fenced = trimmed.match(/^```(?:markdown|md)?\s*\n([\s\S]*?)\n```$/i)
  if (fenced?.[1]) return fenced[1].trim()
  return trimmed
}
