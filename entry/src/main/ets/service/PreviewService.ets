import { hilog } from '@kit.PerformanceAnalysisKit';
import { buildPreviewRuntimeScript } from '../common/shared/preview/previewRuntime';
import { resolveHtmlAssetPath } from '../common/shared/preview/resolveHtmlAssetPath';
import { buildPreviewInteractionScript } from '../common/shared/preview/previewInteraction';
import { ContentOverride } from '../model/PreviewTypes';
import { FileService } from './FileService';

const TAG: string = 'PreviewService';
const DOMAIN: number = 0x0000;

/** 预览 HTML 构建与资源解析，对齐 spec §12.1 */
export class PreviewService {
  static getBaseUrl(projectRoot: string): string {
    if (projectRoot.startsWith('file://')) {
      return projectRoot.endsWith('/') ? projectRoot : `${projectRoot}/`;
    }
    return `file://${projectRoot}/`;
  }

  static resolvePreviewNavigationUrl(rawUrl: string, projectRoot: string): string {
    let pathPart = rawUrl.trim();
    if (pathPart.length === 0 || pathPart.startsWith('#') || PreviewService.isExternalUrl(pathPart)) {
      return '';
    }
    if (pathPart.startsWith('about:')) {
      return '';
    }
    const hashIdx = pathPart.indexOf('#');
    let hashPart = '';
    if (hashIdx >= 0) {
      hashPart = pathPart.substring(hashIdx);
      pathPart = pathPart.substring(0, hashIdx);
    }
    const queryIdx = pathPart.indexOf('?');
    let queryPart = '';
    if (queryIdx >= 0) {
      queryPart = pathPart.substring(queryIdx);
      pathPart = pathPart.substring(0, queryIdx);
    }
    if (pathPart.length === 0 || pathPart.startsWith('about:')) {
      return '';
    }
    if (pathPart.indexOf(':') > 0 && !pathPart.startsWith('file://')) {
      return '';
    }
    if (pathPart.startsWith('file://')) {
      pathPart = pathPart.substring('file://'.length);
    }
    try {
      pathPart = decodeURI(pathPart);
    } catch (_error) {
    }
    const normalizedRoot = projectRoot.replace(/\\/g, '/').replace(/\/+$/, '');
    let relativePath = pathPart.replace(/\\/g, '/');
    if (relativePath.startsWith(`${normalizedRoot}/`)) {
      relativePath = relativePath.substring(normalizedRoot.length + 1);
    }
    relativePath = PreviewService.normalizePagePath(relativePath);
    if (!PreviewService.isPreviewableHtml(relativePath)) {
      return '';
    }
    return `${relativePath}${queryPart}${hashPart}`;
  }

  static isExternalUrl(url: string): boolean {
    const lower = url.toLowerCase();
    return lower.startsWith('http://') || lower.startsWith('https://') || lower.startsWith('//');
  }

  static findOverride(overrides: ContentOverride[], relativePath: string): string | null {
    for (let i = 0; i < overrides.length; i++) {
      if (overrides[i].relativePath === relativePath) {
        return overrides[i].content;
      }
    }
    return null;
  }

  static async resolveFileContent(
    relativePath: string,
    projectRoot: string,
    overrides: ContentOverride[],
    pagePath: string = ''
  ): Promise<string> {
    let resolvedPath = PreviewService.normalizePagePath(relativePath);
    if (pagePath.length > 0 && relativePath !== pagePath) {
      const mapped = resolveHtmlAssetPath(pagePath, projectRoot, relativePath);
      if (mapped !== null) {
        resolvedPath = mapped;
      }
    }
    const overrideContent = PreviewService.findOverride(overrides, resolvedPath);
    if (overrideContent !== null) {
      return overrideContent;
    }
    const absPath = FileService.joinPath(projectRoot, resolvedPath);
    return await FileService.readText(absPath);
  }

