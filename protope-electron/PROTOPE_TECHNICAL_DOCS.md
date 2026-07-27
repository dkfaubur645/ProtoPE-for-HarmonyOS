# ProtoPE 技术文档

> **版本:** v1.7.139 | **类型:** Electron 桌面应用 | **许可证:** MIT

---

## 目录

1. [项目概述](#1-项目概述)
2. [技术架构](#2-技术架构)
3. [目录结构](#3-目录结构)
4. [构建系统与依赖](#4-构建系统与依赖)
5. [进程模型](#5-进程模型)
6. [Main 进程详细设计](#6-main-进程详细设计)
7. [Preload 桥接层](#7-preload-桥接层)
8. [Renderer 进程详细设计](#8-renderer-进程详细设计)
9. [Shared 共享层](#9-shared-共享层)
10. [IPC 通信协议](#10-ipc-通信协议)
11. [数据流与核心流程](#11-数据流与核心流程)
12. [配置与部署](#12-配置与部署)
13. [常见任务](#13-常见任务)
14. [附录: 文件清单](#14-附录文件清单)

---

## 1. 项目概述

**ProtoPE** 是一款基于 Electron 的 AI 驱动原型设计桌面工具。用户通过自然语言描述 UI 需求，AI（由 DeepSeek、Qwen、Ollama 等大模型驱动）自动生成可运行的 HTML/CSS/JS 原型代码。

### 核心功能

| 功能模块 | 说明 |
|---------|------|
| **AI 对话生成** | 自然语言描述需求，AI 生成完整的前端原型页面代码 |
| **文件管理** | 内置文件树，支持创建、删除、重命名、移动、复制 HTML/CSS/JS 及资源文件 |
| **实时预览** | 本地 HTTP 预览服务器，自动注入运行时脚本，支持页面导航、元素检查 |
| **代码编辑器** | 基于 CodeMirror 6 的代码编辑，支持 HTML/CSS/JS 语法高亮与语言检测 |
| **需求管理** | 从预览页面上下文创建需求项，支持 Markdown 富文本编辑与 AI 润色 |
| **专家对话** | 独立窗口的设计顾问模式，用于 UI/UX 咨询和方案讨论 |
| **项目导出** | 导出 `.protope` 包（ZIP 格式），支持预览模式和可编辑模式 |
| **图表渲染** | 支持 Mermaid 流程图、时序图、ECharts 数据图表（含词云） |
| **数学公式** | KaTeX 数学公式渲染 |
| **文件上传** | 支持上传 PDF、DOCX、XLSX、图片、视频等资产文件 |
| **键盘快捷键** | 可自定义的全局快捷键系统 |

---

## 2. 技术架构

```
                    ┌──────────────────────────────────┐
                    │        Electron Main Process      │
                    │        (src/main/index.ts)        │
                    │                                   │
                    │  ┌─────────────────────────────┐  │
                    │  │       IPC Handlers (12)      │  │
                    │  └─────────────────────────────┘  │
                    │  ┌───────────┐ ┌───────────────┐  │
                    │  │  AI Engine │ │   Services    │  │
                    │  │ AIService  │ │ FileService   │  │
                    │  │ FileGenEng │ │ ProjectService│  │
                    │  │ Adapters   │ │ FileWatcher   │  │
                    │  │ MemoryMgr  │ │ PreviewServer │  │
                    │  └───────────┘ │ PackageService│  │
                    │                │ ExpertChatSvc │  │
                    │                └───────────────┘  │
                    │  ┌─────────────────────────────┐  │
                    │  │    WindowManager (3 窗口)     │  │
                    │  └─────────────────────────────┘  │
                    └──────────┬───────────────────────┘
                               │ contextBridge
                    ┌──────────▼───────────────────────┐
                    │      Preload Script               │
                    │      (src/preload/index.ts)       │
                    │      window.protope API           │
                    └──────────┬───────────────────────┘
                               │
                    ┌──────────▼───────────────────────┐
                    │    Renderer Process (React 18)    │
                    │    (src/renderer/)                │
                    │                                   │
                    │  ┌─────────┐  ┌────────────────┐  │
                    │  │ Layout  │  │  Stores (15)   │  │
                    │  │ (App    │  │  Zustand v5    │  │
                    │  │  Shell) │  └────────────────┘  │
                    │  └─────────┘                      │
                    │  ┌──────────────────────────────┐  │
                    │  │    Components (~70 files)     │  │
                    │  │  Chat | Editor | FileTree    │  │
                    │  │  Preview | Requirements      │  │
                    │  │  Settings | Titlebar | Home  │  │
                    │  └──────────────────────────────┘  │
                    │  ┌──────────────────────────────┐  │
                    │  │  Hooks (23) | Services | Utils│  │
                    │  └──────────────────────────────┘  │
                    └────────────────────────────────────┘
```

### 技术栈概览

| 层级 | 技术选型 |
|------|---------|
| **框架** | Electron 33 |
| **前端** | React 18 + TypeScript 5.7 |
| **状态管理** | Zustand 5 |
| **代码编辑器** | CodeMirror 6 |
| **样式方案** | Tailwind CSS 3 + CSS Variables (主题) |
| **构建工具** | electron-vite 2.3 (基于 Vite 5.4) |
| **打包分发** | electron-builder 25 (DMG / NSIS) |
| **AI 流式** | OpenAI 兼容 API (SSE) |
| **图表** | Mermaid 11 + ECharts 6 |
| **文档预览** | mammoth (DOCX) + xlsx (XLSX) |
| **Markdown** | react-markdown + remark-gfm + remark-math |
| **拖拽** | @dnd-kit 6 |
| **文件监控** | chokidar 5 |

---

## 3. 目录结构

```
ProtoPE/
├── package.json                     # 项目配置、依赖、构建脚本
├── electron.vite.config.ts          # Vite 三目标构建配置
├── tsconfig.json                    # 根 TSConfig（引用 node + web）
├── tsconfig.node.json               # Main / Preload TS 配置
├── tsconfig.web.json                # Renderer TS 配置
├── tailwind.config.js               # Tailwind + 自定义 CSS 变量主题
├── postcss.config.js                # PostCSS (Tailwind + Autoprefixer)
├── icon/                            # 应用图标资源
│   ├── macos/                       # macOS AppIcon.icns
│   ├── dark_*.svg / light_*.svg     # 工具栏主题图标
│   └── web_ex_*.svg                 # 欢迎页 SVG 插图
├── scripts/                         # 构建、测试、工具脚本
│   ├── dist-all.sh                  # 跨平台分发构建
│   ├── generate-pdf-font.mjs        # 中文字体生成 (woff2→TTF)
│   ├── chart-logic-smoke-*.ts       # 图表逻辑冒烟测试
│   ├── requirement-context-smoke-*  # 需求上下文冒烟测试
│   ├── recent-projects-smoke-*      # 最近项目逻辑冒烟测试
│   └── verify-recent-changes.mjs    # 文件树/预览验证脚本
├── src/
│   ├── main/                        # Electron Main 进程
│   │   ├── index.ts                 # 主入口
│   │   ├── ai/                      # AI 子系统
│   │   │   ├── AIService.ts         # AI 流式对话服务
│   │   │   ├── StreamManager.ts     # 请求中断管理
│   │   │   ├── providerRegistry.ts  # Provider 适配器缓存
│   │   │   ├── ProviderTestService.ts # Provider 连通性测试
│   │   │   ├── OllamaService.ts     # Ollama 探测与管理
│   │   │   ├── FileGenerationEngine.ts # AI 文件生成应用引擎
│   │   │   ├── adapters/
│   │   │   │   ├── ProviderAdapter.ts          # Provider 适配器接口
│   │   │   │   └── OpenAICompatibleAdapter.ts   # OpenAI 兼容 SSE 客户端
│   │   │   └── memory/
│   │   │       └── ContextMemory.ts            # 上下文记忆管理
│   │   ├── ipc/handlers/            # IPC 处理器
│   │   │   ├── ai.handler.ts        # AI 对话请求
│   │   │   ├── file.handler.ts      # 文件 CRUD
│   │   │   ├── project.handler.ts   # 项目生命周期
│   │   │   ├── generation.handler.ts # 文件生成应用
│   │   │   ├── dialog.handler.ts    # 系统对话框
│   │   │   ├── window.handler.ts    # 窗口控制
│   │   │   ├── demo.handler.ts      # Demo / 诊断
│   │   │   ├── expert.handler.ts    # 专家对话持久化
│   │   │   ├── system.handler.ts    # 系统操作 / 代理
│   │   │   ├── shortcut.handler.ts  # 快捷键同步
│   │   │   ├── preferences.handler.ts # 用户偏好
│   │   │   └── previewServer.handler.ts # 预览服务控制
│   │   ├── services/                # 业务服务
│   │   │   ├── FileService.ts       # 文件系统 CRUD
│   │   │   ├── FileWatcher.ts       # 文件变化监控
│   │   │   ├── ProjectService.ts    # 项目创建/打开/保存
│   │   │   ├── PreviewServerService.ts # 本地 HTTP 预览
│   │   │   ├── ProtopePackageService.ts # .protope 包导入/导出
│   │   │   ├── ExpertChatService.ts # 专家对话持久化
│   │   │   ├── UserPreferencesService.ts # 用户配置存储
│   │   │   ├── protopeOpenFlow.ts   # .protope 文件打开流程
│   │   │   └── zipArchive.ts        # ZIP 归档工具
│   │   ├── windows/                 # 窗口管理
│   │   │   ├── WindowManager.ts     # 三窗口管理（主窗口/专家/帮助）
│   │   │   └── windowTarget.ts      # 目标窗口获取
│   │   ├── menu/
│   │   │   └── ApplicationMenu.ts   # 原生菜单栏
│   │   ├── shortcuts/
│   │   │   └── shortcutConfig.ts    # 运行时快捷键配置
│   │   └── utils/
│   │       ├── userDataPath.ts      # 用户数据路径
│   │       ├── appIcon.ts           # 平台图标解析
│   │       └── blockReload.ts       # Cmd+R 拦截
│   ├── preload/
│   │   └── index.ts                 # 预加载脚本 (contextBridge)
│   ├── renderer/                    # React 渲染进程
│   │   ├── index.html               # HTML 入口
│   │   ├── main.tsx                 # React 挂载入口
│   │   ├── App.tsx                  # 路由分发
│   │   ├── layouts/
│   │   │   └── RootLayout.tsx       # 应用主布局
│   │   ├── components/
│   │   │   ├── ui/                  # 通用 UI 组件
│   │   │   ├── chat/                # AI 对话界面 (~25 文件)
│   │   │   ├── editor/              # 代码编辑器
│   │   │   ├── file-tree/           # 文件树组件
│   │   │   ├── preview/             # 预览面板
│   │   │   ├── requirements/        # 需求管理
│   │   │   ├── settings/            # 设置面板
│   │   │   ├── titlebar/            # 自定义标题栏
│   │   │   ├── home/                # 欢迎页
│   │   │   ├── layout/              # 布局辅助
│   │   │   ├── export/              # 导出对话框
│   │   │   └── agent/               # 代理步骤展示
│   │   ├── stores/                  # Zustand 状态管理 (15)
│   │   ├── hooks/                   # React Hooks (23)
│   │   ├── modules/                 # 功能模块
│   │   │   ├── home/HomePage.tsx    # 首页
│   │   │   ├── expert-chat/         # 专家对话
│   │   │   ├── file-tree/           # 文件树面板
│   │   │   └── help-manual/         # 帮助手册
│   │   ├── services/                # 渲染进程服务层
│   │   ├── utils/                   # 工具函数
│   │   └── styles/                  # 全局样式
│   └── shared/                      # 共享层（Main + Renderer 通用）
│       ├── constants.ts             # 应用常量
│       ├── ai/                      # AI 共享逻辑 (~16 文件)
│       │   ├── prompts.ts           # System Prompt 组装
│       │   ├── codeParser.ts        # AI 输出解析（XML/JSON）
│       │   ├── xmlParser.ts         # XML <files> 块提取
│       │   ├── taskParser.ts        # <plan>/<task> 解析
│       │   ├── thinkingParser.ts    # <think> 流式解析
│       │   ├── responseMode.ts      # answer/generate 模式检测
│       │   ├── providers.ts         # Provider 注册表
│       │   ├── configuredModels.ts  # 模型选择逻辑
│       │   ├── expertPrompts.ts     # 专家对话 System Prompt
│       │   ├── ollamaUtils.ts       # Ollama 工具函数
│       │   ├── pathSecurity.ts      # 文件路径安全检查
│       │   ├── fileContentValidation.ts # 内容有效性验证
│       │   ├── projectFiles.ts      # 规范项目文件解析
│       │   ├── htmlPageNaming.ts    # HTML 页面命名
│       │   ├── complexRequest.ts    # 复杂请求检测
│       │   └── taskProgress.ts      # 任务进度追踪
│       ├── code/                    # 代码/图表验证
│       │   ├── chartFormatSpec.ts   # 图表格式规范
│       │   ├── detectDiagramKind.ts # 图表类型检测
│       │   └── languageLabels.ts    # 语言标识符
│       ├── preview/                 # 预览系统 (~8 文件)
│       │   ├── previewRuntime.ts    # 预览运行时注入脚本 (1325行)
│       │   ├── previewStorage.ts    # localStorage 沙箱
│       │   ├── previewAssets.ts     # CSP / 资源管理
│       │   ├── preparePreviewHttpPage.ts # HTTP 预览页面准备
│       │   ├── previewNavigation.ts # URL 导航解析
│       │   ├── previewFileKind.ts   # 文件类型检测
│       │   ├── findDefaultHtmlPath.ts # index.html 查找
│       │   └── resolveHtmlAssetPath.ts # 资产路径解析
│       ├── requirements/            # 需求系统 (~7 文件)
│       │   ├── utils.ts             # 需求匹配工具
│       │   ├── createRequirementFromContext.ts # 从上下文创建需求
│       │   ├── pagePath.ts          # 页面路径解析
│       │   ├── pagePathMatch.ts     # 路径匹配
│       │   ├── requirementMarkdownImages.ts # 附件图片处理
│       │   ├── requirementTableMarkdown.ts  # 表格 Markdown
│       │   └── requirementAiPrompts.ts       # AI 润色 Prompt
│       ├── expert/                  # 专家对话共享 (~3 文件)
│       │   ├── conversationText.ts  # 对话文本处理
│       │   ├── messageQuote.ts      # 消息引用
│       │   └── wordExport.ts        # Word 导出
│       ├── shortcuts/               # 快捷键系统 (~2 文件)
│       │   ├── defaults.ts          # 默认快捷键定义
│       │   └── utils.ts             # 快捷键工具
│       ├── types/                   # 类型定义 (~8 文件)
│       │   ├── ai.ts                # AI 相关类型
│       │   ├── api.ts               # ProtoPEAPI 接口
│       │   ├── expert.ts            # 专家对话类型
│       │   ├── project.ts           # 项目类型
│       │   ├── protopePackage.ts    # 打包类型
│       │   ├── requirements.ts      # 需求类型
│       │   ├── file-tree.ts         # 文件树类型
│       │   ├── settings.ts          # 设置类型
│       │   ├── menu.ts              # 菜单事件类型
│       │   └── previewServer.ts     # 预览服务类型
│       ├── ipc/
│       │   ├── channels.ts          # IPC 通道常量
│       │   └── types.ts             # IPC 响应类型
│       └── project/
│           └── defaultProjectFiles.ts # 默认项目模板
├── website/                         # 营销官网 (独立 Vite + React 项目)
└── Documents/                       # 用户文档目录（链接）
```

---

## 4. 构建系统与依赖

### 4.1 构建工具链

```
源代码 (TypeScript/React)
       │
       ▼
  electron-vite (基于 Vite 5)
       │
   ┌───┼──────────┬──────────────┐
   ▼   ▼          ▼              ▼
 Main  Preload   Renderer      Assets
(ESM)  (CJS)    (ESM+React)   (SVG/PNG)
       │
       ▼
  electron-builder
       │
   ┌───┴───┐
   ▼       ▼
 DMG     NSIS
(macOS) (Windows)
```

### 4.2 NPM Scripts

| Script | 说明 |
|--------|------|
| `npm run dev` | 启动开发服务器 (`electron-vite dev`) |
| `npm run build` | 构建应用 (`electron-vite build`) |
| `npm run typecheck` | TypeScript 类型检查 (node + web 两目标) |
| `npm run prepare:pdf-font` | 生成 PDF 中文字体 |
| `npm run dist:all` | 全平台构建 (Win x64 + macOS Intel + macOS ARM) |
| `npm run dist:win` | Windows NSIS 安装包 |
| `npm run dist:mac-intel` | macOS Intel DMG |
| `npm run dist:mac-arm` | macOS Apple Silicon DMG |

### 4.3 核心依赖

| 类别 | 包名 | 版本 | 用途 |
|------|------|------|------|
| **框架** | electron | ^33.2.1 | 桌面运行时 |
| | react / react-dom | ^18.3.1 | UI 框架 |
| **状态管理** | zustand | ^5.0.2 | 全局状态 |
| **编辑器** | @codemirror/* | ^6.x | 代码编辑 |
| **图表** | mermaid | ^11.15.0 | 流程图/时序图 |
| | echarts | ^6.1.0 | 数据图表 |
| | echarts-wordcloud | ^2.1.0 | 词云图表 |
| **Markdown** | react-markdown | ^10.1.0 | Chat Markdown 渲染 |
| | remark-gfm | ^4.0.1 | GFM 扩展 |
| | remark-math | ^6.0.0 | 数学公式 |
| | rehype-katex | ^7.0.1 | KaTeX 渲染 |
| | katex | ^0.17.0 | LaTeX 数学 |
| | marked | ^18.0.4 | Markdown 解析 |
| **文档** | jspdf | ^4.2.1 | PDF 生成 |
| | mammoth | ^1.12.0 | DOCX 预览 |
| | xlsx | ^0.18.5 | XLSX 预览 |
| **动画** | framer-motion | ^11.15.0 | React 动画 |
| **拖拽** | @dnd-kit/core | ^6.3.1 | 拖放排序 |
| **文件** | chokidar | ^5.0.0 | 文件监控 |
| | archiver | ^8.0.0 | ZIP 压缩 |
| | extract-zip | ^2.0.1 | ZIP 解压 |
| **构建** | electron-vite | ^2.3.0 | 构建工具 |
| | electron-builder | ^25.1.8 | 安装包制作 |
| | tailwindcss | ^3.4.16 | CSS 框架 |
| | typescript | ^5.7.2 | 类型系统 |
| | vite | ^5.4.11 | 开发服务器 |

### 4.4 路径别名

```typescript
// electron.vite.config.ts
@shared   → src/shared/     // Main + Preload + Renderer 共享
@renderer → src/renderer/   // Renderer 专用
@icon     → icon/           // 图标资源
```

---

## 5. 进程模型

ProtoPE 采用 Electron 标准三进程架构：

### 5.1 Main Process（主进程）

**入口:** `src/main/index.ts`

负责：
- 创建与管理应用窗口
- 注册 IPC 通信处理器（12 个 handler 模块）
- 运行 AI 对话引擎（流式 SSE 连接）
- 管理文件系统 CRUD 操作
- 运行本地预览 HTTP 服务器
- 管理项目生命周期（创建/打开/保存/导出）
- 原生菜单栏与快捷键管理

### 5.2 Preload Script（预加载脚本）

**入口:** `src/preload/index.ts`

通过 `contextBridge.exposeInMainWorld('protope', api)` 暴露类型安全的 API 给渲染进程，包括：
- 文件系统操作
- AI 流式对话
- 窗口控制
- 系统对话框
- 预览服务控制
- 用户偏好读写
- 项目/导出管理

### 5.3 Renderer Process（渲染进程）

**入口:** `src/renderer/index.html` → `main.tsx` → `App.tsx`

基于 React 18 的单页应用，包含：
- 三列主布局（文件树 | 编辑器/预览 | 对话/需求面板）
- 15 个 Zustand Store 管理全局状态
- ~70 个 React 组件
- 23 个自定义 Hooks
- 独立路由：`#/` 主界面、`#expert` 专家对话、`#help-manual` 帮助手册

---

## 6. Main 进程详细设计

### 6.1 入口文件 (`src/main/index.ts`)

```
app.whenReady()
  → 注册所有 IPC handler
  → 设置原生菜单
  → 创建主窗口 (WindowManager)
  → 启动应用
```

### 6.2 AI 子系统 (`src/main/ai/`)

#### AIService — AI 流式对话服务

核心方法：
```
streamChat(requestId, provider, model, messages, apiKey, providerOptions)
  → 通过 ContextMemory 构建完整消息数组
  → 创建 OpenAICompatibleAdapter 实例
  → 流式返回 StreamChunk（含 thinking、text、done 消息）
  → 支持 AbortController 中断
```

#### StreamManager — 请求中断管理

维护 `Map<requestId, AbortController>`，支持：
- `abort(requestId)` — 中断指定请求
- `clearRequest(requestId)` — 清理已完成的请求

#### ContextMemory — 上下文记忆管理

负责构建发送给 LLM 的完整消息数组：
1. System Prompt（按角色设定）
2. 项目文件上下文（代码摘要注入）
3. 对话历史（最多保留 30 轮，超出总结）
4. 用户当前输入（含文件附件）

#### FileGenerationEngine — 文件生成应用引擎

处理 AI 生成的文件写入项目：
- 路径安全检查（防盗链/系统文件保护）
- 冲突策略：覆盖 / 跳过 / 重命名
- 与 FileWatcher 集成，避免循环通知

#### OpenAICompatibleAdapter — SSE 流式客户端

通用 OpenAI 兼容 API 适配器，支持：
- DeepSeek（`api.deepseek.com`）
- Qwen（`dashscope.aliyuncs.com`）
- Ollama（本地 `localhost:11434`）
- 任意 OpenAI 兼容端点

### 6.3 服务层 (`src/main/services/`)

| 服务 | 功能 | 关键技术 |
|------|------|---------|
| **FileService** | 文件 CRUD、文件夹列表、文件元数据 | Node.js fs API |
| **FileWatcher** | 项目文件夹变化监控 | chokidar 5，事件广播到所有 BrowserWindow |
| **ProjectService** | 项目创建/打开/保存，最近项目列表 | 文件系统 + 用户偏好持久化 |
| **PreviewServerService** | 本地 HTTP 服务器，端口随机分配 | Node.js http.createServer |
| **ProtopePackageService** | `.protope` 包导入导出 | archiver（压缩）+ extract-zip（解压） |
| **ExpertChatService** | 专家对话 JSON 持久化 | 文件系统读写 |
| **UserPreferencesService** | 键值对用户配置 | 每个 key 一个 JSON 文件 |

#### PreviewServerService 详解

- 在 `127.0.0.1` 随机端口启动 HTTP 服务
- 路径映射：请求路径 → 项目文件 → 注入 CSP meta 标签和预览运行时脚本 → 返回
- 支持内容覆盖：编辑器修改后通过 `setOverride` 注入内存覆盖，无需写盘即可预览

### 6.4 窗口管理 (`src/main/windows/`)

**WindowManager** 管理三类窗口，均为无边框（frameless）隐藏标题栏样式：

| 窗口 | Hash | 尺寸 | 最小尺寸 |
|------|------|------|---------|
| 主窗口 | `#/` | 1280×800 | 960×640 |
| 专家对话 | `#expert` | 1108×720 | 800×560 |
| 帮助手册 | `#help-manual` | 960×680 | 720×480 |

---

## 7. Preload 桥接层

`src/preload/index.ts` 通过 `contextBridge.exposeInMainWorld('protope', api)` 暴露 API。

### API 契约（ProtoPEAPI 接口）

**文件系统 (10 方法):**
- `readFile`, `readBinaryFile`, `writeFile`, `writeBinaryFile`
- `deletePath`, `renamePath`, `movePath`, `copyPath`
- `createFile`, `createDirectory`, `listTree`, `statPath`, `openPath`

**对话框 (9 方法):**
- `openDirectory`, `openFiles`, `openUploadFiles`, `openAttachmentFiles`
- `grantDirectoryAccess`, `saveFileAs`, `saveContent`, `saveBinary`, `saveZipEntries`

**AI (6 方法 + 3 事件监听):**
- `startChat`, `abortChat`, `testConnection`, `detectOllama`
- `onStreamChunk`, `onStreamEnd`, `onStreamError`

**预览服务 (5 方法):**
- `previewServerStart`, `previewServerStop`, `previewServerGetInfo`
- `previewServerSetOverride`, `previewServerClearOverrides`

---

## 8. Renderer 进程详细设计

### 8.1 路由分发 (`App.tsx`)

```typescript
window.location.hash === '#expert'      → ExpertChatApp
window.location.hash === '#help-manual'  → HelpManualApp
其他                                    → MainApp (RootLayout)
```

### 8.2 主布局 (`RootLayout.tsx`)

三列响应式布局：
```
┌────────────────────────────────────────────────────┐
│              TitleBar (自定义标题栏)                │
├────────┬────────────────────────┬──────────────────┤
│        │                      │   ChatPanel      │
│ File   │    Editor / Preview  │   or             │
│ Tree   │    (中间主区域)       │   Requirements   │
│        │                      │   Panel           │
│ Sidebar│                      │  (可隐藏右侧面板) │
└────────┴────────────────────────┴──────────────────┘
```

### 8.3 Zustand Stores (15 个)

| Store | 状态管理 | 持久化 |
|-------|---------|--------|
| `useAppStore` | 全局 UI 状态，侧栏/面板可见性，视图切换 | 否 |
| `useAIConfigStore` | AI Provider/Model/API Key | 是 (Main-backed) |
| `useChatStore` | 对话消息、输入、附件、流状态 | 否 |
| `useEditorStore` | 编辑器标签页、内容、脏状态 | 否 |
| `useFileTreeStore` | 文件树节点、展开/选中/拖拽状态 | 否 |
| `useProjectStore` | 当前项目、文件列表、最近项目 | 否 |
| `useRequirementsStore` | 需求项列表、当前项、高亮目标 | 否 |
| `useExpertChatStore` | 专家对话消息、流状态 | 否 |
| `useThemeStore` | 主题偏好 (light/dark/system) | 是 |
| `useExpertConfigStore` | 专家配置/profile | 是 |
| `usePreviewTabsStore` | 预览标签页 | 否 |
| `useShortcutStore` | 用户自定义快捷键 | 是 (Main-backed) |
| `useAgentStore` | AI 代理步骤追踪 | 否 |
| `useWritePermissionStore` | 文件系统写权限 | 是 |

持久化基于 `createMainBackedStorage`，数据通过 IPC 存储到 Main 进程的 `userData` 目录。

### 8.4 核心组件

#### ChatPanel — 对话面板 (`components/chat/ChatPanel.tsx`)

功能：
- 消息列表（用户/AI 交替展示）
- Markdown 渲染（代码块、数学公式、图表、高亮）
- 流式输出（代码块生成动画、Think 折叠、图表渲染）
- 模型选择器（DeepSeek/Qwen/Ollama）
- 文件附件标记

子组件链：
```
ChatPanel
├── ChatMessage (消息容器)
│   ├── ChatThinkingBubble (思考过程)
│   ├── ChatStepBubble (执行步骤)
│   └── ChatTaskBubble (任务列表)
├── ChatInput (输入框)
├── ChatMarkdown (Markdown 渲染)
│   ├── ChatCodeBlock (代码高亮 + 复制)
│   ├── ChatDiagramBlock (Mermaid 图表)
│   ├── ChatEchartsBlock (ECharts 图表)
│   └── ChatMathBlock (KaTeX 数学)
├── ChatModelSelector (模型选择)
└── ChatFileTag (文件标签)
```

#### PreviewPanel — 预览面板 (`components/preview/PreviewPanel.tsx`)

功能：
- HTML 文件实时预览 iframe
- 导航栏与多标签页
- 图片/视频/文档（DOCX/XLSX）预览
- 运行时注入脚本：元素检查、导航拦截、需求标记

```typescript
// 支持的预览类型
HTML  →  iframe + 运行时注入
图片  →  <img> 标签
视频  →  <video> 标签
DOCX  →  mammoth.js 转换
XLSX  →  xlsx.js 表格渲染
```

#### FileTree — 文件树 (`components/file-tree/`)

功能：
- 虚拟列表渲染（@tanstack/react-virtual）
- 拖拽排序与移动（@dnd-kit）
- 右键菜单（创建/重命名/删除/复制/导出）
- 外部文件拖入上传
- 文件类型图标

#### CodeEditor — 代码编辑器 (`components/editor/`)

功能：
- CodeMirror 6 编辑器
- 语言自动检测（HTML/CSS/JS）
- 编辑器标签页管理
- 实时保存与预览覆盖同步

#### RequirementsPanel — 需求面板 (`components/requirements/`)

功能：
- 需求项 CRUD
- 从预览上下文（页面/弹窗/视图模块）创建需求
- 富文本 Markdown 编辑器
- 表格编辑器
- AI 润色/格式化
- 附件（图片/文件）

### 8.5 自定义 Hooks (23 个)

| Hook | 用途 |
|------|------|
| `useAI` | AI 对话编排 |
| `useAIChat` | 对话状态管理 |
| `useAutoSelectConfiguredModel` | 自动选择已配置模型 |
| `useChatHistory` | 对话历史持久化 |
| `useEditor` | 编辑器交互 |
| `useExpertChat` | 专家对话编排 |
| `useExpertConversations` | 专家对话管理 |
| `useExportProject` | 导出流程 |
| `useFileTree` | 文件树交互 |
| `useFileWatcher` | 文件监控集成 |
| `useHomeActions` | 首页操作 |
| `useHtmlPreview` | HTML 预览逻辑 |
| `useIPC` | IPC 调用封装 |
| `useKeyboardShortcuts` | 快捷键绑定 |
| `useMenuActions` | 菜单动作处理 |
| `usePlatform` | 平台检测 |
| `usePreview` | 预览面板 |
| `usePreviewServer` | 预览服务生命周期 |
| `useProject` | 项目管理 |
| `useProjectPermissions` | 项目权限 |
| `useRequirements` | 需求管理 |
| `useTheme` | 主题初始化 |
| `useWindowState` | 窗口最大化/恢复 |

---

## 9. Shared 共享层

Shared 层代码可被 Main 和 Renderer 进程同时引用（通过 `@shared` 别名），避免逻辑重复。

### 9.1 AI 共享逻辑 (`src/shared/ai/`)

#### Prompts (`prompts.ts`)

核心 System Prompt 及组装函数：

```typescript
buildSystemPrompt()           // 角色设定 + 工具说明
buildMemoryPrompt(summary)    // 历史总结注入
buildFileContextPrompt(files) // 项目文件注入
buildGenerationPrompt(req)    // 代码生成指令
buildFormatRetryPrompt()      // 格式修正重试
assembleLLMMessages(...)      // 完整消息数组组装
summarizeHistory(...)         // 对话历史总结
```

#### Code Parser (`codeParser.ts`)

AI 输出解析管线：

```
AI 原始输出
  → 优先解析 XML <files> 块
  → 回退 JSON 格式
  → 回退 Markdown fenced code blocks
  → 路径安全检查
  → 内容有效性验证
  → 规范文件路径映射
  → GeneratedFile[]
```

#### Task Parser (`taskParser.ts`)

解析 `<plan>` 和 `<task>` XML 块，提取任务列表，支持：
- 任务状态追踪 (pending / in_progress / completed / failed)
- 从生成文件名回退创建任务项

#### Thinking Parser (`thinkingParser.ts`)

增量解析 `<think>` 标签，用于流式展示 AI 思考过程（折叠显示）。

#### Response Mode (`responseMode.ts`)

检测 AI 输出意图：
- `answer` — 纯文本回答（不生成代码）
- `generate` — 生成原型代码

#### Path Security (`pathSecurity.ts`)

验证 AI 生成的文件路径，防止：
- 目录遍历攻击（`../`）
- 系统文件覆盖
- 非法文件扩展名

### 9.2 Preview 系统 (`src/shared/preview/`)

#### previewRuntime.ts (1325 行)

注入到预览 iframe 的核心运行时脚本，功能：

```
导航拦截
├── <a> 标签点击拦截 → App 内导航
├── location 变更监听 → 同步上下文
└── Mermaid 节点点击 → 图表导航

元素检查
├── Hover 高亮边框
├── Click 选中 + 信息收集
└── 模态/视图面板识别

需求标记
├── 需求项高亮标记
├── 需求关联元素绑定
└── 上下文感知

Tooltip 系统
├── 元素名称提取
├── 位置计算
└── 自动消失

图表注入
└── Mermaid/ECharts 运行时引导
```

### 9.3 类型系统 (`src/shared/types/`)

#### AI 类型 (`ai.ts`)

```typescript
AIProvider           → 'deepseek' | 'qwen' | 'ollama'
ProviderConfig       → { id, label, baseURL, defaultModel, models }
ChatMessage          → 对话消息（role, content, attachments）
StreamChunk          → 流式数据块（type, content, requestId）
GenerationResult     → 文件生成结果
AgentStep            → 代理执行步骤
```

#### Project 类型 (`project.ts`)

```typescript
ProjectMeta          → { name, path, createdAt, updatedAt, htmlCount }
FileNode             → 文件树节点 (name, path, type, children)
ProjectTree          → FileNode[] 文件树
```

#### Requirements 类型 (`requirements.ts`)

```typescript
RequirementItem      → { id, title, description, targetScope, attachments }
TargetScope          → { page, modal, view, element }
RequirementAttachment → { name, type, data, path }
```

---

## 10. IPC 通信协议

### 10.1 通道定义 (`src/shared/ipc/channels.ts`)

所有 IPC 通道名称集中在 `IPC_CHANNELS` 常量对象：

| 类别 | 通道 | 方向 | 说明 |
|------|------|------|------|
| **Demo** | `demo:ping` | Renderer→Main | 连通性测试 |
| | `demo:get-app-info` | Renderer→Main | 获取应用信息 |
| **Window** | `window:minimize/maximize/close/create` | Renderer→Main | 窗口控制 |
| | `window:maximize-changed` | Main→Renderer | 窗口状态变更通知 |
| **File** | `file:read/write/read-binary/write-binary` | Renderer→Main | 文件读写 |
| | `file:delete/rename/move/copy/create/create-dir` | Renderer→Main | 文件操作 |
| | `file:list-tree/stat/open-path` | Renderer→Main | 文件查询 |
| | `file:changed` | Main→Renderer | 文件变更通知 |
| | `file:watch-start/watch-stop` | Renderer→Main | 文件监控启停 |
| **Dialog** | `dialog:open-directory/files/upload-files/...` | Renderer→Main | 系统对话框 |
| **AI** | `ai:chat-start` | Renderer→Main | 发起 AI 对话 |
| | `ai:chat-abort` | Renderer→Main | 中断 AI 对话 |
| | `ai:stream-chunk/end/error` | Main→Renderer | 流式输出事件 |
| | `ai:test-connection` | Renderer→Main | 测试 Provider 连接 |
| | `ai:detect-ollama` | Renderer→Main | 探测本地 Ollama |
| **Generation** | `generation:apply` | Renderer→Main | 应用文件生成 |
| **Menu** | `menu:action` | Main→Renderer | 菜单动作事件 |
| **Shortcuts** | `shortcuts:sync` | Renderer→Main | 同步快捷键配置 |
| **Project** | `project:create/open/save/export` | Renderer→Main | 项目生命周期 |
| **Preferences** | `preferences:get/set/remove` | Renderer→Main | 用户偏好 |
| **Preview** | `preview:server-start/stop/get-info` | Renderer→Main | 预览服务 |
| | `preview:server-set-override/clear-overrides` | Renderer→Main | 预览内容覆盖 |
| **Expert** | `expert:load-conversations/save-conversations` | Renderer→Main | 专家对话持久化 |

### 10.2 响应格式

```typescript
interface IPCResponse<T = undefined> {
  success: boolean
  data?: T
  error?: string
}
```

---

## 11. 数据流与核心流程

### 11.1 AI 代码生成完整流程

```
用户输入需求文本
        │
        ▼
[ChatInput] 提交消息
        │
        ▼
[useAIChat hook] store → ipc.startChat()
        │
        ▼
[Preload bridge] → Main Process
        │
        ▼
[AIService.streamChat()]
  ├── ContextMemory 构建消息数组
  │   ├── System Prompt (角色 + 工具说明)
  │   ├── 项目文件上下文 (注入代码摘要)
  │   ├── 对话历史 (最多30轮 + 汇总)
  │   └── 用户当前输入
  ├── 创建 OpenAICompatibleAdapter
  ├── 发起 SSE 流式请求
  └── 逐块返回 StreamChunk
        │
        ▼
[stream-chunk 事件] → Renderer
  ├── ThinkingStreamParser 解析 <think> 块
  ├── parseStreamingFiles 增量解析 <files>
  └── ChatStore 更新消息内容
        │
        ▼
[stream-end 事件]
  ├── parseGeneratedFilesWithFallback 解析完整输出
  ├── pathSecurity 路径安全检查
  ├── fileContentValidation 内容有效性验证
  ├── filterValidGeneratedFiles 过滤无效文件
  └── normalizeGeneratedToCanonical 规范路径映射
        │
        ▼
[generation:apply] → Main Process
        │
        ▼
[FileGenerationEngine.applyFiles()]
  ├── 冲突策略 (overwrite/skip/rename)
  ├── 写入项目文件系统
  └── 返回 ApplyGenerationResult
        │
        ▼
[FileWatcher] 检测变更 → 通知 Renderer
        │
        ▼
[FileTreeStore] 更新文件列表
[EditorStore] 刷新标签页
[PreviewServer] 自动重载预览
```

### 11.2 预览服务数据流

```
[PreviewServerService.start()]
  ├── 随机端口，127.0.0.1
  └── 返回 { port, url }
        │
        ▼
[PreviewPanel] 创建 iframe → http://127.0.0.1:{port}/index.html
        │
        ▼
[HTTP Request 到达]
  ├── 解析请求路径 → 匹配项目文件
  ├── 检查内存覆盖 (editor overrides)
  ├── 注入 CSP meta + 预览运行时脚本
  └── 返回响应
        │
        ▼
[Preview Runtime (注入脚本)]
  ├── 拦截 <a> 点击 → 同域导航
  ├── 监听 location 变更 → 更新预览上下文
  ├── Hover/Click 元素检测
  ├── 需求标记高亮
  └── 图表运行时引导
```

### 11.3 需求创建流程

```
用户在预览中选中元素（页面/弹窗/视图模块）
        │
        ▼
[Preview Runtime] 收集上下文信息
  → page path / modal id / view id / element info
        │
        ▼
[RequirementsPanel] 创建需求表单
  ├── 预填目标上下文
  ├── Markdown 富文本编辑器
  └── 可选附件上传
        │
        ▼
[保存需求]
  ├── 写入 .protope/需求明细.json
  ├── 附件写入 .protope/requirements-attachments/
  └── 更新 RequirementsStore
```

### 11.4 .protope 包导出流程

```
[ExportProjectDialog]
  ├── 选择模式: preview (只读预览) / edit (完整编辑)
  └── 触发导出
        │
        ▼
[ProtopePackageService.exportPackage()]
  ├── 创建 zip 归档
  │   ├── manifest.json (包元信息)
  │   ├── prototype/ (项目文件)
  │   │   ├── index.html
  │   │   ├── styles.css
  │   │   └── script.js
  │   └── meta/
  │       ├── chat-history.json
  │       ├── 需求明细.json
  │       └── requirements-attachments/
  └── 写入 .protope 文件
```

---

## 12. 配置与部署

### 12.1 开发环境配置

```bash
# 安装依赖
npm install

# 生成 PDF 中文字体
npm run prepare:pdf-font

# 开发模式
npm run dev

# 类型检查
npm run typecheck

# 构建
npm run build
```

### 12.2 分发构建

```bash
# Windows (NSIS 安装包)
npm run dist:win

# macOS Intel (DMG)
npm run dist:mac-intel

# macOS Apple Silicon (DMG)
npm run dist:mac-arm

# 全平台
npm run dist:all
```

### 12.3 AI Provider 配置

| Provider | API 地址 | 需要 API Key | 默认模型 |
|----------|---------|-------------|---------|
| DeepSeek | `https://api.deepseek.com/v1` | 是 | `deepseek-chat` |
| Qwen | `https://dashscope.aliyuncs.com/compatible-mode/v1` | 是 | `qwen-plus` |
| Ollama | `http://localhost:11434/v1` | 否 | 用户选择 |

### 12.4 项目元数据结构

每个项目根目录下包含：

```
my-project/
├── index.html            # 主页面
├── styles.css            # 样式
├── script.js             # 脚本
├── .protope.json         # 项目元数据
└── .protope/             # 内部数据目录
    ├── chat-history.json    # 对话历史
    ├── 需求明细.json        # 需求列表
    └── requirements-attachments/ # 需求附件
```

### 12.5 .protope 包格式

包格式版本 1，ZIP 压缩，扩展名 `.protope`：

```
my-project.protope
├── manifest.json         # {"format":"protope-package","version":1,"mode":"preview"|"edit"}
├── prototype/            # 项目源文件
│   ├── index.html
│   ├── styles.css
│   └── script.js
└── meta/                 # 元数据 & 历史
    ├── chat-history.json
    ├── 需求明细.json
    └── requirements-attachments/
```

---

## 13. 常见任务

### 13.1 添加新的 AI Provider

1. `src/shared/types/ai.ts` — 添加新的 `AIProvider` 联合类型值
2. `src/shared/ai/providers.ts` — 添加 `ProviderConfig`
3. 如 API 非 OpenAI 兼容，在 `src/main/ai/adapters/` 创建新适配器
4. `src/renderer/components/chat/ChatModelSelector.tsx` — 添加 UI 选项

### 13.2 添加新的 IPC 通道

1. `src/shared/ipc/channels.ts` — 添加通道常量
2. 对应 handler 文件 — 注册 `ipcMain.handle`
3. `src/preload/index.ts` — 暴露 API 方法
4. `src/shared/types/api.ts` — 添加类型签名

### 13.3 添加新的 Zustand Store

1. `src/renderer/stores/` — 创建新 Store
2. 如需持久化，使用 `createMainBackedStorage`
3. 在组件中通过 `useXxxStore()` Hook 使用

### 13.4 扩展预览文件类型

1. `src/shared/preview/previewFileKind.ts` — 添加文件扩展名映射
2. `src/renderer/components/preview/` — 添加新的预览组件
3. `src/renderer/components/preview/PreviewPanel.tsx` — 集成渲染

### 13.5 添加新的对话框

1. `src/shared/ipc/channels.ts` — 添加通道常量
2. `src/main/ipc/handlers/dialog.handler.ts` — 实现处理逻辑
3. `src/preload/index.ts` — 添加 API 方法
4. `src/shared/types/api.ts` — 添加类型签名

---

## 14. 附录：文件清单

### 源代码统计

| 区域 | 文件数量 |
|------|---------|
| Shared（类型 + AI + Preview + Requirements + Expert + Shortcuts） | ~60 |
| Main（handlers + services + ai + windows + menu + utils） | ~35 |
| Preload | 1 |
| Renderer（components + stores + hooks + services + modules） | ~125 |
| **总计** | **~220+** |

### 关键文件索引

| 文件 | 行数 | 重要性 |
|------|------|--------|
| `src/shared/preview/previewRuntime.ts` | 1325 | 核心 — 预览运行时注入 |
| `src/main/ai/AIService.ts` | — | 核心 — AI 流式对话 |
| `src/main/services/PreviewServerService.ts` | — | 核心 — 预览 HTTP 服务 |
| `src/shared/ai/prompts.ts` | — | 核心 — System Prompt 工程 |
| `src/shared/ai/codeParser.ts` | — | 核心 — AI 输出解析 |
| `src/renderer/components/chat/ChatPanel.tsx` | — | 核心 — 对话交互 |
| `src/renderer/components/preview/PreviewPanel.tsx` | — | 核心 — 预览交互 |
| `src/shared/ipc/channels.ts` | 97 | 核心 — IPC 协议定义 |
| `src/shared/types/api.ts` | 141 | 核心 — API 契约 |
| `src/renderer/stores/` | 15 文件 | 核心 — 状态管理 |
