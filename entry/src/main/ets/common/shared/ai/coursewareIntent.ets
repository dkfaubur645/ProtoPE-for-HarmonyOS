/** 课件 / PPT / 演示文稿意图识别与生成约束 */
import { ParsedFileEntry } from '../../../model/ChatTypes';
import { normalizeRelativePath } from '../fileRules';

const COURSEWARE_PATTERN: RegExp =
  /PPT|ppt|课件|幻灯片|演讲|演示文稿|演示文件|演示|教学|课程|章节|上一页|下一页|回到首页|首页|目录|缩略图|翻页|slide|slides|presentation|deck/i;

const SLIDE_HTML_PATH_PATTERN: RegExp =
  /(?:^|\/)(?:slide|slides|page|pages|deck|section|chapter)[-_]?\d+|(?:^|\/)index\.html$/i;

export function isCoursewareRequest(userRequest: string): boolean {
  return COURSEWARE_PATTERN.test(userRequest.trim());
}

export function buildCoursewareGenerationRule(): string {
  return `

### 课件 / PPT / 演示文稿强制规则（最高优先级）
- 每一页幻灯片必须是**独立 .html 文件**（如 index.html、slide-02.html、slides/03-topic.html），禁止在一个 HTML 内嵌套多个 <section class="slide"> 或 display:none 切页
- 至少输出 3 个 HTML：index.html（封面/首页）、outline.html 或 toc.html（目录页）、以及若干内容页 slide-02.html…
- 页面间必须用真实相对链接互链：<a href="slide-02.html">、<a href="outline.html">、<a href="index.html">，禁止仅用 JS 切换 DOM 代替跳转
- 每个内容页页脚必须固定包含可点击导航：**目录**（链到 outline.html/toc.html）、**首页**（链到 index.html）、**上一页**、**下一页**（链到相邻 slide 的 .html），并显示页码
- styles.css 必须使用**演示级大字号**：body 基础字号 ≥ 18px；主标题 h1 ≥ 40px；副标题 h2 ≥ 30px；正文/要点 ≥ 20px；页脚导航按钮字号 ≥ 16px；行高 1.45–1.6，保证投屏/预览易读
- **全屏铺满，禁止二层缩窄容器**：课件内容必须直接铺满视口（100vw × 100vh），充分利用屏幕宽度；禁止添加 deck-container、slide-wrapper、presentation-frame、aspect-ratio 画布、max-width 居中卡片等二层外壳来缩小课件区域；禁止 transform: scale 整体缩放；主内容区宽度必须为 100%
- styles.css 必须包含 .deck-page / .deck-footer / .deck-nav / .deck-title 等选择器；script.js 可为键盘快捷键（ArrowLeft/ArrowRight/Home）补充 location.href 跳转到相邻 .html，但翻页主路径必须是 <a href>
- 禁止 setInterval/requestAnimationFrame 周期性重置页面或滚动位置`;
}

export const COURSEWARE_SYSTEM_RULES: string = `## 课件 / PPT / 演示文稿布局规则（关键）
当用户需求属于 PPT、课件、演示文稿、演示文件、幻灯片时，必须遵守：
- **多 HTML 分页**：每页一个独立 .html，用真实 href 互链；禁止单文件多 slide 嵌套
- **大字号演示排版**：body ≥ 18px，标题 ≥ 40px，正文要点 ≥ 20px，适合观看与演示
- **固定导航栏**：每页页脚含目录、首页、上一页、下一页，全部使用 <a href="xxx.html"> 可点击跳转
- **全屏布局**：禁止 deck-container / slide-wrapper / presentation-frame 等二层容器缩窄课件；内容区 width:100%、min-height:100vh，不用 max-width 限宽
- index.html 为封面/入口；outline.html（或 toc.html）为目录；内容页命名 slide-02.html、slide-03.html 等
- 共享 styles.css + script.js；禁止内联 CSS/JS；禁止 emoji 作正式图标`;

export function countCoursewareHtmlPages(files: ParsedFileEntry[]): number {
  let count = 0;
  for (let i = 0; i < files.length; i++) {
    const path = normalizeRelativePath(files[i].relativePath).toLowerCase();
    if (path.endsWith('.html') || path.endsWith('.htm')) {
      count++;
    }
  }
  return count;
}

export function isMultiPageCoursewareSet(files: ParsedFileEntry[]): boolean {
  return countCoursewareHtmlPages(files) >= 2;
}

export function looksLikeSlideHtmlPath(relativePath: string): boolean {
  const path = normalizeRelativePath(relativePath).toLowerCase();
  if (!path.endsWith('.html') && !path.endsWith('.htm')) {
    return false;
  }
  if (path === 'index.html' || path === 'outline.html' || path === 'toc.html') {
    return true;
  }
  return SLIDE_HTML_PATH_PATTERN.test(path);
}

export function buildCoursewarePresentationStyles(): string {
  return `html, body {
  margin: 0;
  width: 100%;
  max-width: none;
  min-height: 100vh;
  overflow-x: hidden;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  font-size: 18px;
  line-height: 1.55;
  background: #0f172a;
  color: #f8fafc;
}

.deck-page, .slide-page, main.presentation, main, .page {
  box-sizing: border-box;
  width: 100%;
  max-width: none;
  min-height: 100vh;
  margin: 0;
  padding: 48px 56px 120px;
  display: flex;
  flex-direction: column;
}

.deck-title, h1 {
  font-size: clamp(36px, 4.2vw, 48px);
  line-height: 1.2;
  margin: 0 0 20px;
  font-weight: 700;
}

.deck-subtitle, h2 {
  font-size: clamp(28px, 3.2vw, 36px);
  line-height: 1.25;
  margin: 0 0 16px;
  font-weight: 600;
}

.deck-body, .slide-body, p, li {
  font-size: clamp(18px, 2vw, 22px);
  line-height: 1.55;
}

.deck-footer, .slide-footer {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 24px;
  background: rgba(15, 23, 42, 0.92);
  border-top: 1px solid rgba(248, 250, 252, 0.14);
  z-index: 20;
}

.deck-nav, .deck-footer a, .slide-footer a, .nav-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 40px;
  padding: 8px 16px;
  border-radius: 10px;
  font-size: 16px;
  font-weight: 600;
  text-decoration: none;
  color: #f8fafc;
  background: rgba(248, 250, 252, 0.12);
  border: 0;
  cursor: pointer;
}

.deck-nav:hover, .deck-footer a:hover, .slide-footer a:hover, .nav-btn:hover {
  background: rgba(248, 250, 252, 0.22);
}

.deck-page-num, .page-num {
  font-size: 16px;
  opacity: 0.85;
}

a {
  color: #7dd3fc;
}

.hidden {
  display: none !important;
}`;
}
