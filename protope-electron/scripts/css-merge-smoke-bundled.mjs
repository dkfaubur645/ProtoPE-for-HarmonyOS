// src/shared/ai/cssMerge.ts
import postcss from "postcss";
function normalizeSelectorList(selector) {
  return selector.split(",").map((part) => part.trim().replace(/\s+/g, " ")).filter(Boolean).sort().join(",");
}
function ruleKey(node) {
  return `rule:${normalizeSelectorList(node.selector)}`;
}
function innerSelectorsSignature(container) {
  const selectors = [];
  container.walkRules((rule) => {
    if (rule.parent && rule.parent !== container) return;
    selectors.push(normalizeSelectorList(rule.selector));
  });
  selectors.sort();
  return selectors.join("|");
}
function atRuleKey(node) {
  const name = node.name.toLowerCase();
  const params = (node.params || "").trim().replace(/\s+/g, " ");
  if (name === "keyframes" || name === "-webkit-keyframes") {
    return `keyframes:${params}`;
  }
  if (name === "media") {
    return `media:${params}:${innerSelectorsSignature(node)}`;
  }
  if (name === "supports") {
    return `supports:${params}:${innerSelectorsSignature(node)}`;
  }
  if (name === "font-face") {
    let src = "";
    node.walkDecls("src", (decl) => {
      src = decl.value;
    });
    if (src) return `fontface:${src.replace(/\s+/g, " ")}`;
    const decls = [];
    node.walkDecls((decl) => {
      decls.push(`${decl.prop}:${decl.value}`);
    });
    return `fontface:${decls.sort().join(";")}`;
  }
  if (name === "import") {
    return `import:${params}`;
  }
  if (name === "charset" || name === "namespace") {
    return `${name}:${params}`;
  }
  return `at:${name}:${params}:${innerSelectorsSignature(node)}`;
}
function nodeKey(node) {
  if (node.type === "rule") return ruleKey(node);
  if (node.type === "atrule") return atRuleKey(node);
  return null;
}
function mergeCssContent(oldCss, newCss) {
  const oldTrimmed = (oldCss ?? "").trim();
  const newTrimmed = (newCss ?? "").trim();
  if (!oldTrimmed) return newCss;
  if (!newTrimmed) return oldCss;
  let oldRoot;
  let newRoot;
  try {
    oldRoot = postcss.parse(oldCss);
    newRoot = postcss.parse(newCss);
  } catch {
    return newCss;
  }
  const newKeys = /* @__PURE__ */ new Set();
  for (const child of newRoot.nodes) {
    const key = nodeKey(child);
    if (key) newKeys.add(key);
  }
  const oldByKey = /* @__PURE__ */ new Map();
  const oldOrder = [];
  for (const child of oldRoot.nodes) {
    const key = nodeKey(child);
    if (key) oldByKey.set(key, child);
    oldOrder.push(child);
  }
  const merged = postcss.root();
  for (const child of oldOrder) {
    const key = nodeKey(child);
    if (key && newKeys.has(key)) continue;
    merged.append(child.clone());
  }
  for (const child of newRoot.nodes) {
    merged.append(child.clone());
  }
  return merged.toString();
}

