/** 生成资源质量判定与结构感知兜底（PPT/slide 等） */
import { ParsedFileEntry } from '../../../model/ChatTypes';
import {
  buildCoursewarePresentationStyles,
  countCoursewareHtmlPages,
  isCoursewareRequest,
  isMultiPageCoursewareSet,
  looksLikeSlideHtmlPath
} from '../ai/coursewareIntent';
import { normalizeRelativePath } from '../fileRules';

export enum HtmlStructureKind {
  GENERIC = 'generic',
  PPT_SLIDE = 'ppt_slide'
}

const DEFAULT_CSS_FINGERPRINT: string = 'data-protope-ready';
const DEFAULT_JS_MARKER: string = "document.documentElement.setAttribute('data-protope-ready'";

const PPT_HTML_MARKERS: RegExp[] = [
  /class\s*=\s*["'][^"']*\bslide\b/i,
  /class\s*=\s*["'][^"']*\bpresentation\b/i,
  /id\s*=\s*["']slide[-_]/i,
  /<section[^>]*\bslide\b/i
];

const PPT_CSS_SELECTORS: string[] = [
  '.slide',
  '.presentation',
  '.slide-body',
  '.slide-footer',
  '.nav-btn',
  '.deck-page',
  '.deck-footer',
  '.deck-nav',
  '.deck-title'
];

const PPT_JS_MARKERS: RegExp[] = [
  /currentSlide/i,
  /#nextBtn|#prevBtn|#homeBtn/i,
  /\.next-btn|\.prev-btn|\.home-btn/i,
  /querySelector(?:All)?\s*\(\s*['"]\.slide/i,
  /classList\.(?:add|remove|toggle)\s*\(\s*['"]active['"]/i,
  /ArrowLeft|ArrowRight/,
  /href\s*=\s*['"][^'"]*\.html['"]/i,
  /data-nav\s*=\s*['"](?:prev|next|home|toc)['"]/i
];

export function detectHtmlStructure(html: string, files: ParsedFileEntry[] = []): HtmlStructureKind {
  if (isMultiPageCoursewareSet(files)) {
    return HtmlStructureKind.PPT_SLIDE;
  }
  for (let i = 0; i < files.length; i++) {
    if (looksLikeSlideHtmlPath(files[i].relativePath)) {
      return HtmlStructureKind.PPT_SLIDE;
    }
  }
  const text = html.trim();
  if (text.length === 0) {
    return HtmlStructureKind.GENERIC;
  }
  for (let i = 0; i < PPT_HTML_MARKERS.length; i++) {
    if (PPT_HTML_MARKERS[i].test(text)) {
      return HtmlStructureKind.PPT_SLIDE;
    }
  }
  return HtmlStructureKind.GENERIC;
}

export function isDefaultFallbackCss(css: string): boolean {
  const trimmed = css.trim();
  if (trimmed.length === 0) {
    return true;
  }
  const normalized = normalizeCssForCompare(trimmed);
  const defaultNormalized = normalizeCssForCompare(buildDefaultSharedStyles());
  if (normalized === defaultNormalized) {
    return true;
  }
  if (normalized.length < 120) {
    return true;
  }
  const hasPptSelectors = PPT_CSS_SELECTORS.some((selector: string) => trimmed.indexOf(selector) >= 0);
  if (!hasPptSelectors && trimmed.indexOf('min-height: 100vh') >= 0 && trimmed.indexOf('.slide') < 0) {
    return true;
  }
  return false;
}

export function isDefaultFallbackJs(js: string): boolean {
  const trimmed = js.trim();
  if (trimmed.length === 0) {
    return true;
  }
  const normalized = normalizeJsForCompare(trimmed);
  const defaultNormalized = normalizeJsForCompare(buildDefaultSharedScript());
  if (normalized === defaultNormalized) {
    return true;
  }
  if (trimmed.indexOf('__protopeInteractionRuntimeInstalled') >= 0 &&
    trimmed.indexOf('currentSlide') < 0 &&
    trimmed.indexOf('.slide') < 0) {
    return true;
  }
  if (trimmed.length < 80 && trimmed.indexOf(DEFAULT_JS_MARKER) >= 0) {
    return true;
  }
  return false;
}

export function isCustomCssForHtml(html: string, css: string, files: ParsedFileEntry[] = []): boolean {
  const trimmedCss = css.trim();
  if (trimmedCss.length === 0 || isDefaultFallbackCss(trimmedCss)) {
    return false;
  }
  const structure = detectHtmlStructure(html, files);
  if (structure === HtmlStructureKind.PPT_SLIDE) {
    const hasDeckSelectors = PPT_CSS_SELECTORS.some((selector: string) => trimmedCss.indexOf(selector) >= 0);
    const hasLargeType = /font-size\s*:\s*(1[89]|[2-9]\d)px/i.test(trimmedCss) ||
      /font-size\s*:\s*clamp\(/i.test(trimmedCss);
    return hasDeckSelectors && (hasLargeType || trimmedCss.indexOf('.deck-title') >= 0);
  }
  return trimmedCss.length >= 80 && /[{]/.test(trimmedCss);
}

export function isCustomJsForHtml(html: string, js: string, files: ParsedFileEntry[] = []): boolean {
  const trimmedJs = js.trim();
  if (trimmedJs.length === 0 || isDefaultFallbackJs(trimmedJs)) {
    return false;
  }
  const structure = detectHtmlStructure(html, files);
  if (structure === HtmlStructureKind.PPT_SLIDE) {
    return PPT_JS_MARKERS.some((pattern: RegExp) => pattern.test(trimmedJs));
  }
  return trimmedJs.length >= 60;
}

export function extractHtmlClassNames(html: string): string[] {
  const names: string[] = [];
  const pattern = /class\s*=\s*["']([^"']+)["']/gi;
  let matched: RegExpExecArray | null = pattern.exec(html);
  while (matched !== null) {
    const parts = matched[1].split(/\s+/);
    for (let i = 0; i < parts.length; i++) {
      const token = parts[i].trim();
      if (token.length > 0 && names.indexOf(token) < 0) {
        names.push(token);
      }
    }
    matched = pattern.exec(html);
  }
  return names;
}

export function isAdequatePrototypeCss(html: string, css: string, files: ParsedFileEntry[] = []): boolean {
  if (!isCustomCssForHtml(html, css, files)) {
    return false;
  }
  const trimmedCss = css.trim();
  const ruleCount = trimmedCss.split('{').length - 1;
  if (ruleCount < 3 || trimmedCss.length < 120) {
    return false;
  }
  const classes = extractHtmlClassNames(html);
  if (classes.length === 0) {
    return trimmedCss.length >= 160;
  }
  let matched = 0;
  const limit = Math.min(classes.length, 16);
  for (let i = 0; i < limit; i++) {
    if (trimmedCss.indexOf(`.${classes[i]}`) >= 0) {
      matched++;
    }
  }
  const requiredMatches = Math.min(2, classes.length);
  return matched >= requiredMatches;
}

/** 单页 HTML 的 class 是否在 CSS 中有非 trivial 规则 */
export function isPageCssAdequate(html: string, css: string): boolean {
  const trimmedCss = css.trim();
  if (trimmedCss.length < 80) {
    return false;
  }
  const classes = extractHtmlClassNames(html);
  if (classes.length === 0) {
    return trimmedCss.length >= 120;
  }
  let matched = 0;
  for (let i = 0; i < classes.length; i++) {
    const token = classes[i];
    const idx = trimmedCss.indexOf(`.${token}`);
    if (idx < 0) {
      continue;
    }
    const brace = trimmedCss.indexOf('{', idx);
    const close = trimmedCss.indexOf('}', brace);
    if (brace > 0 && close > brace) {
      const body = trimmedCss.substring(brace + 1, close).trim();
      if (body.length > 12 && body !== 'box-sizing: border-box;') {
        matched++;
      }
    }
  }
  const required = Math.max(1, Math.min(3, Math.ceil(classes.length * 0.3)));
  return matched >= required;
}

export function evaluatePerPageCssCoverage(
  files: ParsedFileEntry[],
  css: string
): PrototypeQualityIssue[] {
  const issues: PrototypeQualityIssue[] = [];
  for (let i = 0; i < files.length; i++) {
    const path = normalizeRelativePath(files[i].relativePath);
    if (!path.endsWith('.html') && !path.endsWith('.htm')) {
      continue;
    }
    if (!isPageCssAdequate(files[i].content, css)) {
      issues.push(new PrototypeQualityIssue(
        'css-page',
        `${path} 的 class 在 styles.css 中覆盖不足`
      ));
    }
  }
  return issues;
}

export function evaluatePageCountAgainstManifest(
  files: ParsedFileEntry[],
  expectedCount: number,
  manifestPageCount: number
): PrototypeQualityIssue[] {
  const issues: PrototypeQualityIssue[] = [];
  let htmlCount = 0;
  for (let i = 0; i < files.length; i++) {
    const path = normalizeRelativePath(files[i].relativePath).toLowerCase();
    if (path.endsWith('.html') || path.endsWith('.htm')) {
      htmlCount++;
    }
  }
  const target = expectedCount > 0 ? expectedCount : manifestPageCount;
  if (target > 0 && htmlCount < target) {
    issues.push(new PrototypeQualityIssue(
      'coverage',
      `页面数量不足：期望 ${target} 个 HTML，当前仅 ${htmlCount} 个`
    ));
  }
  return issues;
}

export function buildStructureAwareFallbackCss(html: string, files: ParsedFileEntry[] = []): string {
  if (detectHtmlStructure(html, files) === HtmlStructureKind.PPT_SLIDE) {
    return buildCoursewarePresentationStyles();
  }
  return buildHtmlAwareFallbackCss(html);
}

function buildHtmlAwareFallbackCss(html: string): string {
  const base = buildDefaultSharedStyles();
  const classes = extractHtmlClassNames(html).slice(0, 24);
  if (classes.length === 0) {
    return `${base}

main, .container, .content, .page, .wrapper {
  width: 100%;
  max-width: none;
  box-sizing: border-box;
}`;
  }
  let rules = `${base}

main, .container, .content, .page, .wrapper, .app, .layout {
  width: 100%;
  max-width: none;
  box-sizing: border-box;
}`;
  for (let i = 0; i < classes.length; i++) {
    rules += `\n.${classes[i]} { box-sizing: border-box; }`;
  }
  return rules;
}

export function buildStructureAwareFallbackScript(html: string, files: ParsedFileEntry[] = []): string {
  if (detectHtmlStructure(html, files) === HtmlStructureKind.PPT_SLIDE) {
    if (isMultiPageCoursewareSet(files)) {
      return buildCoursewareMultiPageScript();
    }
    return buildPptSlideFallbackScript();
  }
  return buildDefaultSharedScript();
}

export function combineHtmlFromFiles(files: ParsedFileEntry[]): string {
  const parts: string[] = [];
  for (let i = 0; i < files.length; i++) {
    const path = normalizeRelativePath(files[i].relativePath);
    if (path.endsWith('.html') || path.endsWith('.htm')) {
      parts.push(files[i].content);
    }
  }
  return parts.join('\n');
}

export function findFileContent(files: ParsedFileEntry[], assetPath: string): string {
  const target = normalizeRelativePath(assetPath);
  for (let i = 0; i < files.length; i++) {
    if (normalizeRelativePath(files[i].relativePath) === target) {
      return files[i].content;
    }
  }
  return '';
}

export function findSharedStylesheetContent(files: ParsedFileEntry[]): string {
  const preferred = findFileContent(files, 'styles.css');
  if (preferred.length > 0) {
    return preferred;
  }
  const legacy = findFileContent(files, 'style.css');
  if (legacy.length > 0) {
    return legacy;
  }
  let fallback = '';
  let fallbackDepth = 999;
  for (let i = 0; i < files.length; i++) {
    const path = normalizeRelativePath(files[i].relativePath);
    if (!path.toLowerCase().endsWith('.css')) {
      continue;
    }
    const depth = path.split('/').length;
    if (fallback.length === 0 || depth < fallbackDepth) {
      fallback = files[i].content;
      fallbackDepth = depth;
    }
  }
  return fallback;
}

export function buildDefaultSharedStyles(): string {
  return `:root {
  color-scheme: light;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  background: #f5f5f5;
  color: #111111;
}

* {
  box-sizing: border-box;
}

body {
  margin: 0;
  min-height: 100vh;
  background: #f5f5f5;
}

body, button, input, textarea, select {
  font: inherit;
}

a, button, [role="button"], [data-href], [data-target] {
  cursor: pointer;
}

button, .button, [role="button"] {
  border: 0;
  border-radius: 12px;
  padding: 10px 16px;
  background: #111111;
  color: #ffffff;
}

.hidden {
  display: none !important;
}`;
}

export function buildDefaultSharedScript(): string {
  return `document.addEventListener('DOMContentLoaded', function () {
  document.documentElement.setAttribute('${DEFAULT_CSS_FINGERPRINT}', 'true');
});`;
}

function buildCoursewareMultiPageScript(): string {
  return `document.addEventListener('DOMContentLoaded', function () {
  if (window.__protopeCoursewareNavInstalled) return;
  window.__protopeCoursewareNavInstalled = true;

  function navHref(selectors) {
    for (var i = 0; i < selectors.length; i++) {
      var node = document.querySelector(selectors[i]);
      if (!node) continue;
      var href = node.getAttribute('href');
      if (href && /\\.html(?:[?#].*)?$/i.test(href.split('#')[0].split('?')[0])) {
        return href;
      }
    }
    return '';
  }

  document.addEventListener('keydown', function (event) {
    if (event.defaultPrevented) return;
    var target = '';
    if (event.key === 'ArrowRight') {
      target = navHref(['a[rel="next"]', '.deck-nav-next', '[data-nav="next"]', 'a.next-btn']);
    } else if (event.key === 'ArrowLeft') {
      target = navHref(['a[rel="prev"]', '.deck-nav-prev', '[data-nav="prev"]', 'a.prev-btn']);
    } else if (event.key === 'Home') {
      target = navHref(['a[rel="home"]', '.deck-nav-home', '[data-nav="home"]', 'a.home-btn', 'a[href="index.html"]']);
    }
    if (target.length > 0) {
      event.preventDefault();
      window.location.href = target;
    }
  });

  document.documentElement.setAttribute('${DEFAULT_CSS_FINGERPRINT}', 'true');
});`;
}

function buildPptSlideFallbackStyles(): string {
  return `html, body {
  margin: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  background: #0f172a;
  color: #f8fafc;
}

.presentation {
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  position: relative;
  background: linear-gradient(160deg, #0f172a 0%, #1e293b 100%);
}

.slide {
  display: none;
  width: 100%;
  height: 100%;
  box-sizing: border-box;
  padding: 48px 56px 88px;
  overflow: hidden;
}

.slide.active {
  display: flex;
  flex-direction: column;
}

.slide-header {
  flex: 0 0 auto;
  margin-bottom: 24px;
}

.slide-body {
  flex: 1 1 auto;
  overflow: hidden;
}

.slide-footer {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid rgba(248, 250, 252, 0.16);
}

.nav-btn, .next-btn, .prev-btn, .home-btn, button {
  cursor: pointer;
  border: 0;
  border-radius: 10px;
  padding: 8px 14px;
  background: rgba(248, 250, 252, 0.12);
  color: #f8fafc;
}

.nav-btn:hover, .next-btn:hover, .prev-btn:hover, .home-btn:hover, button:hover {
  background: rgba(248, 250, 252, 0.22);
}

.thumbnail, .thumb, .slide-thumb {
  cursor: pointer;
  opacity: 0.72;
}

.thumbnail.active, .thumb.active, .slide-thumb.active {
  opacity: 1;
  outline: 2px solid #38bdf8;
}

.hidden {
  display: none !important;
}`;
}

function buildPptSlideFallbackScript(): string {
  return `document.addEventListener('DOMContentLoaded', function () {
  if (window.__protopePptFallbackInstalled) return;
  window.__protopePptFallbackInstalled = true;

  var slides = Array.prototype.slice.call(
    document.querySelectorAll('.slide, section.slide, [data-slide]')
  );
  if (slides.length === 0) return;

  var currentSlide = 0;

  function clampIndex(index) {
    if (index < 0) return 0;
    if (index >= slides.length) return slides.length - 1;
    return index;
  }

  function showSlide(index) {
    currentSlide = clampIndex(index);
    for (var i = 0; i < slides.length; i++) {
      var active = i === currentSlide;
      slides[i].classList.toggle('active', active);
      slides[i].classList.toggle('hidden', !active);
      slides[i].style.display = active ? '' : 'none';
      slides[i].setAttribute('aria-hidden', active ? 'false' : 'true');
    }
    var thumbs = document.querySelectorAll('.thumbnail, .thumb, .slide-thumb, [data-slide-index]');
    for (var t = 0; t < thumbs.length; t++) {
      var thumbIndex = parseInt(thumbs[t].getAttribute('data-slide-index') || String(t), 10);
      if (isNaN(thumbIndex)) thumbIndex = t;
      thumbs[t].classList.toggle('active', thumbIndex === currentSlide);
    }
    var pageNum = document.getElementById('pageNum') || document.querySelector('.page-num, .slide-number');
    if (pageNum) pageNum.textContent = String(currentSlide + 1);
  }

  function bindNav(selector, delta) {
    var nodes = document.querySelectorAll(selector);
    for (var i = 0; i < nodes.length; i++) {
      nodes[i].addEventListener('click', function (event) {
        event.preventDefault();
        showSlide(currentSlide + delta);
      });
    }
  }

  bindNav('#nextBtn, .next-btn, [data-action="next"], [data-nav="next"]', 1);
  bindNav('#prevBtn, .prev-btn, [data-action="prev"], [data-action="previous"], [data-nav="prev"]', -1);

  var homeNodes = document.querySelectorAll('#homeBtn, .home-btn, [data-action="home"], [data-nav="home"]');
  for (var h = 0; h < homeNodes.length; h++) {
    homeNodes[h].addEventListener('click', function (event) {
      event.preventDefault();
      showSlide(0);
    });
  }

  var thumbNodes = document.querySelectorAll('.thumbnail, .thumb, .slide-thumb, [data-slide-index]');
  for (var j = 0; j < thumbNodes.length; j++) {
    (function (node, fallbackIndex) {
      node.addEventListener('click', function (event) {
        event.preventDefault();
        var raw = node.getAttribute('data-slide-index');
        var target = raw !== null ? parseInt(raw, 10) : fallbackIndex;
        if (!isNaN(target)) showSlide(target);
      });
    })(thumbNodes[j], j);
  }

  document.addEventListener('keydown', function (event) {
    if (event.defaultPrevented) return;
    if (event.key === 'ArrowRight') { event.preventDefault(); showSlide(currentSlide + 1); }
    if (event.key === 'ArrowLeft') { event.preventDefault(); showSlide(currentSlide - 1); }
    if (event.key === 'Home') { event.preventDefault(); showSlide(0); }
  });

  var initial = 0;
  for (var s = 0; s < slides.length; s++) {
    if (slides[s].classList.contains('active')) {
      initial = s;
      break;
    }
  }
  showSlide(initial);
  document.documentElement.setAttribute('${DEFAULT_CSS_FINGERPRINT}', 'true');
});`;
}

function normalizeCssForCompare(css: string): string {
  return css.replace(/\s+/g, ' ').trim();
}

function normalizeJsForCompare(js: string): string {
  return js.replace(/\s+/g, ' ').trim();
}

/** 原型质量核查问题条目 */
export class PrototypeQualityIssue {
  category: string = '';
  message: string = '';

  constructor(category: string, message: string) {
    this.category = category;
    this.message = message;
  }
}

/** 检查 HTML 页面数量是否满足用户需求 */
export function evaluatePrototypeCoverage(
  files: ParsedFileEntry[],
  userMessage: string,
  expectedPageCount: number = 0,
  manifestPageCount: number = 0
): PrototypeQualityIssue[] {
  const issues: PrototypeQualityIssue[] = [];
  issues.push(...evaluatePageCountAgainstManifest(files, expectedPageCount, manifestPageCount));
  const htmlCount = countCoursewareHtmlPages(files);
  if (htmlCount === 0) {
    issues.push(new PrototypeQualityIssue('coverage', '未生成任何 HTML 页面'));
    return issues;
  }
  if (isCoursewareRequest(userMessage) && htmlCount < 3 && expectedPageCount < 3) {
    issues.push(new PrototypeQualityIssue(
      'coverage',
      `课件/演示需求应至少 3 个独立 HTML 页面，当前仅 ${htmlCount} 个`
    ));
  }
  return issues;
}

/** 检查课件分页与页脚导航链接是否齐全 */
export function evaluateCoursewareNavigation(files: ParsedFileEntry[]): PrototypeQualityIssue[] {
  const issues: PrototypeQualityIssue[] = [];
  const htmlCount = countCoursewareHtmlPages(files);
  if (htmlCount < 2) {
    issues.push(new PrototypeQualityIssue('courseware', '课件应使用多个独立 HTML 分页'));
    return issues;
  }
  let hasIndex = false;
  let hasOutline = false;
  for (let i = 0; i < files.length; i++) {
    const path = normalizeRelativePath(files[i].relativePath).toLowerCase();
    if (!path.endsWith('.html') && !path.endsWith('.htm')) {
      continue;
    }
    if (path === 'index.html') {
      hasIndex = true;
    }
    if (path === 'outline.html' || path === 'toc.html') {
      hasOutline = true;
    }
    const content = files[i].content;
    if (!/href\s*=\s*["'][^"']*\.html/i.test(content)) {
      issues.push(new PrototypeQualityIssue(
        'courseware',
        `${files[i].relativePath} 缺少指向其他 .html 的导航链接`
      ));
    }
  }
  if (!hasIndex) {
    issues.push(new PrototypeQualityIssue('courseware', '缺少 index.html 首页/封面'));
  }
  if (htmlCount >= 3 && !hasOutline) {
    issues.push(new PrototypeQualityIssue('courseware', '缺少 outline.html 或 toc.html 目录页'));
  }
  return issues;
}

/** 汇总原型生成质量核查问题（页面覆盖、样式、交互、课件导航） */
export function collectPrototypeQualityIssues(
  files: ParsedFileEntry[],
  userMessage: string,
  expectedPageCount: number = 0,
  manifestPageCount: number = 0
): PrototypeQualityIssue[] {
  const issues: PrototypeQualityIssue[] = [];
  issues.push(...evaluatePrototypeCoverage(files, userMessage, expectedPageCount, manifestPageCount));
  const combinedHtml = combineHtmlFromFiles(files);
  if (combinedHtml.length === 0) {
    return issues;
  }
  const css = findSharedStylesheetContent(files);
  if (!isAdequatePrototypeCss(combinedHtml, css, files)) {
    issues.push(new PrototypeQualityIssue('css', 'styles.css 缺失或未匹配 HTML 结构与 class'));
  }
  issues.push(...evaluatePerPageCssCoverage(files, css));
  const js = findFileContent(files, 'script.js');
  if (!isCustomJsForHtml(combinedHtml, js, files)) {
    issues.push(new PrototypeQualityIssue('js', 'script.js 缺失或未覆盖页面交互元素'));
  }
  const structure = detectHtmlStructure(combinedHtml, files);
  if (isCoursewareRequest(userMessage) || structure === HtmlStructureKind.PPT_SLIDE) {
    issues.push(...evaluateCoursewareNavigation(files));
  }
  return issues;
}
