import { BusinessError } from '@kit.BasicServicesKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { FileConflictStrategy, FileApplyResult, ParsedFileEntry } from '../model/ChatTypes';
import {
  buildStructureAwareFallbackCss,
  buildStructureAwareFallbackScript,
  combineHtmlFromFiles,
  detectHtmlStructure,
  findFileContent,
  HtmlStructureKind,
  isAdequatePrototypeCss,
  isCustomJsForHtml
} from '../common/shared/generation/assetQuality';
import { looksLikeSlideHtmlPath } from '../common/shared/ai/coursewareIntent';
import { isValidAiWritePath, normalizeRelativePath } from '../common/shared/fileRules';
import { FileService } from './FileService';

const TAG: string = 'FileGenerationEngine';
const DOMAIN: number = 0x0000;
const SHARED_STYLE_PATH: string = 'styles.css';
const SHARED_SCRIPT_PATH: string = 'script.js';

class HtmlAssetExtractionResult {
  html: string = '';
  css: string = '';
  js: string = '';
}

class PreparedFilesResult {
  files: ParsedFileEntry[] = [];
  forceOverwritePaths: string[] = [];
}

/** AI 生成文件写盘引擎，对齐 spec §11.4 / §8.3 */
export class FileGenerationEngine {
  /** 将 AI 解析出的文件写入项目根目录，含路径校验与冲突策略 */
  static async applyFiles(
    projectRoot: string,
    files: ParsedFileEntry[],
    strategy: FileConflictStrategy
  ): Promise<FileApplyResult> {
    hilog.info(DOMAIN, TAG, 'applyFiles start count=%{public}d root=%{public}s',
      files.length, projectRoot);
    const result = new FileApplyResult();
    const preparedResult = await FileGenerationEngine.prepareFilesForWrite(projectRoot, files);
    const filesToWrite = preparedResult.files;
    for (let i = 0; i < filesToWrite.length; i++) {
      const entry = filesToWrite[i];
      const normalized = normalizeRelativePath(entry.relativePath);
      if (!isValidAiWritePath(normalized)) {
        hilog.warn(DOMAIN, TAG, 'skip invalid path: %{public}s', entry.relativePath);
        result.skippedPaths.push(entry.relativePath);
        continue;
      }

      let targetPath = normalized;
      const absPath = FileService.joinPath(projectRoot, targetPath);
      const exists = await FileService.exists(absPath);
      const forceOverwrite = FileGenerationEngine.includesPath(preparedResult.forceOverwritePaths, normalized);
      if (exists && !forceOverwrite) {
        if (strategy === 'skip') {
          result.skippedPaths.push(targetPath);
          continue;
        }
        if (strategy === 'rename') {
          targetPath = await FileGenerationEngine.resolveRenamePath(projectRoot, normalized);
        }
      }

      const content = entry.content;

      try {
        const writeAbs = FileService.joinPath(projectRoot, targetPath);
        await FileService.writeText(writeAbs, content);
        result.writtenPaths.push(targetPath);
        if (result.firstHtmlPath.length === 0 &&
          (targetPath.endsWith('.html') || targetPath.endsWith('.htm'))) {
          result.firstHtmlPath = targetPath;
        }
      } catch (error) {
        const err = error as BusinessError;
        hilog.error(DOMAIN, TAG, 'write failed %{public}s: %{public}d', targetPath, err.code);
        result.skippedPaths.push(targetPath);
      }
    }
    return result;
  }

