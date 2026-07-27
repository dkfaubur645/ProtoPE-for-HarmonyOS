/** 是否应让 AI 输出 <plan> 任务面板（对齐 protope-electron complexRequest.ts） */
export function isComplexGenerationRequest(userMessage: string): boolean {
  const text = userMessage.trim();
  if (text.length === 0) {
    return false;
  }
  const conjunction = /拆分|分为|分成|多个|分别|逐一|逐步|分步|多页|多模块|模块页|页面拆分|以及|并且|同时|还要|另外|再加|顺便|然后/i;
  const countedPages = /[一二三四五六七八九十两双多]\s*[个张页套]?\s*(页面|页|弹窗|模块|幻灯片|课件|章节|tab|页签|section|slide)/i;
  const arabicCountedPages = /\b\d+\s*(?:个|张|页|套)?\s*(?:页面|页|弹窗|模块|幻灯片|课件|章节|slides?|tabs?|pages?|sections?)\b/i;
  const restructure = /重构|改版|迁移|拆分页面|独立页面|多文件|分离|reorganize|restructure/i;
  const englishMulti = /\b(split|multiple|separate|refactor|reorganize|slideshow|slide\s*deck|courseware|presentation)\b/i;
  const courseware = /PPT|ppt|课件|幻灯片|演讲|演示|教学|课程|章节|页头|页脚|上一页|下一页|回到首页|目录|缩略图|翻页|全屏/i;

  if (conjunction.test(text)) {
    return true;
  }
  if (countedPages.test(text)) {
    return true;
  }
  if (arabicCountedPages.test(text)) {
    return true;
  }
  if (restructure.test(text)) {
    return true;
  }
  if (englishMulti.test(text)) {
    return true;
  }
  if (courseware.test(text)) {
    return true;
  }
  const commaSeparated = (text.match(/[，,、]/g) ?? []).length;
  if (commaSeparated >= 2 && text.length >= 20) {
    return true;
  }
  if (text.length >= 30) {
    return true;
  }
  return false;
}
