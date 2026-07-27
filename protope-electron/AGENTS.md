# AGENTS.md — ProtoPE

## Architecture

- **Electron 33** app with three build targets via `electron-vite`:
  - `src/main/` — ESM, Node APIs, entry: `src/main/index.ts`
  - `src/preload/` — CJS (forced `output.format: 'cjs'`), entry: `src/preload/index.ts`
  - `src/renderer/` — ESM + React 18, entry: `src/renderer/index.html` → `main.tsx`
- **Hash routing**: `#/` (main app), `#expert` (expert chat window), `#help-manual` (help window)
- All three window types are frameless with a custom titlebar (`src/renderer/components/titlebar/`)
- **Standalone project**: `website/` is a separate Vite + React site, not part of the Electron build

## Commands

```bash
npm install                                    # legacy-peer-deps=true in .npmrc
npm run prepare:pdf-font                       # required once before PDF export works
npm run dev                                    # development (HMR for renderer, restart for main)
npm run typecheck                              # tsc --noEmit for both tsconfig.node.json and tsconfig.web.json
npm run build                                  # electron-vite build (all three targets)
npm run dist:mac-arm                           # build + electron-builder DMG for Apple Silicon
npm run dist:mac-intel                         # build + electron-builder DMG for Intel Mac
npm run dist:win                               # build + electron-builder NSIS for Windows x64
npm run dist:all                               # all three platforms via scripts/dist-all.sh
```

## Build & TypeScript Quirks

- **`tsconfig.web.json` excludes** `src/renderer/hooks/useProject.ts`, `useAI.ts`, `components/layout/**`, and `components/agent/**` — these files have type errors and are intentionally skipped by typecheck.
- **Path aliases** (defined in `electron.vite.config.ts`):
  - `@shared/` → `src/shared/` (available in all three targets)
  - `@renderer/` → `src/renderer/` (renderer only)
  - `@icon/` → `icon/` (renderer only)
- **Mermaid** has a Vite optimizeDeps hint in `electron.vite.config.ts` — if Mermaid ESM imports break, check `optimizeDeps.include`.
- **No linter or formatter** is configured (no ESLint, Prettier, or Biome).

## IPC & API

- All IPC channel names in `src/shared/ipc/channels.ts` — always add new channels there, never hardcode strings.
- APIs are exposed via `contextBridge.exposeInMainWorld('protope', api)` in `src/preload/index.ts`.
- Renderer accesses the API through `window.protope.*` (typed via `src/shared/types/api.ts`).
- Stream events (`ai:stream-chunk`, `ai:stream-end`, `ai:stream-error`) use `ipcRenderer.on` listeners, not `invoke`.

## State Management

- 15 Zustand v5 stores in `src/renderer/stores/`.
- Stores that need persistence use `createMainBackedStorage` (writes to Main process `userData` dir via IPC).
- Theme store (`useThemeStore`) resolves to `light`/`dark` and drives CSS custom properties (Tailwind colors reference `var(--color-*)`).

## File & Project System

- Project metadata: `.protope.json` at root, `.protope/` directory for history/requirements.
- Ignored names: `.DS_Store`, `node_modules`, `.protope.json`, `.protope` (see `src/shared/constants.ts`).
- Preview server runs on `127.0.0.1` with a random port — content can be overridden in memory without writing to disk.
- File watcher uses chokidar; generation applies must integrate with the watcher to avoid notification loops.

## Distribution

- `electron-builder` config lives in `package.json` under `"build"`.
- DMG/NSIS output goes to `/tmp/protope-eb-out-*`, then the installer is copied to the project root.
- `CSC_IDENTITY_AUTO_DISCOVERY=false` is set in dist scripts (not code-signed).

## Tests

- No test framework or test runner configured. Only smoke test scripts in `scripts/` for chart logic, requirements, and recent projects.

## Reference

- Full architectural docs: `PROTOPE_TECHNICAL_DOCS.md`
