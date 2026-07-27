const LANGUAGE_LABELS: Record<string, string> = {
  javascript: 'JavaScript',
  js: 'JavaScript',
  typescript: 'TypeScript',
  ts: 'TypeScript',
  jsx: 'React JSX',
  tsx: 'React TSX',
  react: 'React',
  html: 'HTML',
  xml: 'XML',
  css: 'CSS',
  scss: 'SCSS',
  sass: 'Sass',
  less: 'Less',
  java: 'Java',
  vue: 'Vue',
  python: 'Python',
  py: 'Python',
  go: 'Go',
  golang: 'Go',
  rust: 'Rust',
  rs: 'Rust',
  bash: 'Bash',
  sh: 'Shell',
  shell: 'Shell',
  zsh: 'Shell',
  json: 'JSON',
  yaml: 'YAML',
  yml: 'YAML',
  sql: 'SQL',
  csharp: 'C#',
  cs: 'C#',
  cpp: 'C++',
  'c++': 'C++',
  c: 'C',
  php: 'PHP',
  ruby: 'Ruby',
  rb: 'Ruby',
  swift: 'Swift',
  kotlin: 'Kotlin',
  kt: 'Kotlin',
  markdown: 'Markdown',
  md: 'Markdown',
  dockerfile: 'Dockerfile',
  docker: 'Dockerfile',
  makefile: 'Makefile',
  graphql: 'GraphQL',
  gql: 'GraphQL',
  dart: 'Dart',
  lua: 'Lua',
  perl: 'Perl',
  pl: 'Perl',
  r: 'R',
  matlab: 'MATLAB',
  objectivec: 'Objective-C',
  objc: 'Objective-C',
  scala: 'Scala',
  haskell: 'Haskell',
  hs: 'Haskell',
  elixir: 'Elixir',
  ex: 'Elixir',
  erlang: 'Erlang',
  clojure: 'Clojure',
  clj: 'Clojure',
  powershell: 'PowerShell',
  ps: 'PowerShell',
  ps1: 'PowerShell',
  plaintext: 'Text',
  text: 'Text',
  txt: 'Text'
}

const HIGHLIGHT_ALIASES: Record<string, string> = {
  js: 'javascript',
  ts: 'typescript',
  jsx: 'javascript',
  tsx: 'typescript',
  py: 'python',
  rb: 'ruby',
  cs: 'csharp',
  'c++': 'cpp',
  sh: 'bash',
  shell: 'bash',
  zsh: 'bash',
  yml: 'yaml',
  md: 'markdown',
  react: 'javascript',
  vue: 'xml',
  gql: 'graphql',
  pl: 'perl',
  hs: 'haskell',
  ex: 'elixir',
  clj: 'clojure',
  ps: 'powershell',
  ps1: 'powershell',
  rs: 'rust',
  kt: 'kotlin',
  golang: 'go',
  txt: 'plaintext',
  text: 'plaintext'
}

export function normalizeLanguageId(language: string): string {
  return language.toLowerCase().trim().replace(/^language-/, '')
}

export function resolveHighlightLanguage(language: string): string {
  const normalized = normalizeLanguageId(language)
  if (!normalized) return 'plaintext'
  return HIGHLIGHT_ALIASES[normalized] ?? normalized
}

export function getLanguageLabel(language: string): string {
  const normalized = normalizeLanguageId(language)
  if (!normalized) return 'Text'
  return LANGUAGE_LABELS[normalized] ?? normalized.toUpperCase()
}

export function extractCodeText(value: unknown): string {
  if (typeof value === 'string') return value.replace(/\n$/, '')
  if (Array.isArray(value)) return value.map(extractCodeText).join('').replace(/\n$/, '')
  if (value && typeof value === 'object' && 'props' in value) {
    const props = (value as { props?: { children?: unknown } }).props
    return extractCodeText(props?.children)
  }
  return String(value ?? '').replace(/\n$/, '')
}
