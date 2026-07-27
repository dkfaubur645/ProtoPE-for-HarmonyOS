import { ParsedFileEntry } from '../../../model/ChatTypes';

export class ProjectFileEntry {
  path: string = '';
  content: string = '';

  constructor(path: string, content: string) {
    this.path = path;
    this.content = content;
  }
}

export class CanonicalProjectFiles {
  html: string = '';
  css: string = '';
  js: string = '';
  paths: string[] = [];
}

function normalizePath(filePath: string): string {
  return filePath.replace(/\\/g, '/').replace(/^\/+/, '');
}

function depth(filePath: string): number {
  return normalizePath(filePath).split('/').filter((part: string) => part.length > 0).length;
}

function pickShallowest(paths: string[], preferredNames: string[] = []): string {
  if (paths.length === 0) {
    return '';
  }
  for (let i = 0; i < preferredNames.length; i++) {
    const name = preferredNames[i];
    for (let j = 0; j < paths.length; j++) {
      const base = paths[j].split('/').pop() ?? '';
      if (base.toLowerCase() === name.toLowerCase()) {
        return normalizePath(paths[j]);
      }
    }
  }
  const sorted = paths.slice().sort((a: string, b: string) => {
    const depthDiff = depth(a) - depth(b);
    if (depthDiff !== 0) {
      return depthDiff;
    }
    return a.localeCompare(b);
  });
  return normalizePath(sorted[0]);
}

export function resolveCanonicalProjectFiles(
  projectFiles: ProjectFileEntry[]
): CanonicalProjectFiles | null {
  const paths: string[] = [];
  for (let i = 0; i < projectFiles.length; i++) {
    const path = normalizePath(projectFiles[i].path);
    if (/\.(html|css|js)$/i.test(path)) {
      paths.push(path);
    }
  }
  if (paths.length === 0) {
    return null;
  }
  const canonical = new CanonicalProjectFiles();
  canonical.html = pickShallowest(paths.filter((p: string) => /\.html$/i.test(p)), ['index.html']);
  canonical.css = pickShallowest(paths.filter((p: string) => /\.css$/i.test(p)), ['styles.css', 'style.css']);
  canonical.js = pickShallowest(paths.filter((p: string) => /\.js$/i.test(p)), ['script.js']);
  canonical.paths = paths;
  return canonical;
}

function pickBestGeneratedFile(files: ParsedFileEntry[], canonicalPath: string): ParsedFileEntry | null {
  if (files.length === 0) {
    return null;
  }
  if (files.length === 1) {
    return files[0];
  }
  if (canonicalPath.length > 0) {
    for (let i = 0; i < files.length; i++) {
      if (normalizePath(files[i].relativePath) === normalizePath(canonicalPath)) {
        return files[i];
      }
    }
  }
  let best = files[0];
  for (let i = 1; i < files.length; i++) {
    if (files[i].content.length > best.content.length) {
      best = files[i];
    }
  }
  return best;
}

export function normalizeGeneratedToCanonical(
  generated: ParsedFileEntry[],
  canonical: CanonicalProjectFiles | null
): ParsedFileEntry[] {
  if (canonical === null || generated.length === 0) {
    return generated;
  }
  const htmlFiles: ParsedFileEntry[] = [];
  const cssFiles: ParsedFileEntry[] = [];
  const jsFiles: ParsedFileEntry[] = [];
  for (let i = 0; i < generated.length; i++) {
    const file = generated[i];
    if (/\.html$/i.test(file.relativePath)) {
      htmlFiles.push(file);
    } else if (/\.css$/i.test(file.relativePath)) {
      cssFiles.push(file);
    } else if (/\.js$/i.test(file.relativePath)) {
      jsFiles.push(file);
    }
  }
  const normalized: ParsedFileEntry[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < htmlFiles.length; i++) {
    const path = normalizePath(htmlFiles[i].relativePath);
    if (seen.has(path)) {
      continue;
    }
    seen.add(path);
    normalized.push(new ParsedFileEntry(path, htmlFiles[i].content));
  }
  const css = pickBestGeneratedFile(cssFiles, canonical.css);
  if (css !== null && canonical.css.length > 0) {
    normalized.push(new ParsedFileEntry(canonical.css, css.content));
  } else {
    for (let i = 0; i < cssFiles.length; i++) {
      const path = normalizePath(cssFiles[i].relativePath);
      if (seen.has(path)) {
        continue;
      }
      seen.add(path);
      normalized.push(new ParsedFileEntry(path, cssFiles[i].content));
    }
  }
  const js = pickBestGeneratedFile(jsFiles, canonical.js);
  if (js !== null && canonical.js.length > 0) {
    normalized.push(new ParsedFileEntry(canonical.js, js.content));
  } else {
    for (let i = 0; i < jsFiles.length; i++) {
      const path = normalizePath(jsFiles[i].relativePath);
      if (seen.has(path)) {
        continue;
      }
      seen.add(path);
      normalized.push(new ParsedFileEntry(path, jsFiles[i].content));
    }
  }
  return normalized.length > 0 ? normalized : generated;
}

export function buildCanonicalFilesInstruction(canonical: CanonicalProjectFiles): string {
  const htmlPages: string[] = [];
  for (let i = 0; i < canonical.paths.length; i++) {
    if (/\.html$/i.test(canonical.paths[i])) {
      htmlPages.push(canonical.paths[i]);
    }
  }
  const lines: string[] = [
    '## 项目布局（多页原型）',
    `- 入口 HTML（预览首页）：${canonical.html.length > 0 ? canonical.html : 'index.html'}`,
    htmlPages.length > 0 ? `- 项目中 HTML 页面：${htmlPages.join(', ')}` : '- 尚无 HTML 页面',
    canonical.css.length > 0 ? `- 共享 CSS：${canonical.css}` : '- 共享 CSS：styles.css',
    canonical.js.length > 0 ? `- 共享 JS：${canonical.js}` : '- 共享 JS：script.js',
    '',
    '生成代码时：',
    '- index.html 保持主入口',
    '- 额外屏幕用独立 .html 文件',
    '- 每个 HTML 链接相同的 styles.css 与 script.js',
    '- CSS/JS 必须写入共享文件，禁止在 HTML 中内联样式和业务脚本',
    '- styles.css 必须根据当前需求提供定制视觉风格，script.js 必须根据页面操作项提供真实交互逻辑，禁止空文件或仅默认壳',
    '- 页面间用相对链接跳转（href="other.html"）',
    '- 每个修改的文件在 <files> 中输出完整合并内容'
  ];
  return lines.join('\n');
}
