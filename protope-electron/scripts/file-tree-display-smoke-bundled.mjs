// src/renderer/components/file-tree/tree-utils.ts
function filterTreeForDisplay(nodes, options) {
  const { htmlOnly: htmlOnly2 = false } = options;
  if (!htmlOnly2) return nodes;
  const recurse = (list) => {
    const result = [];
    for (const node of list) {
      if (node.type === "file") {
        const ext = node.extension?.toLowerCase();
        if (ext === ".html" || ext === ".htm") result.push(node);
        continue;
      }
      const children = recurse(node.children ?? []);
      if (children.length === 0) {
        continue;
      }
      result.push({ ...node, children });
    }
    return result;
  };
  return recurse(nodes);
}

// scripts/file-tree-display-smoke-entry.ts
var results = [];
function assert(name, pass, detail) {
  results.push({ name, pass, detail });
  console.log(pass ? "PASS" : "FAIL", name, detail ?? "");
}
function makeFile(name, ext) {
  return {
    id: name,
    name,
    path: `/p/${name}`,
    type: "file",
    extension: ext
  };
}
function makeDir(name, children) {
  return {
    id: name,
    name,
    path: `/p/${name}`,
    type: "directory",
    children
  };
}
var tree = [
  makeFile("index.html", ".html"),
  makeFile("styles.css", ".css"),
  makeFile("script.js", ".js"),
  makeDir("assets", [
    makeFile("users.json", ".json"),
    makeFile("menu.svg", ".svg"),
    makeFile("hero.png", ".png")
  ]),
  makeDir("pages", [
    makeFile("login.html", ".html"),
    makeFile("admin.html", ".html")
  ]),
  makeDir("empty-non-html", [
    makeFile("data.csv", ".csv")
  ])
];
var fullView = filterTreeForDisplay(tree, {});
assert("default \u663E\u793A\u5168\u90E8\u6839\u8282\u70B9 6 \u4E2A", fullView.length === 6);
var htmlOnly = filterTreeForDisplay(tree, { htmlOnly: true });
var rootHtml = htmlOnly.filter((n) => n.type === "file").map((n) => n.name);
assert("htmlOnly: \u6839\u53EA\u5269 index.html", rootHtml.length === 1 && rootHtml[0] === "index.html");
var pagesNode = htmlOnly.find((n) => n.name === "pages");
assert("htmlOnly: pages \u6587\u4EF6\u5939\u4FDD\u7559", !!pagesNode);
assert(
  "htmlOnly: pages \u4E0B 2 \u4E2A html",
  pagesNode?.children?.length === 2 && pagesNode.children?.every((c) => c.name.endsWith(".html"))
);
var assetsNode = htmlOnly.find((n) => n.name === "assets");
assert("htmlOnly: assets \u6587\u4EF6\u5939\u88AB\u9690\u85CF\uFF08\u65E0 html \u5B50\u9879\uFF09", !assetsNode);
var emptyNode = htmlOnly.find((n) => n.name === "empty-non-html");
assert("htmlOnly: \u975E html \u5B50\u9879\u76EE\u5F55\u88AB\u9690\u85CF", !emptyNode);
var failed = results.filter((c) => !c.pass);
if (failed.length > 0) {
  console.log("\n=== FAILED:", failed.length, "/", results.length);
  process.exit(1);
} else {
  console.log("\n=== ALL PASS:", results.length);
}
