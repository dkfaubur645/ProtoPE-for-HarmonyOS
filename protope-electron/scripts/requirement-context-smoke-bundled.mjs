// src/shared/requirements/createRequirementFromContext.ts
function createRequirementFromContext(params) {
  const now = Date.now();
  const scope = params.targetScope;
  return {
    id: crypto.randomUUID(),
    pagePath: params.pagePath,
    targetType: "page",
    targetScope: scope,
    selector: "body",
    tagName: scope === "modal" ? "modal" : scope === "view" ? "view" : "page",
    modalContainerSelector: scope === "modal" ? params.modalContainerSelector : void 0,
    openTriggerSelector: scope === "modal" ? params.openTriggerSelector : void 0,
    viewContextKey: scope === "view" ? params.viewContextKey : void 0,
    name: "",
    description: "",
    descriptionFormat: "markdown",
    attachments: [],
    createdAt: now,
    updatedAt: now
  };
}
function resolveRequirementContextScope(modalContainerSelector, viewContextKey) {
  const modal = modalContainerSelector?.trim();
  if (modal) return "modal";
  const view = viewContextKey?.trim();
  if (view) return "view";
  return "page";
}
function syncDraftToPreviewContext(draft, preview) {
  const scope = resolveRequirementContextScope(
    preview.modalContainerSelector,
    preview.viewContextKey
  );
  const modal = preview.modalContainerSelector?.trim();
  const viewKey = preview.viewContextKey?.trim();
  const openTrigger = preview.openTriggerSelector?.trim();
  return {
    ...draft,
    pagePath: preview.pagePath,
    targetType: "page",
    targetScope: scope,
    selector: "body",
    tagName: scope === "modal" ? "modal" : scope === "view" ? "view" : "page",
    modalContainerSelector: scope === "modal" ? modal : void 0,
    openTriggerSelector: scope === "modal" ? openTrigger : void 0,
    viewContextKey: scope === "view" ? viewKey : void 0
  };
}
function isDraftSyncedToPreviewContext(draft, preview) {
  const synced = syncDraftToPreviewContext(draft, preview);
  return draft.pagePath === synced.pagePath && draft.targetScope === synced.targetScope && (draft.modalContainerSelector ?? void 0) === (synced.modalContainerSelector ?? void 0) && (draft.openTriggerSelector ?? void 0) === (synced.openTriggerSelector ?? void 0) && (draft.viewContextKey ?? void 0) === (synced.viewContextKey ?? void 0);
}

// src/shared/requirements/utils.ts
function requirementMatchesPreviewContext(item, modalContainerSelector, viewContextKey) {
  const modal = modalContainerSelector?.trim();
  const viewKey = viewContextKey?.trim() || null;
  const scope = item.targetScope ?? (item.modalContainerSelector ? "modal" : item.viewContextKey ? "view" : item.targetType === "element" && item.selector !== "body" ? "element" : "page");
  if (modal) {
    if (scope === "modal") return item.modalContainerSelector === modal;
    return false;
  }
  if (scope === "modal") return false;
  if (viewKey) {
    if (scope === "view") return item.viewContextKey === viewKey;
    if (scope === "element") return item.viewContextKey === viewKey;
    return false;
  }
  if (scope === "view") return false;
  if (scope === "element") {
    return !item.viewContextKey && !item.modalContainerSelector;
  }
  return !item.viewContextKey && !item.modalContainerSelector;
}

// scripts/requirement-context-smoke-entry.ts
var results = [];
function assert(name, pass, detail) {
  results.push({ name, pass, detail });
  console.log(pass ? "PASS" : "FAIL", name, detail ?? "");
}
var pagePath = "/project/index.html";
var pageDraft = createRequirementFromContext({
  pagePath,
  targetScope: "page"
});
assert(
  "page draft matches preview without modal/view",
  requirementMatchesPreviewContext(pageDraft, null, null)
);
var viewDraft = syncDraftToPreviewContext(pageDraft, {
  pagePath,
  viewContextKey: "nav:\u8BBE\u7F6E"
});
assert(
  "synced draft uses view scope for nav context",
  viewDraft.targetScope === "view" && viewDraft.viewContextKey === "nav:\u8BBE\u7F6E"
);
assert(
  "synced view draft matches preview nav context",
  requirementMatchesPreviewContext(viewDraft, null, "nav:\u8BBE\u7F6E")
);
var staleViewDraft = createRequirementFromContext({
  pagePath,
  targetScope: "view",
  viewContextKey: "nav:\u9996\u9875"
});
assert(
  "stale view draft fails when preview nav changed",
  requirementMatchesPreviewContext(staleViewDraft, null, "nav:\u8BBE\u7F6E") === false
);
var resynced = syncDraftToPreviewContext(staleViewDraft, {
  pagePath,
  viewContextKey: "nav:\u8BBE\u7F6E"
});
assert(
  "resynced stale draft passes after nav change",
  requirementMatchesPreviewContext(resynced, null, "nav:\u8BBE\u7F6E")
);
var crossPageDraft = syncDraftToPreviewContext(pageDraft, {
  pagePath: "/project/pages/about.html",
  viewContextKey: "nav:\u5173\u4E8E\u6211\u4EEC"
});
assert(
  "cross-page sync updates pagePath and view context",
  crossPageDraft.pagePath === "/project/pages/about.html" && crossPageDraft.targetScope === "view" && crossPageDraft.viewContextKey === "nav:\u5173\u4E8E\u6211\u4EEC" && requirementMatchesPreviewContext(crossPageDraft, null, "nav:\u5173\u4E8E\u6211\u4EEC")
);
var modalDraft = syncDraftToPreviewContext(pageDraft, {
  pagePath,
  modalContainerSelector: "#settingsModal",
  openTriggerSelector: "#openSettings"
});
assert(
  "synced modal draft matches open modal context",
  modalDraft.targetScope === "modal" && modalDraft.modalContainerSelector === "#settingsModal" && modalDraft.openTriggerSelector === "#openSettings" && requirementMatchesPreviewContext(modalDraft, "#settingsModal", null)
);
assert(
  "isDraftSyncedToPreviewContext detects unchanged draft",
  isDraftSyncedToPreviewContext(viewDraft, { pagePath, viewContextKey: "nav:\u8BBE\u7F6E" })
);
assert(
  "isDraftSyncedToPreviewContext detects stale draft",
  isDraftSyncedToPreviewContext(staleViewDraft, { pagePath, viewContextKey: "nav:\u8BBE\u7F6E" }) === false
);
var failed = results.filter((r) => !r.pass).length;
console.log("\n---");
console.log(`Total: ${results.length}, Failed: ${failed}`);
if (failed > 0) process.exit(1);
