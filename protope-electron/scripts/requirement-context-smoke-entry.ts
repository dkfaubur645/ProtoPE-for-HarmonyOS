import {
  createRequirementFromContext,
  isDraftSyncedToPreviewContext,
  syncDraftToPreviewContext
} from '@shared/requirements/createRequirementFromContext'
import { requirementMatchesPreviewContext } from '@shared/requirements/utils'

type Case = { name: string; pass: boolean; detail?: string }

const results: Case[] = []

function assert(name: string, pass: boolean, detail?: string) {
  results.push({ name, pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, detail ?? '')
}

const pagePath = '/project/index.html'

const pageDraft = createRequirementFromContext({
  pagePath,
  targetScope: 'page'
})

assert(
  'page draft matches preview without modal/view',
  requirementMatchesPreviewContext(pageDraft, null, null)
)

const viewDraft = syncDraftToPreviewContext(pageDraft, {
  pagePath,
  viewContextKey: 'nav:设置'
})

assert(
  'synced draft uses view scope for nav context',
  viewDraft.targetScope === 'view' && viewDraft.viewContextKey === 'nav:设置'
)

assert(
  'synced view draft matches preview nav context',
  requirementMatchesPreviewContext(viewDraft, null, 'nav:设置')
)

const staleViewDraft = createRequirementFromContext({
  pagePath,
  targetScope: 'view',
  viewContextKey: 'nav:首页'
})

assert(
  'stale view draft fails when preview nav changed',
  requirementMatchesPreviewContext(staleViewDraft, null, 'nav:设置') === false
)

const resynced = syncDraftToPreviewContext(staleViewDraft, {
  pagePath,
  viewContextKey: 'nav:设置'
})

assert(
  'resynced stale draft passes after nav change',
  requirementMatchesPreviewContext(resynced, null, 'nav:设置')
)

const crossPageDraft = syncDraftToPreviewContext(pageDraft, {
  pagePath: '/project/pages/about.html',
  viewContextKey: 'nav:关于我们'
})

assert(
  'cross-page sync updates pagePath and view context',
  crossPageDraft.pagePath === '/project/pages/about.html' &&
    crossPageDraft.targetScope === 'view' &&
    crossPageDraft.viewContextKey === 'nav:关于我们' &&
    requirementMatchesPreviewContext(crossPageDraft, null, 'nav:关于我们')
)

const modalDraft = syncDraftToPreviewContext(pageDraft, {
  pagePath,
  modalContainerSelector: '#settingsModal',
  openTriggerSelector: '#openSettings'
})

assert(
  'synced modal draft matches open modal context',
  modalDraft.targetScope === 'modal' &&
    modalDraft.modalContainerSelector === '#settingsModal' &&
    modalDraft.openTriggerSelector === '#openSettings' &&
    requirementMatchesPreviewContext(modalDraft, '#settingsModal', null)
)

assert(
  'isDraftSyncedToPreviewContext detects unchanged draft',
  isDraftSyncedToPreviewContext(viewDraft, { pagePath, viewContextKey: 'nav:设置' })
)

assert(
  'isDraftSyncedToPreviewContext detects stale draft',
  isDraftSyncedToPreviewContext(staleViewDraft, { pagePath, viewContextKey: 'nav:设置' }) === false
)

const failed = results.filter((r) => !r.pass).length
console.log('\n---')
console.log(`Total: ${results.length}, Failed: ${failed}`)
if (failed > 0) process.exit(1)
