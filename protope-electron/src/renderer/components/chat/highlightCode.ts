import hljs from 'highlight.js/lib/core'
import javascript from 'highlight.js/lib/languages/javascript'
import typescript from 'highlight.js/lib/languages/typescript'
import css from 'highlight.js/lib/languages/css'
import xml from 'highlight.js/lib/languages/xml'
import json from 'highlight.js/lib/languages/json'
import python from 'highlight.js/lib/languages/python'
import java from 'highlight.js/lib/languages/java'
import bash from 'highlight.js/lib/languages/bash'
import sql from 'highlight.js/lib/languages/sql'
import yaml from 'highlight.js/lib/languages/yaml'
import markdown from 'highlight.js/lib/languages/markdown'
import go from 'highlight.js/lib/languages/go'
import rust from 'highlight.js/lib/languages/rust'
import cpp from 'highlight.js/lib/languages/cpp'
import csharp from 'highlight.js/lib/languages/csharp'
import php from 'highlight.js/lib/languages/php'
import ruby from 'highlight.js/lib/languages/ruby'
import swift from 'highlight.js/lib/languages/swift'
import kotlin from 'highlight.js/lib/languages/kotlin'
import graphql from 'highlight.js/lib/languages/graphql'
import dart from 'highlight.js/lib/languages/dart'
import lua from 'highlight.js/lib/languages/lua'
import perl from 'highlight.js/lib/languages/perl'
import r from 'highlight.js/lib/languages/r'
import objectivec from 'highlight.js/lib/languages/objectivec'
import scala from 'highlight.js/lib/languages/scala'
import haskell from 'highlight.js/lib/languages/haskell'
import elixir from 'highlight.js/lib/languages/elixir'
import erlang from 'highlight.js/lib/languages/erlang'
import clojure from 'highlight.js/lib/languages/clojure'
import powershell from 'highlight.js/lib/languages/powershell'
import dockerfile from 'highlight.js/lib/languages/dockerfile'
import { resolveHighlightLanguage } from '@shared/code/languageLabels'

const registered = new Set<string>()

function registerLanguage(name: string, language: Parameters<typeof hljs.registerLanguage>[1]) {
  if (registered.has(name)) return
  hljs.registerLanguage(name, language)
  registered.add(name)
}

registerLanguage('javascript', javascript)
registerLanguage('typescript', typescript)
registerLanguage('css', css)
registerLanguage('xml', xml)
registerLanguage('json', json)
registerLanguage('python', python)
registerLanguage('java', java)
registerLanguage('bash', bash)
registerLanguage('sql', sql)
registerLanguage('yaml', yaml)
registerLanguage('markdown', markdown)
registerLanguage('go', go)
registerLanguage('rust', rust)
registerLanguage('cpp', cpp)
registerLanguage('csharp', csharp)
registerLanguage('php', php)
registerLanguage('ruby', ruby)
registerLanguage('swift', swift)
registerLanguage('kotlin', kotlin)
registerLanguage('graphql', graphql)
registerLanguage('dart', dart)
registerLanguage('lua', lua)
registerLanguage('perl', perl)
registerLanguage('r', r)
registerLanguage('objectivec', objectivec)
registerLanguage('scala', scala)
registerLanguage('haskell', haskell)
registerLanguage('elixir', elixir)
registerLanguage('erlang', erlang)
registerLanguage('clojure', clojure)
registerLanguage('powershell', powershell)
registerLanguage('dockerfile', dockerfile)

export function highlightCode(code: string, language: string): { html: string; language: string } {
  const resolved = resolveHighlightLanguage(language)

  if (resolved !== 'plaintext' && hljs.getLanguage(resolved)) {
    try {
      const result = hljs.highlight(code, { language: resolved, ignoreIllegals: true })
      return { html: result.value, language: result.language ?? resolved }
    } catch {
      // fall through
    }
  }

  const auto = hljs.highlightAuto(code)
  return { html: auto.value, language: auto.language ?? 'plaintext' }
}