  private static async prepareFilesForWrite(projectRoot: string, files: ParsedFileEntry[]): Promise<PreparedFilesResult> {
    const result = new PreparedFilesResult();
    const prepared = result.files;
    let extractedCss = '';
    let extractedJs = '';
    let generatedCss = '';
    let hasHtml = false;
    for (let i = 0; i < files.length; i++) {
      const normalized = normalizeRelativePath(files[i].relativePath);
      let content = stripMarkdownCodeFence(files[i].content);
      if (normalized.endsWith('.html') || normalized.endsWith('.htm')) {
        hasHtml = true;
        content = ensureHtmlModalId(content);
        const skipInlineInteraction = looksLikeSlideHtmlPath(normalized) ||
          detectHtmlStructure(content) === HtmlStructureKind.PPT_SLIDE;
        if (!skipInlineInteraction) {
          content = ensureHtmlPrototypeInteractions(content);
        }
        const extraction = extractHtmlExternalAssets(content, normalized);
        content = extraction.html;
        extractedCss = appendBlock(extractedCss, extraction.css);
        extractedJs = appendBlock(extractedJs, extraction.js);
      }
      if (normalized.endsWith('.css')) {
        generatedCss = appendBlock(generatedCss, content);
        if (normalized === SHARED_STYLE_PATH) {
          prepared.push(new ParsedFileEntry(normalized, content));
        }
      } else {
        prepared.push(new ParsedFileEntry(normalized, content));
      }
    }
    if (hasHtml) {
      const combinedHtml = combineHtmlFromFiles(prepared);
      const modelCss = generatedCss;
      const modelJs = findFileContent(prepared, SHARED_SCRIPT_PATH);
      let finalCss = appendBlock(modelCss, extractedCss);
      if (!isAdequatePrototypeCss(combinedHtml, finalCss, prepared)) {
        finalCss = buildStructureAwareFallbackCss(combinedHtml, prepared);
        hilog.warn(DOMAIN, TAG, 'using structure-aware CSS fallback');
      }
      let finalJs = appendBlock(modelJs, extractedJs);
      if (!isCustomJsForHtml(combinedHtml, finalJs, prepared)) {
        finalJs = buildStructureAwareFallbackScript(combinedHtml, prepared);
        hilog.warn(DOMAIN, TAG, 'using structure-aware JS fallback');
      }
      await FileGenerationEngine.upsertSharedAsset(projectRoot, prepared, SHARED_STYLE_PATH, finalCss);
      await FileGenerationEngine.upsertSharedAsset(projectRoot, prepared, SHARED_SCRIPT_PATH, finalJs);
      result.forceOverwritePaths.push(SHARED_STYLE_PATH);
      result.forceOverwritePaths.push(SHARED_SCRIPT_PATH);
    }
    return result;
  }

  private static async upsertSharedAsset(
    projectRoot: string,
    files: ParsedFileEntry[],
    assetPath: string,
    assetContent: string,
    replaceExisting: boolean = true
  ): Promise<void> {
    const normalizedContent = assetContent.trim();
    for (let i = 0; i < files.length; i++) {
      if (normalizeRelativePath(files[i].relativePath) === assetPath) {
        files[i].content = replaceExisting ?
          normalizedContent :
          appendBlock(files[i].content.trim(), normalizedContent);
        return;
      }
    }
    let existing = '';
    const absPath = FileService.joinPath(projectRoot, assetPath);
    if (await FileService.exists(absPath)) {
      existing = await FileService.readText(absPath);
    }
    files.push(new ParsedFileEntry(
      assetPath,
      replaceExisting ? normalizedContent : appendBlock(existing.trim(), normalizedContent)
    ));
  }

  private static includesPath(paths: string[], path: string): boolean {
    for (let i = 0; i < paths.length; i++) {
      if (paths[i] === path) {
        return true;
      }
    }
    return false;
  }

  private static async resolveRenamePath(projectRoot: string, basePath: string): Promise<string> {
    const dot = basePath.lastIndexOf('.');
    const stem = dot > 0 ? basePath.substring(0, dot) : basePath;
    const ext = dot > 0 ? basePath.substring(dot) : '';
    for (let n = 1; n <= 99; n++) {
      const candidate = `${stem}-${n}${ext}`;
      const abs = FileService.joinPath(projectRoot, candidate);
      const exists = await FileService.exists(abs);
      if (!exists) {
        return candidate;
      }
    }
    return `${stem}-${Date.now()}${ext}`;
  }
}

