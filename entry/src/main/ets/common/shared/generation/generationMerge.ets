import { ParsedFileEntry } from '../../../model/ChatTypes';

/** 将任意 CSS/JS 归并为根目录 styles.css / script.js */
export function normalizeSharedAssetPaths(files: ParsedFileEntry[]): ParsedFileEntry[] {
  const normalized: ParsedFileEntry[] = [];
  let cssContent = '';
  let jsContent = '';
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const lowerPath = file.relativePath.toLowerCase();
    if (lowerPath.endsWith('.css')) {
      cssContent = cssContent.length === 0 ? file.content : `${cssContent}\n\n${file.content}`;
      continue;
    }
    if (lowerPath.endsWith('.js') && lowerPath !== 'script.js') {
      jsContent = jsContent.length === 0 ? file.content : `${jsContent}\n\n${file.content}`;
      continue;
    }
    if (lowerPath === 'script.js') {
      jsContent = file.content.length > 0 ? file.content : jsContent;
      continue;
    }
    normalized.push(file);
  }
  if (cssContent.length > 0) {
    normalized.push(new ParsedFileEntry('styles.css', cssContent));
  }
  if (jsContent.length > 0) {
    normalized.push(new ParsedFileEntry('script.js', jsContent));
  }
  return normalized;
}

export function mergeParsedFiles(baseFiles: ParsedFileEntry[], patchFiles: ParsedFileEntry[]): ParsedFileEntry[] {
  const merged: ParsedFileEntry[] = [];
  const indexByPath: Map<string, number> = new Map();
  for (let i = 0; i < baseFiles.length; i++) {
    const path = baseFiles[i].relativePath;
    indexByPath.set(path, merged.length);
    merged.push(baseFiles[i]);
  }
  for (let i = 0; i < patchFiles.length; i++) {
    const path = patchFiles[i].relativePath;
    const existingIndex = indexByPath.get(path);
    if (existingIndex === undefined) {
      indexByPath.set(path, merged.length);
      merged.push(patchFiles[i]);
    } else {
      merged[existingIndex] = patchFiles[i];
    }
  }
  return merged;
}
