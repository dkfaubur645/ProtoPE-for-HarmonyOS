export function stripWebSearchArtifacts(content: string): string {
  if (content.length === 0) {
    return content;
  }
  let result = content;
  result = result.replace(/<websource\b[^>]*>[\s\S]*?<\/websource>/gi, '');
  result = result.replace(/<web_source\b[^>]*>[\s\S]*?<\/web_source>/gi, '');
  result = result.replace(/<source_group_web_\d+\b[^>]*\/?>/gi, '');
  result = result.replace(/\n{3,}/g, '\n\n');
  return result;
}

export function sanitizeSearchSnippet(text: string): string {
  return stripWebSearchArtifacts(text).trim();
}
