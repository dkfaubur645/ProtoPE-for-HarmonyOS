/** 解析 HTML 页面内相对资源路径（对齐 protope-electron resolveHtmlAssetPath.ts） */

export function normalizePath(p: string): string {
  return p.replace(/\\/g, '/').replace(/\/+$/, '');
}

export function joinPath(...parts: string[]): string {
  const segments: string[] = [];
  let absolute = false;
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (part.length === 0) {
      continue;
    }
    const normalized = part.replace(/\\/g, '/');
    if (i === 0 && normalized.startsWith('/')) {
      absolute = true;
    }
    const pieces = normalized.split('/').filter((piece: string) => piece.length > 0);
    for (let j = 0; j < pieces.length; j++) {
      const piece = pieces[j];
      if (piece === '.') {
        continue;
      }
      if (piece === '..') {
        segments.pop();
        continue;
      }
      segments.push(piece);
    }
  }
  const joined = segments.join('/');
  return absolute ? `/${joined}` : joined;
}

export function getParentPath(filePath: string): string {
  const normalized = filePath.replace(/\\/g, '/');
  const idx = normalized.lastIndexOf('/');
  if (idx <= 0) {
    return '';
  }
  return normalized.slice(0, idx);
}

export function isExternalAssetUrl(url: string): boolean {
  const trimmed = url.trim();
  if (trimmed.length === 0 || trimmed.startsWith('#')) {
    return true;
  }
  if (/^(data:|blob:|javascript:|mailto:|tel:)/i.test(trimmed)) {
    return true;
  }
  if (/^https?:/i.test(trimmed) || trimmed.startsWith('//')) {
    return true;
  }
  return false;
}

function toRelativeProjectPath(absOrRel: string, projectRoot: string): string {
  const normRoot = normalizePath(projectRoot);
  const normPath = normalizePath(absOrRel);
  if (normPath.startsWith(`${normRoot}/`)) {
    return normPath.substring(normRoot.length + 1);
  }
  return normPath.replace(/^\/+/, '');
}

/** 将 HTML 属性 URL 解析为相对项目根的路径 */
export function resolveHtmlAssetPath(
  htmlFilePath: string,
  projectRoot: string,
  rawUrl: string
): string | null {
  const url = rawUrl.trim().split('#')[0].split('?')[0];
  if (isExternalAssetUrl(url)) {
    return null;
  }
  const normRoot = normalizePath(projectRoot);
  if (url.startsWith('/')) {
    const fromRoot = joinPath(normRoot, url.substring(1));
    return toRelativeProjectPath(fromRoot, normRoot);
  }
  const htmlDir = getParentPath(htmlFilePath);
  const base = htmlDir.length > 0 ? htmlDir : '';
  const resolved = base.length > 0 ? joinPath(base, url) : joinPath(url);
  return toRelativeProjectPath(joinPath(normRoot, resolved), normRoot);
}
