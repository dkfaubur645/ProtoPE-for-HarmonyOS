# ProtoPE

> AI 驱动的桌面原型设计工具 —— 基于自然语言对话，即时生成可运行的 HTML/CSS/JS 高保真原型。

---

## 项目简介

**ProtoPE** 是一款基于 Electron 33 + React 18 的跨平台（macOS / Windows）桌面应用。用户通过自然语言描述 UI 需求，由 LLM（DeepSeek、Qwen、Ollama 等 OpenAI 兼容 Provider）实时生成完整的前端原型代码，并在内置的本地预览服务器中即时呈现，配套提供需求管理、专家咨询对话、项目打包导出等完整原型设计闭环。

核心业务价值：**让产品经理与设计师无需写一行代码，即可获得真实可交互的 Web 原型，并以 `.protope` 包形式分发与归档。**

---

## 技术栈

### 核心运行时
- **Electron** ^33.2.1（主进程 ESM / Preload CJS / Renderer ESM 三段式）
- **Node.js** 22+（`@types/node` ^22）
- **TypeScript** ^5.7（`strict: true`，ES2022 target，bundler 解析）

### 前端
- **React** ^18.3 + React DOM（函数式组件 + Hooks）
- **Zustand** ^5.0（15 个状态切片）
- **TailwindCSS** ^3.4 + PostCSS + Autoprefixer
- **Framer Motion** ^11（动效）
- **@dnd-kit/core**（拖拽）
- **CodeMirror 6**（`@codemirror/lang-html|css|javascript`，代码编辑）
- **MDX Editor**（富文本/需求编辑）
- **@tanstack/react-virtual**（长列表虚拟化）

### 渲染与可视化
- **marked** + **react-markdown** + **remark-gfm** / **remark-math** / **rehype-katex**（Markdown / 数学公式）
- **Mermaid** ^11（流程图、时序图）
- **ECharts** ^6 + **echarts-wordcloud**（数据图表、词云）
- **highlight.js** ^11（代码高亮）

### 文档与文件处理
- **mammoth**（DOCX 解析）、**xlsx**（Excel）
- **jspdf** + **svg2pdf.js**（PDF 导出）
- **archiver** + **extract-zip**（`.protope` 包打包/解包）
- **chokidar** ^5（文件监听）

### 构建与分发
- **electron-vite** ^2.3（多目标构建）
- **vite** ^5.4 + **@vitejs/plugin-react** ^4.3
- **electron-builder** ^25（DMG / NSIS 打包）

---

## 工程结构

```
ProtoPE/
├── src/
│   ├── main/                    # Main 进程（Node API、ESM）
│   │   ├── index.ts             # 应用入口：App 生命周期、Service 初始化、Handler 注册
│   │   ├── ai/                  # AI 引擎
│   │   │   ├── AIService.ts            # 对话调度核心
│   │   │   ├── FileGenerationEngine.ts # AI → 文件落盘引擎
│   │   │   ├── StreamManager.ts        # 流式响应管理
│   │   │   ├── OllamaService.ts        # 本地 Ollama 模型检测
│   │   │   ├── providerRegistry.ts     # Provider 注册中心
│   │   │   ├── adapters/               # OpenAI 兼容适配器
│   │   │   ├── memory/ContextMemory.ts # 上下文记忆
│   │   │   └── webSearch/              # Bocha / Metaso 联网搜索
│   │   ├── ipc/
│   │   │   ├── register.ts             # 统一注册入口
│   │   │   └── handlers/               # 12 个领域 handler
│   │   ├── services/            # 文件 / 项目 / 预览服务 / Watcher / Package
│   │   ├── windows/             # WindowManager（主窗 / 专家窗 / 帮助窗）
│   │   ├── menu/                # 应用菜单
│   │   ├── shortcuts/           # 全局快捷键
│   │   └── utils/               # userDataPath、appIcon 等
│   │
│   ├── preload/index.ts         # contextBridge 暴露 window.protope API（CJS 强制）
│   │
│   ├── renderer/                # Renderer 进程（React 18 + ESM）
│   │   ├── index.html / main.tsx / App.tsx
│   │   ├── components/          # UI 组件
│   │   │   ├── chat/                   # AI 对话面板 / 消息 / 模型选择
│   │   │   ├── editor/                 # CodeMirror 代码编辑
│   │   │   ├── file-tree/              # 文件树
│   │   │   ├── preview/                # 实时预览
│   │   │   ├── requirements/           # 需求管理
│   │   │   ├── export/                 # 导出 .protope 包
│   │   │   ├── home/ / settings/ / titlebar/ / ui/
│   │   │   ├── agent/                  # ⚠️ 被 tsconfig.web 排除
│   │   │   └── layout/                 # ⚠️ 被 tsconfig.web 排除
│   │   ├── modules/             # 多窗口模块：home / expert-chat / help-manual / file-tree
│   │   ├── stores/              # 15 个 Zustand store（主题/项目/聊天/AI 配置...）
│   │   ├── hooks/ / services/ / agents/ / ipc/
│   │   ├── layouts/ / lib/ / styles/ / utils/
│   │
│   └── shared/                  # 主/预/渲染三端共享
│       ├── constants.ts         # 文件扩展名白名单、窗口尺寸、目录名约定
│       ├── ipc/channels.ts      # ★ 所有 IPC 通道唯一来源
│       ├── ipc/types.ts
│       ├── types/               # api / ai / project / requirements / expert / ...
│       ├── ai/ code/ expert/ markdown/ preview/ project/ requirements/ shortcuts/ webSearch/
│
├── scripts/                     # 40+ 个 smoke 脚本 + dist-all.sh + generate-pdf-font.mjs
├── icon/                        # 应用图标资源（macos/Appicon.ico）
├── website/                     # 独立 Vite + React 官网（不在 Electron 构建中）
├── electron.vite.config.ts      # 三段式构建配置 + 路径别名
├── tsconfig.{node,web}.json     # 双 tsconfig（main/preload vs renderer）
├── tailwind.config.js           # 使用 CSS 变量驱动主题
├── package.json                 # electron-builder 配置内嵌
└── PROTOPE_TECHNICAL_DOCS.md    # 完整架构文档
```