function appendBlock(base: string, addition: string): string {
  const left = base.trim();
  const right = addition.trim();
  if (right.length === 0) {
    return left;
  }
  if (left.length === 0) {
    return right;
  }
  return `${left}\n\n${right}`;
}

function extractHtmlExternalAssets(html: string, htmlPath: string): HtmlAssetExtractionResult {
  const result = new HtmlAssetExtractionResult();
  let nextHtml = html;
  const styleBlocks: string[] = [];
  nextHtml = nextHtml.replace(/<style(?:\s[^>]*)?>([\s\S]*?)<\/style>/gi, (_match: string, css: string): string => {
    const text = css.trim();
    if (text.length > 0) {
      styleBlocks.push(text);
    }
    return '';
  });

  const scriptBlocks: string[] = [];
  nextHtml = nextHtml.replace(/<script([^>]*)>([\s\S]*?)<\/script>/gi, (match: string, attrs: string, js: string): string => {
    if (/\ssrc\s*=\s*["']/i.test(attrs)) {
      return match;
    }
    const text = js.trim();
    if (text.length > 0) {
      scriptBlocks.push(text);
    }
    return '';
  });

  result.css = styleBlocks.join('\n\n');
  result.js = scriptBlocks.join('\n\n');
  result.html = ensureHtmlLinksSharedAssets(nextHtml, htmlPath);
  return result;
}

function ensureHtmlLinksSharedAssets(html: string, htmlPath: string): string {
  let nextHtml = removeSharedStylesheetLinks(removeSharedScriptLinks(html));
  const cssHref = getRelativeSharedAssetPath(htmlPath, SHARED_STYLE_PATH);
  const jsSrc = getRelativeSharedAssetPath(htmlPath, SHARED_SCRIPT_PATH);
  nextHtml = insertIntoHead(nextHtml, `<link rel="stylesheet" href="${cssHref}">`);
  nextHtml = insertBeforeBodyEnd(nextHtml, `<script src="${jsSrc}"></script>`);
  return nextHtml;
}

function removeSharedStylesheetLinks(html: string): string {
  return html.replace(/<link\b[^>]*href\s*=\s*["'][^"']*styles?\.css(?:\?[^"']*)?(?:#[^"']*)?["'][^>]*>/gi, '');
}

function removeSharedScriptLinks(html: string): string {
  let nextHtml = html.replace(
    /<script\b[^>]*src\s*=\s*["'][^"']*script\.js(?:\?[^"']*)?(?:#[^"']*)?["'][^>]*>\s*<\/script>/gi,
    ''
  );
  nextHtml = nextHtml.replace(/<script\b[^>]*data-protope-interaction-runtime[^>]*>[\s\S]*?<\/script>/gi, '');
  return nextHtml;
}

function insertIntoHead(html: string, snippet: string): string {
  const lower = html.toLowerCase();
  const headEnd = lower.indexOf('</head>');
  if (headEnd >= 0) {
    return `${html.substring(0, headEnd)}  ${snippet}\n${html.substring(headEnd)}`;
  }
  const htmlStartEnd = lower.indexOf('<html');
  if (htmlStartEnd >= 0) {
    const tagEnd = html.indexOf('>', htmlStartEnd);
    if (tagEnd >= 0) {
      return `${html.substring(0, tagEnd + 1)}\n<head>\n  ${snippet}\n</head>\n${html.substring(tagEnd + 1)}`;
    }
  }
  return `<head>\n  ${snippet}\n</head>\n${html}`;
}

function insertBeforeBodyEnd(html: string, snippet: string): string {
  const lower = html.toLowerCase();
  const bodyEnd = lower.lastIndexOf('</body>');
  if (bodyEnd >= 0) {
    return `${html.substring(0, bodyEnd)}  ${snippet}\n${html.substring(bodyEnd)}`;
  }
  return `${html}\n${snippet}`;
}

function getRelativeSharedAssetPath(htmlPath: string, assetPath: string): string {
  const normalized = normalizeRelativePath(htmlPath);
  const parts = normalized.split('/').filter((part: string) => part.length > 0);
  if (parts.length <= 1) {
    return assetPath;
  }
  let prefix = '';
  for (let i = 1; i < parts.length; i++) {
    prefix += '../';
  }
  return `${prefix}${assetPath}`;
}

export function stripMarkdownCodeFence(content: string): string {
  let text = content.trim();
  const fenceStart = /^```[a-zA-Z0-9_-]*\s*/.exec(text);
  if (fenceStart !== null) {
    text = text.substring(fenceStart[0].length);
  }
  if (text.endsWith('```')) {
    text = text.substring(0, text.length - 3);
  }
  return text.trim();
}

/** HTML 中 id="modal" 自动补全（spec §11.4） */
export function ensureHtmlModalId(html: string): string {
  if (html.includes('id="modal"') || html.includes("id='modal'")) {
    return html;
  }
  const modalPattern = /<div[^>]*class\s*=\s*["'][^"']*modal[^"']*["'][^>]*>/i;
  if (!modalPattern.test(html)) {
    return html;
  }
  return html.replace(
    /(<div)([^>]*class\s*=\s*["'][^"']*modal[^"']*["'][^>]*)(>)/i,
    '$1 id="modal"$2$3'
  );
}

export function ensureHtmlPrototypeInteractions(html: string): string {
  if (html.indexOf('data-protope-interaction-runtime') >= 0) {
    return html;
  }
  const lower = html.toLowerCase();
  const script = buildPrototypeInteractionScript();
  const bodyEnd = lower.lastIndexOf('</body>');
  if (bodyEnd >= 0) {
    return `${html.substring(0, bodyEnd)}\n${script}\n${html.substring(bodyEnd)}`;
  }
  return `${html}\n${script}`;
}

function buildPrototypeInteractionScript(): string {
  return `<script data-protope-interaction-runtime="true">
(function(){
  if (window.__protopeInteractionRuntimeInstalled) return;
  window.__protopeInteractionRuntimeInstalled = true;

  function textOf(el) {
    return ((el && (el.getAttribute('aria-label') || el.textContent)) || '').trim();
  }

  function cleanTarget(value) {
    var target = String(value || '').trim();
    if (!target || target.indexOf('javascript:') === 0 || /^https?:/i.test(target)) return '';
    if (target.charAt(0) === '#') target = target.substring(1);
    if (target.indexOf('?') >= 0) target = target.split('?')[0];
    if (target.indexOf('#') >= 0) target = target.split('#')[0];
    return target.replace(/^\\./, '').trim();
  }

  function cssIdent(value) {
    if (window.CSS && typeof window.CSS.escape === 'function') return window.CSS.escape(value);
    return String(value).replace(/[^a-zA-Z0-9_-]/g, '\\\\$&');
  }

  function findTarget(value) {
    var id = cleanTarget(value);
    if (!id) return null;
    var escaped = id.replace(/"/g, '\\\\"');
    return document.getElementById(id) ||
      document.querySelector('[data-page="' + escaped + '"]') ||
      document.querySelector('[data-screen="' + escaped + '"]') ||
      document.querySelector('[data-view="' + escaped + '"]') ||
      document.querySelector('[data-route="' + escaped + '"]') ||
      document.querySelector('.' + cssIdent(id));
  }

  function isScreenLike(el) {
    if (!el || el.nodeType !== 1) return false;
    var cls = el.classList;
    return !!(el.id || el.hasAttribute('data-page') || el.hasAttribute('data-screen') ||
      el.hasAttribute('data-view') || el.hasAttribute('data-route') ||
      cls.contains('page') || cls.contains('screen') || cls.contains('view') ||
      cls.contains('slide') || cls.contains('panel'));
  }

  function showTarget(value) {
    var target = findTarget(value);
    if (!target) return false;
    var parent = target.parentElement;
    var siblings = parent ? Array.prototype.slice.call(parent.children).filter(function(child) {
      return child !== target && isScreenLike(child);
    }) : [];
    siblings.forEach(function(child) {
      child.classList.remove('active', 'current', 'show', 'visible');
      child.classList.add('hidden');
      child.style.display = 'none';
    });
    target.classList.remove('hidden');
    target.classList.add('active', 'current', 'show', 'visible');
    target.style.display = '';
    try { history.replaceState(null, '', '#' + cleanTarget(value)); } catch (err) {}
    return true;
  }

  function screens() {
    var selectors = '.slide, .page, .screen, .view, section[data-page], section[data-screen], [data-slide]';
    return Array.prototype.slice.call(document.querySelectorAll(selectors));
  }

  function activeIndex(items) {
    for (var i = 0; i < items.length; i++) {
      var el = items[i];
      var style = window.getComputedStyle(el);
      if (style.display !== 'none' && !el.classList.contains('hidden')) return i;
    }
    return 0;
  }

  function showByIndex(next) {
    var items = screens();
    if (items.length <= 1) return false;
    var index = Math.max(0, Math.min(items.length - 1, next));
    items.forEach(function(el, i) {
      if (i === index) {
        el.classList.remove('hidden');
        el.classList.add('active', 'current', 'show', 'visible');
        el.style.display = '';
      } else {
        el.classList.remove('active', 'current', 'show', 'visible');
        el.classList.add('hidden');
        el.style.display = 'none';
      }
    });
    return true;
  }

  function step(delta) {
    var items = screens();
    if (items.length <= 1) return false;
    return showByIndex(activeIndex(items) + delta);
  }

  function goHome() {
    var home = findTarget('home') || findTarget('index') || findTarget('slide-1') || findTarget('slide1');
    if (home) return showTarget(home.id || home.getAttribute('data-page') || home.getAttribute('data-screen'));
    return showByIndex(0);
  }

  function pageUrl(value) {
    var raw = String(value || '').trim();
    if (!raw || raw.indexOf('#') === 0 || /^https?:/i.test(raw) || raw.indexOf('javascript:') === 0) return '';
    return /\\.html(?:[?#].*)?$/i.test(raw) ? raw : '';
  }

  document.addEventListener('click', function(event) {
    if (event.defaultPrevented) return;
    var node = event.target;
    while (node && node !== document.body) {
      if (node.getAttribute) {
        var nav = node.getAttribute('data-href') || node.getAttribute('data-url');
        if (pageUrl(nav)) {
          window.location.href = nav;
          event.preventDefault();
          return;
        }
        var target = node.getAttribute('data-target') || node.getAttribute('data-page') ||
          node.getAttribute('data-screen') || node.getAttribute('data-view') ||
          node.getAttribute('aria-controls');
        var href = node.getAttribute('href');
        if (!target && href && href.charAt(0) === '#') target = href;
        if (target && showTarget(target)) {
          event.preventDefault();
          return;
        }
        var label = textOf(node);
        var action = node.getAttribute('data-action') || node.getAttribute('data-nav') || '';
        if ((action === 'prev' || action === 'previous') && step(-1)) {
          event.preventDefault();
          return;
        }
        if ((action === 'next' || action === 'forward') && step(1)) {
          event.preventDefault();
          return;
        }
        if ((action === 'home' || action === 'index') && goHome()) {
          event.preventDefault();
          return;
        }
      }
      node = node.parentElement;
    }
  }, false);

  document.addEventListener('keydown', function(event) {
    if (event.defaultPrevented) return;
    if (event.key === 'ArrowLeft' && step(-1)) event.preventDefault();
    if (event.key === 'ArrowRight' && step(1)) event.preventDefault();
    if (event.key === 'Home' && goHome()) event.preventDefault();
  }, false);
})();
</script>`;
}