// scripts/css-merge-smoke-entry.ts
var results = [];
function assert(name, pass, detail) {
  results.push({ name, pass, detail });
  console.log(pass ? "PASS" : "FAIL", name, detail ?? "");
}
function norm(css) {
  return css.replace(/\s+/g, " ").trim();
}
{
  const oldCss = `.header { color: red; }
.footer { color: blue; }
.btn { padding: 4px; }`;
  const newCss = `.header { color: green; }
.modal { display: none; }`;
  const out = mergeCssContent(oldCss, newCss);
  assert("header replaced (new wins)", out.includes(".header") && out.includes("green") && !out.includes("color: red"));
  assert("footer preserved", out.includes(".footer") && out.includes("blue"));
  assert("btn preserved", out.includes(".btn") && out.includes("padding: 4px"));
  assert("modal appended", out.includes(".modal"));
}
{
  const oldCss = `@keyframes spin { from { transform: rotate(0); } to { transform: rotate(360deg); } }`;
  const newCss = `@keyframes pulse { 0% { opacity: 1; } 100% { opacity: 0; } }`;
  const out = mergeCssContent(oldCss, newCss);
  assert("old keyframes spin preserved", out.includes("@keyframes spin"));
  assert("new keyframes pulse appended", out.includes("@keyframes pulse"));
}
{
  const oldCss = `@media (max-width: 600px) { .btn { font-size: 12px; } }`;
  const newCss = `@media (min-width: 1200px) { .btn { font-size: 20px; } }`;
  const out = mergeCssContent(oldCss, newCss);
  assert("old media preserved", out.includes("max-width: 600px") && out.includes("font-size: 12px"));
  assert("new media appended", out.includes("min-width: 1200px") && out.includes("font-size: 20px"));
}
{
  const oldCss = `.card { padding: 8px; color: red; }`;
  const newCss = `.card { color: green; padding: 12px; }`;
  const out = mergeCssContent(oldCss, newCss);
  assert("card declarations replaced", out.includes("color: green") && out.includes("padding: 12px") && !out.includes("red"));
}
{
  const oldCss = `.a, .b { color: red; }`;
  const newCss = `.b, .a { color: blue; }`;
  const out = mergeCssContent(oldCss, newCss);
  assert("selector list order-insensitive match", !out.includes("red") && out.includes("blue"));
}
{
  const oldCss = `.x { color: red; }`;
  const newCss = `.broken { color: ; ;;; ;`;
  const out = mergeCssContent(oldCss, newCss);
  assert("parse-lenient returns string", typeof out === "string" && out.length > 0);
}
{
  assert("empty old returns new", norm(mergeCssContent("", ".x { color: red; }")) === ".x { color: red; }");
}
{
  assert("empty new returns old", norm(mergeCssContent(".x { color: red; }", "")) === ".x { color: red; }");
}
{
  const oldCss = `@font-face { font-family: A; src: url("a.woff2"); }`;
  const newCss = `@font-face { font-family: A2; src: url("a.woff2"); }`;
  const out = mergeCssContent(oldCss, newCss);
  assert("font-face same src deduped (new wins)", out.includes("font-family: A2") && !out.includes("font-family: A;"));
}
{
  const oldCss = `@import url("reset.css"); .x { color: red; }`;
  const newCss = `.y { color: blue; }`;
  const out = mergeCssContent(oldCss, newCss);
  assert("@import preserved", out.includes('@import url("reset.css")'));
  assert("old .x preserved", out.includes(".x") && out.includes("color: red"));
  assert("new .y appended", out.includes(".y") && out.includes("color: blue"));
}
{
  const oldCss = [
    "body { margin: 0; font-family: sans-serif; }",
    ".sidebar { width: 240px; background: #111; color: #fff; }",
    ".content { padding: 24px; }",
    ".btn-primary { background: #2563eb; color: #fff; padding: 8px 16px; border-radius: 4px; }",
    ".footer { text-align: center; padding: 16px; color: #888; }"
  ].join("\n");
  const newCss = `.btn-primary { background: #16a34a; color: #fff; padding: 10px 20px; border-radius: 8px; }`;
  const out = mergeCssContent(oldCss, newCss);
  for (const cls of ["body", ".sidebar", ".content", ".footer"]) {
    assert(`partial CSS merge: ${cls} preserved`, out.includes(cls));
  }
  assert("partial CSS merge: btn-primary updated to green", out.includes("#16a34a") && !out.includes("#2563eb"));
}
{
  const oldCss = `:root { --color-x: red; --color-y: blue; }`;
  const newCss = `:root { --color-z: green; }`;
  const out = mergeCssContent(oldCss, newCss);
  assert(":root same-selector replaced (intended, full re-emit needed for var addition)", out.includes("--color-z"));
}
var failed = results.filter((c) => !c.pass);
if (failed.length > 0) {
  console.log("\n=== FAILED:", failed.length, "/", results.length);
  process.exit(1);
} else {
  console.log("\n=== ALL PASS:", results.length);
}