---

## 快速开始

### 环境要求

- **Node.js** ≥ 22.x
- **npm**（仓库使用 `legacy-peer-deps=true`，见 `.npmrc`）
- macOS 或 Windows x64
- 可选：本地运行 [Ollama](https://ollama.com/) 以使用本地模型；否则需准备 DeepSeek / Qwen 等 OpenAI 兼容 Provider 的 API Key

### 安装与运行

```bash
git clone <repository-url>
cd ProtoPE

npm install

npm run prepare:pdf-font

npm run dev
```

### 类型检查

```bash
npm run typecheck
```

> 注意：`tsconfig.web.json` 主动排除了 `src/renderer/hooks/useProject.ts`、`useAI.ts`、`components/layout/**`、`components/agent/**`，这些目录存在已知类型错误且暂不参与 typecheck。

### 打包分发

```bash
npm run dist:mac-arm     # Apple Silicon DMG
npm run dist:mac-intel   # Intel Mac DMG
npm run dist:win         # Windows x64 NSIS
npm run dist             # 三平台一次性构建（scripts/dist-all.sh）
```

构建产物会被 electron-builder 输出到 `/tmp/protope-eb-out-*`，最终安装包自动拷贝到项目根目录。

---

## 核心功能

1. **AI 对话生成原型**：自然语言描述 → 流式生成 HTML/CSS/JS → 自动写入项目目录，支持 Plan 确认、Task 拆解、Step 复盘等多种交互形态。
2. **多 Provider 模型适配**：内置 OpenAI 兼容适配器，开箱支持 DeepSeek、Qwen、Ollama 本地模型，可在设置页配置 API Key、Base URL、模型 ID。
3. **联网搜索增强**：集成 Bocha、Metaso 两套 Web Search Provider，AI 对话可按需联网获取实时信息。
4. **本地预览服务器**：在 `127.0.0.1:随机端口` 启动 HTTP 预览服务，注入运行时脚本，支持内存覆盖（无需落盘即可预览未保存内容）。
5. **代码编辑与文件管理**：CodeMirror 6 多语言编辑、文件树 CRUD、chokidar 文件变更监听，与 AI 生成流程联动避免回环。
6. **需求管理**：基于预览页元素上下文创建需求项，支持 Markdown 富文本、附件上传（≤100MB）、AI 润色。
7. **专家对话窗口**：独立的 `#expert` 窗口提供 UI/UX 咨询模式，对话持久化到 `userData/expert-chat/conversations.json`。
8. **`.protope` 项目包**：自定义 ZIP 格式（`manifest.json` + `prototype/` + `meta/`），支持导出预览模式与可编辑模式。
9. **图表与公式渲染**：Mermaid 流程图、ECharts 数据图（含词云）、KaTeX 数学公式一站式支持。
10. **多文档资源接入**：上传 PDF / DOCX / XLSX / 图片 / 视频作为只读资产，AI 可引用但不可改写二进制。
11. **PDF / ZIP 导出**：jspdf + svg2pdf.js 导出聊天与图表，archiver 打包项目。
12. **可配置全局快捷键**：通过 `useShortcutStore` 同步到主进程注册。
13. **主题系统**：`useThemeStore` 解析 light/dark，驱动 CSS 自定义属性，TailwindCSS 颜色全部引用 `var(--color-*)`。

---

## 参考文档

- 完整架构与模块设计：`PROTOPE_TECHNICAL_DOCS.md`
- Agent 协作约定：`AGENTS.md`
- 官网独立工程：`website/`（独立 Vite + React，与 Electron 构建解耦）

---

## 更新日志

详见 [更新日志.md](./更新日志.md)

---

## 许可证

MIT
