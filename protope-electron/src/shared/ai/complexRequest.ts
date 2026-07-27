/**
 * 是否应该让 AI 输出 <plan> 任务面板。
 *
 * 触发条件（OR）：
 * 1. 出现「拆分/分为/分成/多个/同时/并且/还要/再加/顺便」等并列/分步关键词
 * 2. 出现「页面/页/弹窗/模块」+ 数量词（如 "三个页面"、"两个模块"）
 * 3. 出现「拆分页面/独立页面/多页/多模块/重构/迁移/改版」等结构调整词
 * 4. 用户消息 ≥ 30 字（长描述大概率多步）
 * 5. 显式英文 multi-step 信号 (split/multiple/refactor/separate)
 * 6. 出现 PPT/课件/幻灯片/演讲/演示/翻页/缩略图等课件结构信号
 *
 * 旧实现的"< 12 字直接 false"被移除：例如 "再加个登录页和注册页" 9 字也是复杂请求。
 */
export function isComplexGenerationRequest(userMessage: string): boolean {
  const text = userMessage.trim()
  if (text.length === 0) return false

  // 1. 并列/分步关键词
  const conjunction = /拆分|分为|分成|多个|分别|逐一|逐步|分步|多页|多模块|模块页|页面拆分|以及|并且|同时|还要|另外|再加|顺便|然后/i

  // 2. 数量词 + 页面/模块/幻灯片
  const countedPages = /[一二三四五六七八九十两双多]\s*[个张页套]?\s*(页面|页|弹窗|模块|幻灯片|课件|章节|tab|页签|section|slide)/i
  const arabicCountedPages = /\b\d+\s*(?:个|张|页|套)?\s*(?:页面|页|弹窗|模块|幻灯片|课件|章节|slides?|tabs?|pages?|sections?)\b/i

  // 3. 结构调整词
  const restructure = /重构|改版|迁移|拆分页面|独立页面|多文件|分离|reorganize|restructure/i

  // 4. 英文多步信号
  const englishMulti = /\b(split|multiple|separate|refactor|reorganize|slideshow|slide\s*deck|courseware|presentation)\b/i

  // 5. 课件结构信号
  const courseware = /PPT|ppt|课件|幻灯片|演讲|演示|教学|课程|章节|页头|页脚|上一页|下一页|回到首页|目录|缩略图|翻页|全屏/i

  if (conjunction.test(text)) return true
  if (countedPages.test(text)) return true
  if (arabicCountedPages.test(text)) return true
  if (restructure.test(text)) return true
  if (englishMulti.test(text)) return true
  if (courseware.test(text)) return true

  // 5. 列表型描述（多个逗号/顿号分隔的短语）
  const commaSeparated = (text.match(/[，,、]/g) ?? []).length
  if (commaSeparated >= 2 && text.length >= 20) return true

  // 6. 长描述兜底
  if ([...text].length >= 30) return true

  return false
}