  /** 从 pagePath 提取用于读盘的 HTML 相对路径（去掉 query/hash） */
  static getPageFilePath(pagePath: string): string {
    let pathPart = pagePath.split('#')[0];
    const queryIdx = pathPart.indexOf('?');
    if (queryIdx >= 0) {
      pathPart = pathPart.substring(0, queryIdx);
    }
    return PreviewService.normalizePagePath(pathPart);
  }


  static async buildPreviewHtml(
    filePath: string,
    pagePath: string,
    projectRoot: string,
    overrides: ContentOverride[]
  ): Promise<string> {
    let html = await PreviewService.resolveFileContent(filePath, projectRoot, overrides, filePath);
    html = PreviewService.stripMarkdownCodeFence(html);
    html = await PreviewService.inlineStylesheets(html, filePath, projectRoot, overrides);
    html = await PreviewService.inlineScripts(html, filePath, projectRoot, overrides);
    html = PreviewService.injectPreviewHead(html, pagePath, projectRoot);
    return html;
  }

  static stripMarkdownCodeFence(content: string): string {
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

  static buildPreviewStabilityStyle(): string {
    return '<style data-protope-preview-stability="true">a,button,[role="button"],[data-href],[data-url],[data-target],[data-page],[data-screen],[data-view],[onclick]{animation-iteration-count:1!important;will-change:auto!important;}a:hover,button:hover,[role="button"]:hover,[data-href]:hover,[data-url]:hover,[data-target]:hover,[data-page]:hover,[data-screen]:hover,[data-view]:hover{animation:none!important;}</style>';
  }

  static injectPreviewHead(html: string, pagePath: string, projectRoot: string): string {
    const styleInjection = PreviewService.buildPreviewStabilityStyle();
    const baseHref = PreviewService.getBaseUrl(projectRoot);
    const baseTag = `<base href="${baseHref}" data-protope-preview-base="true">`;
    const scriptInjection =
      `<script>${buildPreviewRuntimeScript(pagePath)}</script>` +
      `<script>${buildPreviewInteractionScript(pagePath)}</script>`;
    let result = PreviewService.removePreviewBaseTags(html);
    const headClose = result.indexOf('</head>');
    const headPayload = `${baseTag}${styleInjection}`;
    if (headClose >= 0) {
      result = result.substring(0, headClose) + headPayload + result.substring(headClose);
    } else {
      const headOpen = result.indexOf('<head>');
      if (headOpen >= 0) {
        const insertAt = headOpen + '<head>'.length;
        result = result.substring(0, insertAt) + headPayload + result.substring(insertAt);
      } else {
        result = `<!DOCTYPE html><html><head>${headPayload}</head><body>${result}</body></html>`;
      }
    }
    const bodyClose = result.lastIndexOf('</body>');
    if (bodyClose >= 0) {
      return result.substring(0, bodyClose) + scriptInjection + result.substring(bodyClose);
    }
    return `${result}${scriptInjection}`;
  }

  static removePreviewBaseTags(html: string): string {
    return html.replace(/<base\b[^>]*>/gi, '');
  }

  static async inlineStylesheets(
    html: string,
    pagePath: string,
    projectRoot: string,
    overrides: ContentOverride[]
  ): Promise<string> {
    let result = html;
    let searchFrom = 0;
    while (searchFrom < result.length) {
      const linkIdx = result.indexOf('<link', searchFrom);
      if (linkIdx < 0) {
        break;
      }
      const tagEnd = result.indexOf('>', linkIdx);
      if (tagEnd < 0) {
        break;
      }
      const tagText = result.substring(linkIdx, tagEnd + 1);
      const href = PreviewService.extractAttribute(tagText, 'href');
      searchFrom = tagEnd + 1;
      if (href.length === 0 || PreviewService.isExternalUrl(href)) {
        continue;
      }
      if (!href.toLowerCase().split('?')[0].split('#')[0].endsWith('.css')) {
        continue;
      }
      const cssContent = await PreviewService.resolveFileContent(href, projectRoot, overrides, pagePath);
      const resolved = resolveHtmlAssetPath(pagePath, projectRoot, href) ?? href;
      const styleTag = `<style data-protope-path="${resolved}">\n${cssContent}\n</style>`;
      result = result.substring(0, linkIdx) + styleTag + result.substring(tagEnd + 1);
      searchFrom = linkIdx + styleTag.length;
    }
    return result;
  }

  static async inlineScripts(
    html: string,
    pagePath: string,
    projectRoot: string,
    overrides: ContentOverride[]
  ): Promise<string> {
    let result = html;
    let searchFrom = 0;
    while (searchFrom < result.length) {
      const scriptIdx = result.indexOf('<script', searchFrom);
      if (scriptIdx < 0) {
        break;
      }
      const closeIdx = result.indexOf('</script>', scriptIdx);
      if (closeIdx < 0) {
        break;
      }
      const blockEnd = closeIdx + '</script>'.length;
      const blockText = result.substring(scriptIdx, blockEnd);
      const tagEnd = result.indexOf('>', scriptIdx);
      if (tagEnd < 0 || tagEnd >= blockEnd) {
        searchFrom = blockEnd;
        continue;
      }
      const tagText = result.substring(scriptIdx, tagEnd + 1);
      const src = PreviewService.extractAttribute(tagText, 'src');
      searchFrom = blockEnd;
      if (src.length === 0 || PreviewService.isExternalUrl(src)) {
        continue;
      }
      if (!src.toLowerCase().split('?')[0].split('#')[0].endsWith('.js')) {
        continue;
      }
      const jsContent = await PreviewService.resolveFileContent(src, projectRoot, overrides, pagePath);
      const resolved = resolveHtmlAssetPath(pagePath, projectRoot, src) ?? src;
      const inlineTag = `<script data-protope-path="${resolved}">\n${jsContent}\n</script>`;
      result = result.substring(0, scriptIdx) + inlineTag + result.substring(blockEnd);
      searchFrom = scriptIdx + inlineTag.length;
    }
    return result;
  }

  static extractAttribute(tagText: string, attrName: string): string {
    const patterns: string[] = [`${attrName}="`, `${attrName}='`];
    for (let p = 0; p < patterns.length; p++) {
      const pattern = patterns[p];
      const start = tagText.indexOf(pattern);
      if (start < 0) {
        continue;
      }
      const quote = pattern.charAt(pattern.length - 1);
      const valueStart = start + pattern.length;
      const valueEnd = tagText.indexOf(quote, valueStart);
      if (valueEnd > valueStart) {
        return tagText.substring(valueStart, valueEnd);
      }
    }
    return '';
  }

  static normalizePagePath(rawPath: string): string {
    let path = rawPath.replace(/\\/g, '/');
    while (path.startsWith('./')) {
      path = path.substring(2);
    }
    while (path.startsWith('/')) {
      path = path.substring(1);
    }
    return path;
  }

  static isPreviewableHtml(relativePath: string): boolean {
    return relativePath.toLowerCase().endsWith('.html');
  }

  static hasPreviewPageTarget(projectRoot: string, pagePath: string): boolean {
    if (projectRoot.length === 0) {
      return false;
    }
    const filePath = PreviewService.getPageFilePath(pagePath);
    return filePath.length > 0 && PreviewService.isPreviewableHtml(filePath);
  }

  static async previewPageExists(
    projectRoot: string,
    pagePath: string,
    overrides: ContentOverride[]
  ): Promise<boolean> {
    if (!PreviewService.hasPreviewPageTarget(projectRoot, pagePath)) {
      return false;
    }
    const filePath = PreviewService.getPageFilePath(pagePath);
    if (PreviewService.findOverride(overrides, filePath) !== null) {
      return true;
    }
    const absPath = FileService.joinPath(projectRoot, filePath);
    return await FileService.exists(absPath);
  }
}
