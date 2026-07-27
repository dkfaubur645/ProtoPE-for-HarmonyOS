# ProtoPE 产品功能与业务规格说明书

> **版本:** v1.20.28（与 `package.json` 同步）  
> **用途:** 供 HarmonyOS 原生应用开发参考的产品级规格文档  
> **关联文档:** [PROTOPE_TECHNICAL_DOCS.md](./PROTOPE_TECHNICAL_DOCS.md)（Electron 桌面版技术实现）、[AGENTS.md](./AGENTS.md)（工程约定）

---

## 目录

1. [文档说明](#1-文档说明)
2. [产品定位](#2-产品定位)
3. [用户角色与场景](#3-用户角色与场景)
4. [核心概念与领域模型](#4-核心概念与领域模型)
5. [业务实体关系](#5-业务实体关系)
6. [功能模块总览](#6-功能模块总览)
7. [界面结构与导航](#7-界面结构与导航)
8. [核心业务流程](#8-核心业务流程)
9. [数据模型与存储规范](#9-数据模型与存储规范)
10. [权限、模式与约束](#10-权限模式与约束)
11. [AI 子系统业务规则](#11-ai-子系统业务规则)
12. [预览子系统业务规则](#12-预览子系统业务规则)
13. [需求管理业务规则](#13-需求管理业务规则)
14. [项目包（.protope）格式规范](#14-项目包protope格式规范)
15. [外部集成](#15-外部集成)
16. [模块依赖与状态边界](#16-模块依赖与状态边界)
17. [HarmonyOS 原生实现建议](#17-harmonyos-原生实现建议)
18. [附录](#18-附录)

---

## 1. 文档说明

### 1.1 目标读者

- HarmonyOS（ArkTS / ArkUI）原生客户端开发者
- 产品 / 架构设计人员
- 需要理解 ProtoPE 业务边界但不依赖 Electron 实现细节的工程师

### 1.2 文档范围

| 包含 | 不包含 |
|------|--------|
| 产品功能清单、业务规则、用户流程 | Electron IPC、Preload、Vite 构建细节 |
| 领域实体、关系、数据格式 | React 组件实现、Tailwind 样式 |
| 平台无关的服务层职责划分 | 具体 npm 依赖版本（见技术文档） |
| HarmonyOS 映射建议 | 已完成的 OHOS Electron 移植代码 |

### 1.3 与桌面版的关系

当前仓库以 **Electron 桌面应用** 为参考实现。HarmonyOS 原生版应**复现相同的业务语义与数据格式**，底层技术栈可替换为：

- 文件系统 → `@ohos.file.fs` / 沙箱目录
- 本地 HTTP 预览 → Web 组件 + 本地资源加载 / 内存注入
- LLM 调用 → `@ohos.net.http` SSE 流式
- 持久化 → Preferences / 关系型数据库 / 文件 JSON

业务逻辑中大量纯函数位于 `src/shared/`，可作为跨平台共享层直接移植或重写。

---

## 2. 产品定位

### 2.1 一句话描述

**ProtoPE** 是一款 AI 驱动的 Web 原型设计与需求标注工具：用户用自然语言描述界面需求，大模型生成可运行的 HTML/CSS/JS 原型；用户在预览中验证交互、标注需求，并将项目打包交付。

### 2.2 核心价值

| 价值 | 说明 |
|------|------|
| **快速原型** | 自然语言 → 可运行多页 Web 原型，缩短从想法到可视化的路径 |
| **需求沉淀** | 在预览上下文中创建页面/模块/弹窗/元素级需求，附带 Markdown 与附件 |
| **协作交付** | 导出可编辑包（`.protope`）、只读预览包（`.protopep`）、风格模板（`.protopet`） |
| **设计咨询** | 独立「专家对话」模式，仅讨论 UI/UX，不写项目文件 |
| **风格复用** | 模板库 + AI 风格摘要，新建项目时保持视觉一致性 |

### 2.3 技术栈约束（AI 生成侧）

AI **只能生成**纯 HTML、CSS、原生 JavaScript（ES6+），禁止 React/Vue/Angular、后端代码、构建工具链。这是产品级硬约束，HarmonyOS 版必须保持一致。

---

## 3. 用户角色与场景

### 3.1 角色

| 角色 | 典型行为 |
|------|----------|
| **原型设计者** | 创建项目、与 AI 对话生成/修改页面、编辑代码、预览验证 |
| **需求分析者** | 在预览中标注需求、编写说明、上传附件、AI 润色 |
| **评审/验收方** | 打开 `.protopep` 预览包，只读浏览原型与需求明细 |
| **模板维护者** | 导出模板、管理模板库、基于模板创建新项目 |

### 3.2 典型场景

```
场景 A — 从零创建原型
  首页新建 → AI 描述需求 → 生成 index.html/styles.css/script.js → 预览调整 → 保存 .protope

场景 B — 迭代修改
  打开项目 → 选中预览元素加入对话 → AI 修改指定区域 → 编辑器微调 → 全部保存

场景 C — 需求标注与交付
  切换「需求」视图 → 从预览创建页面/弹窗/模块需求 → 写 Markdown + 附件 → 导出 .protopep 给客户

场景 D — 模板复用
  导出 .protopet → 加入模板库 → 首页「基于模板创建」→ AI 生成时继承风格摘要

场景 E — 专家咨询（不写文件）
  打开专家对话窗口 → 选择专家 Profile → 讨论 UI/UX 方案 → 导出对话为 Word（可选）
```

---

## 4. 核心概念与领域模型

### 4.1 概念词汇表

| 术语 | 英文 | 定义 |
|------|------|------|
| **项目** | Project | 一次原型设计工作单元，对应磁盘上一个工作目录 |
| **原型** | Prototype | 项目内由 HTML/CSS/JS + 文本资源构成的可运行 Web 应用 |
| **资产** | Asset | 用户上传的二进制文件（图片/PDF/Office/视频），AI 只能引用不能生成 |
| **需求项** | Requirement | 绑定到页面/模块/弹窗/元素的说明记录，含 Markdown 与附件 |
| **项目包** | Protope Package | ZIP 格式的 `.protope` / `.protopep` / `.protopet` 分发文件 |
| **Provider** | LLM Provider | 大模型后端（DeepSeek、Qwen、Ollama 等），OpenAI 兼容协议 |
| **主对话** | Chat | 项目内 AI 生成对话，伴随文件写入 |
| **专家对话** | Expert Chat | 跨项目的 UI/UX 咨询对话，**不生成文件** |
| **生成计划** | Generation Plan | AI 写盘前的任务分解，需用户确认（复杂请求） |
| **预览服务器** | Preview Server | 本地 HTTP 服务，提供原型页面渲染与运行时注入 |
| **模板** | Template | 带风格摘要的可复用项目起点（`.protopet`） |

### 4.2 导出模式（ExportMode）

| 模式 | 扩展名 | 可编辑 | 含 AI 历史 | 用途 |
|------|--------|--------|------------|------|
| `edit` | `.protope` | ✅ | ✅ | 完整可编辑项目 |
| `preview` | `.protopep` | ❌ | ❌ | 只读交付/验收 |
| `template` | `.protopet` | — | — | 模板源，通过模板库创建副本 |

---

## 5. 业务实体关系

### 5.1 实体关系图

```mermaid
erDiagram
    Project ||--o{ PrototypeFile : contains
    Project ||--o{ RequirementItem : contains
    Project ||--o{ ChatMessage : "edit mode only"
    Project ||--o{ RequirementAttachment : "via requirements"
    Project ||--|| ProjectMeta : "root .protope.json"
    Project ||--o{ InternalMeta : ".protope/ dir"

    ProtopePackage ||--|| Project : "import/export"
    ProtopePackage ||--|| PackageManifest : contains
    ProtopePackage ||--o{ PrototypeFile : "prototype/"
    ProtopePackage ||--o{ InternalMeta : "meta/"

    TemplateLibrary ||--o{ TemplateItem : manages
    TemplateItem }o--|| ProtopePackage : ".protopet source"

    ExpertConversation ||--o{ ChatMessage : contains
    ExpertConversation }o--o| ExpertProfile : "optional expert"

    ChatSession ||--|| LLMProvider : uses
    ChatSession ||--o{ AttachedFile : references
    ChatSession ||--o| GenerationPlan : "complex requests"

    PreviewSession ||--|| Project : serves
    PreviewSession ||--o{ ContentOverride : "unsaved editor content"

    UserPreferences ||--o{ ModelConfig : stores
    UserPreferences ||--o{ ShortcutMap : stores
    UserPreferences ||--o{ ThemePreference : stores
```

### 5.2 实体生命周期

| 实体 | 创建 | 持久化位置 | 销毁 |
|------|------|-----------|------|
| Project | 首页新建 / 打开包 / 从模板创建 | 工作区目录 + `.protope.json` | 关闭项目 / 删除工作区 |
| ChatMessage（主对话） | 用户发送消息 | `.protope/chat-history.json` | 随项目删除 |
| RequirementItem | 预览上下文创建 / 手动新建 | `.protope/需求明细.json` | 用户删除 |
| ExpertConversation | 专家窗口新建 | `userData/expert-chat/conversations.json` | 用户删除 |
| TemplateItem | 添加 `.protopet` 到库 | `userData/templates/templates.json` + 文件副本 | 从库移除 |
| PreviewServer | 打开项目时启动 | 内存（端口随机） | 关闭项目 / 切换项目 |

---

## 6. 功能模块总览

### 6.1 模块矩阵

| 模块 ID | 名称 | 优先级 | 依赖 | 说明 |
|---------|------|--------|------|------|
| M01 | 首页 / 启动器 | P0 | 项目管理 | 新建、打开、最近项目、模板入口 |
| M02 | 项目管理 | P0 | 文件系统、打包服务 | 创建/打开/保存/切换/最近列表 |
| M03 | 文件管理 | P0 | 文件系统 | 树形浏览、CRUD、拖拽、上传 |
| M04 | AI 主对话 | P0 | LLM、文件生成引擎 | 流式对话、附件、计划确认、写盘 |
| M05 | 代码编辑 | P1 | 文件管理、预览 | 多标签编辑器、语法高亮、脏状态 |
| M06 | 实时预览 | P0 | 预览服务器、Web 组件 | iframe/Web 渲染、导航、元素选取 |
| M07 | 需求管理 | P1 | 预览上下文 | CRUD、Markdown、附件、AI 润色 |
| M08 | 项目导出 | P1 | 打包服务 | .protope / .protopep / .protopet / HTML ZIP |
| M09 | 专家对话 | P2 | LLM | 独立会话、Profile、联网搜索 |
| M10 | 设置 | P1 | 用户偏好 | 模型、专家、联网、模板、主题、关于 |
| M11 | 模板库 | P2 | 打包服务、AI | 添加/删除模板、风格摘要、基于模板创建 |
| M12 | 图表（Excalidraw） | P3 | 文件系统 | `.excalidraw` 独立编辑窗口 |
| M13 | 帮助手册 | P3 | — | 内置操作文档 |
| M14 | 快捷键 | P2 | 用户偏好 | 可自定义全局快捷键 |
| M15 | 写入权限 | P1 | 安全 | AI 写盘前用户授权 |

### 6.2 模块交互概览

```
                    ┌─────────────┐
                    │   首页 M01   │
                    └──────┬──────┘
                           │ 打开/新建
                    ┌──────▼──────┐
         ┌──────────│  项目管理 M02 │──────────┐
         │          └──────┬──────┘          │
         │                 │                 │
    ┌────▼────┐     ┌──────▼──────┐    ┌────▼────┐
    │文件管理 M03│     │  工作区 Shell │    │导出 M08 │
    └────┬────┘     └──────┬──────┘    └─────────┘
         │          ┌──────┼──────┐
         │     ┌────▼──┐ ┌─▼───┐ ┌▼──────┐
         │     │AI对话 │ │预览 │ │需求 M07│
         │     │ M04  │ │ M06 │ └───────┘
         │     └───┬──┘ └──┬──┘
         │         │ 写盘   │ 上下文
         └─────────┴────────┘
```

---

## 7. 界面结构与导航

### 7.1 应用级页面

| 页面 | 路由/入口 | 说明 |
|------|----------|------|
| **首页** | 无项目时默认 | 启动器：创建、打开、最近、专家、图表、帮助、设置 |
| **主工作区** | 打开项目后 | 三栏布局：文件树 \| 中央区 \| 右侧面板 |
| **专家对话** | 独立窗口/页面 | 会话列表 + 对话区，不写项目文件 |
| **帮助手册** | 独立窗口/页面 | 可搜索的 Markdown 文档 |
| **设置** | 独立窗口/Sheet | 分段：通用、模型、专家、联网、模板、系统、关于 |
| **图表编辑** | 独立窗口/页面 | Excalidraw 画布 |

HarmonyOS 建议：首页 + 主工作区用 Navigation 栈；专家/帮助/设置用 SubWindow 或全屏 Modal。

### 7.2 主工作区视图 Tab

| Tab | ID | 中央区域 | 右侧面板 | 预览模式可用 |
|-----|-----|---------|---------|-------------|
| **创建** | `create` | 编辑器 + 预览（可切换） | AI 对话 | ❌ |
| **需求** | `requirements` | 预览 + 需求标注 | 需求列表/详情 | ❌ |
| **预览** | `preview` | 全屏预览 | 需求只读（预览包）或隐藏 | ✅ |

快捷键：`Cmd/Ctrl+1/2/3` 切换视图。

### 7.3 主工作区布局

```
┌────────────────────────────────────────────────────────────┐
│  标题栏：项目名 | 创建/需求/预览 | 专家 | 导出 | 设置        │
├──────────┬─────────────────────────────┬───────────────────┤
│          │                             │                   │
│  文件树   │     中央工作区               │   右侧面板         │
│  (M03)   │  编辑器 / 预览 / 需求标注     │  AI对话 / 需求表单 │
│          │                             │                   │
│  可折叠   │                             │   可折叠           │
└──────────┴─────────────────────────────┴───────────────────┘
```

### 7.4 预览子模式

| 模式 | ID | 说明 |
|------|-----|------|
| 单页预览 | `page` | 单个 HTML 页面 iframe/Web 渲染 |
| 画布概览 | `canvas` | 多页面缩略图总览 |
| 元素选取 | `selectElementMode` | 悬停高亮 + 点击添加到 AI 对话 |
| 需求标记 | `requirementMarkersVisible` | 在预览上显示需求标记点 |

---

## 8. 核心业务流程

### 8.1 新建空白项目

```
用户点击「新建空白项目」
  → 创建工作区目录（UUID）
  → 写入默认文件：index.html, styles.css, script.js
  → 写入 .protope.json（ProjectMeta）
  → 启动文件监听
  → 启动预览服务器（127.0.0.1:随机端口）
  → 进入主工作区「创建」视图
  → documentPath = null（尚未保存为 .protope 包）
```

### 8.2 打开项目包

```
用户选择 .protope 或 .protopep
  → 解压 ZIP 到临时目录
  → 校验 manifest.json（format、version、exportMode）
  → 复制 prototype/ → 新工作区
  → 复制 meta/ → 工作区/.protope/
  → 恢复 ProjectMeta（id、name、exportMode）
  → 加载 chat-history.json（仅 edit 模式）
  → 加载 需求明细.json
  → 启动预览 + 文件监听
  → 若为 preview 模式：锁定为只读，仅允许「预览」Tab
```

### 8.3 AI 对话与文件生成（主流程）

```
用户输入消息（可附带文件/目录/预览元素）
  → [复杂请求?] 是 → 第一轮 planOnly：AI 输出计划 → 显示 PlanConfirm 气泡
                    → 用户确认 → 第二轮：AI 输出 <files> XML → 解析写盘
                    否 → 直接流式生成
  → 流式接收 chunk（含 thinking 可选）
  → 检测模式标记：<!-- protope:mode=answer --> 或 generate
  → answer 模式：仅展示文本，不写盘
  → generate 模式：
      → 解析 <plan> 任务列表（可选）
      → 解析 <files> 块
      → [写入权限?] 请求用户授权（once / all / deny）
      → FileGenerationEngine.applyFiles()
          → 路径安全校验
          → 冲突策略：overwrite / skip / rename
          → HTML 自动补全 modal id
      → 文件监听自动刷新文件树
      → 自动打开新生成的 HTML 预览
      → 更新任务列表状态（关联 file path）
  → 持久化 chat-history.json
```

### 8.4 保存项目

```
用户触发保存（Cmd/Ctrl+S）
  → 保存所有脏编辑器标签到磁盘
  → 同步需求草稿
  → 若无 documentPath：弹出「另存为」选择 .protope 路径
  → ProtopePackageService.exportPackage(mode=edit)
      → 打包 prototype/（排除 .protope、node_modules 等）
      → 打包 meta/（chat-history、需求、附件、project.json）
      → 写入 manifest.json
  → 更新 recent-projects.json
  → 更新 ProjectMeta.documentPath
```

### 8.5 从预览创建需求

```
用户在预览中右键 / 工具栏「添加需求」
  → 捕获 PreviewContextSnapshot：
      pagePath, modalContainerSelector, viewContextKey, openTriggerSelector
  → 推断 targetScope：page | modal | view | element
  → createRequirementFromContext() 生成空 RequirementItem
  → 切换到「需求」视图，打开详情编辑
  → 用户填写 name、description（Markdown）、attachments
  → 保存到 需求明细.json
```

### 8.6 导出为预览包

```
用户选择「导出为预览项目」
  → exportMode = preview
  → 打包 prototype/ + meta/（**不含** chat-history.json）
  → 输出 .protopep
  → 接收方打开后进入只读模式
```

### 8.7 项目切换保护

```
用户新建/打开/切换项目
  → prepareProjectSwitch()
      → 检查：hasUnsaved（编辑器脏状态）
      → 检查：isStreaming（AI 正在生成）
  → 若有阻塞：提示 保存 / 放弃 / 取消
  → 通过后：停止预览、停止文件监听、重置各 Store、加载新项目
```

---

## 9. 数据模型与存储规范

### 9.1 项目目录结构

```
{projectRoot}/
├── .protope.json              # 项目元数据（工作区用，不打入包）
├── index.html                 # 原型入口（AI 默认首页）
├── styles.css
├── script.js
├── {other prototype files}
└── .protope/                  # 项目内部数据（不打入 prototype/）
    ├── chat-history.json      # AI 主对话历史（edit 模式导出）
    ├── 需求明细.json           # 需求列表
    ├── requirements-attachments/  # 需求附件
    ├── template.json          # 模板元数据（从模板创建时）
    └── project.json           # 包内 meta 副本
```

### 9.2 ProjectMeta（`.protope.json`）

```typescript
interface ProjectMeta {
  id: string           // UUID
  name: string         // 显示名称
  path: string         // 工作区绝对路径
  documentPath: string | null  // .protope 文件路径，未保存时为 null
  exportMode: 'preview' | 'edit' | 'template'
  createdAt: string    // ISO 8601
  updatedAt: string
}
```

### 9.3 需求数据（`需求明细.json`）

```typescript
interface PersistedRequirements {
  version: number
  items: RequirementItem[]
}

interface RequirementItem {
  id: string
  pagePath: string                    // 相对项目根，如 "index.html"
  targetType: 'page' | 'element'
  targetScope: 'page' | 'modal' | 'view' | 'element'
  selector: string                    // CSS 选择器；页面级为 "body"
  tagName?: string
  modalContainerSelector?: string     // 弹窗容器选择器
  openTriggerSelector?: string        // 打开弹窗的触发元素
  viewContextKey?: string             // 页内模块/视图标识
  name: string
  description: string                 // Markdown 或纯文本
  descriptionFormat: 'markdown' | 'plain'
  attachments: RequirementAttachment[]
  createdAt: number                   // Unix ms
  updatedAt: number
}

interface RequirementAttachment {
  id: string
  name: string
  path: string                        // 相对项目根
}
```

### 9.4 对话消息（`chat-history.json`）

```typescript
interface ChatMessage {
  id: string
  role: 'system' | 'user' | 'assistant'
  content: string
  timestamp: number
  isStreaming?: boolean
  kind?: 'message' | 'step' | 'thinking' | 'tasks' | 'plan-confirm'
  step?: { label: string; detail: string; status: 'running' | 'completed' | 'failed' }
  taskList?: { label: string; items: GenerationTaskItem[] }
  planConfirm?: {
    requirements: string[]
    plan: Array<{ id?: string; label: string; files?: string[] }>
    status: 'pending' | 'confirmed' | 'cancelled'
    originalUserMessage: string
  }
  segments?: Array<{ type: 'text'; value: string } | { type: 'attachment'; tag: AttachedFileTag }>
  attachedFiles?: AttachedFileTag[]
  searchSources?: Array<{ title: string; url: string; snippet: string }>
}
```

### 9.5 专家对话（`userData/expert-chat/conversations.json`）

```typescript
interface PersistedExpertConversations {
  version: 1
  conversations: ExpertConversation[]
}

interface ExpertConversation {
  id: string
  title: string
  expertId: string | null
  modelProvider?: AIProvider | null
  modelId?: string | null
  pinned: boolean
  createdAt: number
  updatedAt: number
  messages: ChatMessage[]
}
```

### 9.6 用户偏好（`userData/user-preferences/`）

每个 key 一个 JSON 文件，通过 Preferences 服务读写。主要 key：

| Key 域 | 内容 |
|--------|------|
| AI 配置 | Provider、Model、API Keys、多模型条目列表 |
| 主题 | `light` / `dark` / `system` |
| 快捷键 | ShortcutMap |
| 专家 Profile | ExpertProfile 列表 |
| 联网搜索 | Provider（bocha/metaso）、API Key |
| 应用偏好 | 侧边栏宽度、最近视图等 |

### 9.7 文件扩展名白名单

| 类别 | 扩展名 | AI 可写 | 用户可上传 |
|------|--------|---------|-----------|
| Web 原型 | `.html` `.css` `.js` | ✅ | ✅ |
| 文本资产 | `.svg` `.json` `.csv` `.md` `.txt` `.xml` | ✅ | — |
| 二进制资产 | `.pdf` `.doc` `.docx` `.xls` `.xlsx` `.jpg` `.jpeg` `.png` `.webp` `.mp4` | ❌ | ✅ |
| 图表源文件 | `.excalidraw` | ❌ | ✅ |

**始终忽略：** `.DS_Store`、`node_modules`、`.protope.json`、`.protope`

**附件大小上限：** 100 MB（`REQUIREMENT_ATTACHMENT_MAX_BYTES`）

---

## 10. 权限、模式与约束

### 10.1 预览模式（`.protopep`）限制

| 能力 | edit 模式 | preview 模式 |
|------|-----------|--------------|
| 浏览原型 | ✅ | ✅ |
| 编辑代码 | ✅ | ❌ |
| AI 生成写盘 | ✅ | ❌ |
| 添加/修改需求 | ✅ | ❌ |
| 查看需求 | ✅ | ✅（只读） |
| 保存/导出 | ✅ | ❌ |
| 可用视图 Tab | 创建/需求/预览 | **仅预览** |

### 10.2 AI 写入权限

首次 AI 写盘前弹出授权：

| 选项 | 行为 |
|------|------|
| 本次允许 | 仅当前批次写盘 |
| 始终允许（本项目） | 记录 projectRoot，后续不再询问 |
| 拒绝 | 跳过写盘，仅展示 AI 文本 |

### 10.3 路径安全

AI 生成文件路径禁止：

- 跳出项目根目录（`../`）
- 写入忽略名单（`.protope.json`、`.protope/` 等）
- 写入非白名单扩展名
- 覆盖系统敏感路径

---

## 11. AI 子系统业务规则

### 11.1 对话模式

| 模式 | chatMode | 写文件 | System Prompt |
|------|----------|--------|---------------|
| 主对话（原型） | `prototype` | ✅（generate 模式） | `SYSTEM_PROMPT`（`src/shared/ai/prompts.ts`） |
| 专家对话 | `expert` | ❌ | `EXPERT_SYSTEM_PROMPT` |

### 11.2 意图识别（answer vs generate）

AI 必须在回复末尾输出模式标记：

- `<!-- protope:mode=answer -->` — 纯对话，不写盘
- `<!-- protope:mode=generate -->` — 输出 `<files>` XML 并写盘

**默认倾向：** 不确定时优先 answer，询问用户确认后再 generate。

### 11.3 复杂请求两轮流程

触发条件（`shouldRequirePlanConfirmation`）：长输入、多页面、多步骤描述等。

```
第一轮 (planOnly=true)
  → AI 输出需求摘要 + <plan> 任务列表
  → UI 展示 PlanConfirmBubble（确认/取消）

第二轮 (用户确认后)
  → 使用 originalUserMessage 重新请求
  → AI 输出完整 <files> 并写盘
```

### 11.4 AI 输出格式（generate 模式）

```xml
<!-- 可选：任务计划 -->
<plan>
  <task id="1" files="index.html,styles.css">创建首页布局</task>
  <task id="2" files="login.html">创建登录页</task>
</plan>

<!-- 必需：文件内容 -->
<files>
  <file path="index.html">
    <!DOCTYPE html>
    ...
  </file>
  <file path="styles.css">
    ...
  </file>
</files>

<!-- protope:mode=generate -->
```

### 11.5 上下文组装（ContextMemory）

发送给 LLM 的消息数组构成：

1. System Prompt（含模板风格摘要、专家能力路由）
2. 项目文件摘要（当前打开/相关 HTML/CSS/JS）
3. 对话历史（最多约 30 轮，超出则摘要压缩）
4. 用户当前消息 + 附件内容
5. 当前预览页路径（优先上下文）
6. 联网搜索结果（专家模式可选）

### 11.6 支持的 LLM Provider

| Provider ID | 名称 | 默认 Base URL | 需 API Key |
|-------------|------|---------------|-----------|
| `deepseek` | DeepSeek | `https://api.deepseek.com/v1` | ✅ |
| `qwen` | Qwen（百炼按量） | `https://dashscope.aliyuncs.com/compatible-mode/v1` | ✅ |
| `xiaomi` | 小米 MiMo | `https://api.xiaomimimo.com/v1` | ✅ |
| `volces_coding` | 火山方舟 Coding Plan | `https://ark.cn-beijing.volces.com/api/coding/v3` | ✅ |
| `bailian_coding` | 百炼 Coding Plan | `https://coding.dashscope.aliyuncs.com/v1` | ✅ |
| `custom` | 自定义 OpenAI 兼容 | 用户填写 | 可选 |
| `ollama` | 本地 Ollama | `http://127.0.0.1:11434` | ❌ |

全部通过 **OpenAI 兼容 SSE 流式 API** 交互。

### 11.7 生成意图路由（GenerationIntentType）

复杂原型可匹配专家能力模板：

`courseware-quiz` | `courseware-ppt` | `admin-dashboard` | `mobile-app` | `data-visualization` | `form-workflow` | `landing-page` | `general-prototype`

### 11.8 聊天气泡类型（ChatBubbleKind）

| Kind | UI 表现 |
|------|---------|
| `message` | 普通 Markdown 消息 |
| `thinking` | 可折叠思考过程（DeepSeek reasoner 等） |
| `step` | 执行步骤（分析/计划/生成/校验/应用） |
| `tasks` | 任务清单 + 进度勾选 |
| `plan-confirm` | 计划确认卡片（确认/取消按钮） |

---

## 12. 预览子系统业务规则

### 12.1 预览服务器职责

- 绑定 `127.0.0.1` + 随机端口
- 将 URL 路径映射到项目根目录文件
- 对 HTML 响应注入：
  - CSP meta 标签
  - 预览运行时脚本（`previewRuntime.ts`，约 1300+ 行）
- 支持**内存覆盖**（`setOverride`）：编辑器未保存内容可直接预览，无需落盘

### 12.2 预览运行时能力

| 能力 | 说明 |
|------|------|
| 页面同步 | iframe 导航时 postMessage 通知父窗口当前 pagePath |
| 导航拦截 | 拦截 `<a href="*.html">` 和 `location.href` 跳转 |
| 元素检查 | 选取模式下 hover 高亮 + click 采集 selector + outerHTML |
| 弹窗检测 | 识别顶层可见 modal，记录 containerSelector |
| 模块上下文 | SPA 式页内 view 切换时记录 viewContextKey |
| 需求标记 | 在元素上渲染需求标记点 |
| localStorage 沙箱 | 预览页 localStorage 与宿主隔离 |

### 12.3 支持的预览文件类型

| 类型 | 渲染方式 |
|------|----------|
| HTML | Web 组件 / iframe + 运行时注入 |
| 图片 | 原生 Image 组件 |
| 视频 | 原生 Video 组件 |
| PDF | 系统 PDF 查看或 Web 渲染 |
| DOCX | mammoth 转 HTML |
| XLSX | xlsx 转表格 HTML |
| Markdown | marked 渲染 |

### 12.4 预览与编辑器联动

```
编辑器内容变更（脏状态）
  → previewServerSetOverride(relativePath, content)
  → bumpPreviewContent() 刷新 iframe
  → 保存文件后 clearOverrides()
  → 文件监听触发真实磁盘内容预览
```

---

## 13. 需求管理业务规则

### 13.1 需求作用域（targetScope）

| Scope | 含义 | 关键字段 |
|-------|------|----------|
| `page` | 整页需求 | pagePath, selector="body" |
| `modal` | 弹窗需求 | modalContainerSelector, openTriggerSelector |
| `view` | 页内模块/视图 | viewContextKey |
| `element` | 具体 DOM 元素 | selector, tagName |

### 13.2 需求与预览双向联动

- 选中需求项 → 预览跳转到对应 pagePath + 高亮元素/打开弹窗
- 预览切换页面/弹窗 → 新建需求时自动带入 PreviewContextSnapshot
- 需求标记模式 → 在预览 DOM 上显示标记 badge

### 13.3 AI 辅助

- **润色/格式化：** 将用户草稿 Markdown 发送 LLM 优化
- **架构图生成：** 根据项目 HTML 页面列表 + 需求生成 Mermaid 图

### 13.4 附件规则

- 存储于 `.protope/requirements-attachments/`
- 单文件 ≤ 100 MB
- 支持图片内嵌 Markdown（`requirementMarkdownImages` 处理相对路径）

---

## 14. 项目包（.protope）格式规范

### 14.1 ZIP 内部结构

```
{package}.protope | .protopep | .protopet
├── manifest.json           # 包清单（必需）
├── prototype/              # 原型文件树（必需）
│   ├── index.html
│   ├── styles.css
│   └── ...
└── meta/                   # 元数据（可选但 edit 模式应有）
    ├── project.json        # ProjectMeta 快照
    ├── chat-history.json   # 仅 edit 模式
    ├── 需求明细.json
    ├── requirements-attachments/
    └── template.json       # 仅 template 模式
```

### 14.2 manifest.json

```typescript
interface ProtopePackageManifest {
  format: 'protope-package'   // 固定值
  version: 1                  // 当前版本常量 PROTOPE_PACKAGE_VERSION
  exportMode: 'preview' | 'edit' | 'template'
  exportedAt: string          // ISO 8601
  exportedBy: 'ProtoPE'
  appVersion: string
  project: {
    id: string
    name: string
    createdAt: string
    updatedAt: string
  }
  template?: {                // 仅 template 模式
    name: string
    description?: string
    styleSummary: string      // AI 生成的风格摘要
    createdAt: string
  }
}
```

### 14.3 文件关联类型

| 扩展名 | 角色 | 系统关联 |
|--------|------|----------|
| `.protope` | 可编辑项目 | Editor |
| `.protopep` | 只读预览 | Viewer |
| `.protopet` | 模板 | Editor |
| `.excalidraw` | 图表文件 | Editor（独立） |

HarmonyOS 需在 `module.json5` 配置文件关联能力（FileTypeDescriptor）。

---

## 15. 外部集成

### 15.1 LLM API

- 协议：OpenAI Chat Completions（SSE 流式）
- 认证：Bearer Token（API Key）
- 关键事件：`ai:stream-chunk` / `ai:stream-end` / `ai:stream-error`
- 支持 Abort（用户取消生成）

### 15.2 联网搜索（专家模式可选）

| Provider | ID | 用途 |
|----------|-----|------|
| 博查 | `bocha` | Web 搜索 |
| 秘塔 | `metaso` | Web 搜索 |

搜索结果作为 `searchSources` 附在消息中，Markdown 中用 `[1]` 引用。

### 15.3 导出格式

| 格式 | 说明 |
|------|------|
| `.protope` | 完整项目包 |
| `.protopep` | 预览包 |
| `.protopet` | 模板包 |
| HTML ZIP | 纯静态站点导出（无 meta） |
| Word | 专家对话导出 |
| PDF | 需求/文档导出（需中文字体） |

---

## 16. 模块依赖与状态边界

### 16.1 逻辑分层（HarmonyOS 建议映射）

```
┌─────────────────────────────────────────┐
│  UI Layer (ArkUI Pages / Components)    │
├─────────────────────────────────────────┤
│  ViewModel / Presenter (状态 + 编排)     │
├─────────────────────────────────────────┤
│  Domain Services (业务规则)              │
│  - ProjectService                        │
│  - FileService                           │
│  - AIService                             │
│  - PreviewService                        │
│  - RequirementService                    │
│  - PackageService                        │
│  - ExpertChatService                     │
│  - PreferencesService                    │
├─────────────────────────────────────────┤
│  Shared Logic (纯函数，可共用 TS/ArkTS)   │
│  - prompts, codeParser, pathSecurity     │
│  - requirements/*, preview/*             │
├─────────────────────────────────────────┤
│  Infrastructure                          │
│  - FileSystem, HTTP, SSE, Zip, WebEngine │
└─────────────────────────────────────────┘
```

### 16.2 状态 Store 对照（桌面版 → 原生建议）

| 桌面 Store | 职责 | 持久化 | HarmonyOS 建议 |
|------------|------|--------|----------------|
| `useAppStore` | 布局、视图 Tab、预览目标 | 否 | `@Observed` 全局 AppState |
| `useProjectStore` | 当前项目、最近项目 | 否 | ProjectViewModel |
| `useChatStore` | 主对话消息、流状态 | 否（历史走文件） | ChatViewModel |
| `useFileTreeStore` | 文件树 | 否 | FileTreeViewModel |
| `useEditorStore` | 编辑器标签、脏状态 | 否 | EditorViewModel |
| `useRequirementsStore` | 需求列表 | 否（走 JSON 文件） | RequirementViewModel |
| `useAIConfigStore` | 模型配置 | ✅ Preferences | SecureStorage + Preferences |
| `useThemeStore` | 主题 | ✅ | Preferences + 系统主题跟随 |
| `useExpertChatStore` | 专家对话 | ✅ 文件 | ExpertViewModel |
| `useWritePermissionStore` | 写权限 | ✅ localStorage → Preferences | Preferences |
| `useShortcutStore` | 快捷键 | ✅ | Preferences |
| `usePreviewTabsStore` | 预览标签 | 否 | PreviewViewModel |

### 16.3 关键约束（移植时必须遵守）

1. **禁止手动刷新文件树循环：** 写盘后依赖文件监听自动更新，避免 `setTree` 反馈环
2. **预览覆盖与保存分离：** 未保存编辑走 override，保存后 clear
3. **AI 二进制禁令：** 图片/字体/Office 只能用户上传
4. **预览模式硬锁：** exportMode=preview 时 UI 层必须拦截写操作
5. **项目切换前检查：** 未保存 + 流式生成中不可直接切换

---

## 17. HarmonyOS 原生实现建议

### 17.1 推荐 MVP 范围（P0）

1. 首页 + 新建/打开/最近项目
2. 文件树 + 基础 CRUD
3. AI 主对话 + 流式 SSE + 文件写盘
4. Web 组件预览（单页模式）
5. 保存/打开 `.protope` 包
6. 设置（模型配置）

### 17.2 关键技术映射

| 桌面实现 | HarmonyOS 方案 |
|----------|---------------|
| Electron BrowserWindow | UIAbility + WindowStage |
| iframe 预览 | `Web` 组件 + `javaScriptProxy` / postMessage |
| 本地 HTTP 预览服务器 | `Web` 加载 `resource://` 或内存 HTML；或嵌入式轻量 HTTP |
| chokidar 文件监听 | `@ohos.file.fs` watch / FileObserver |
| IPC (Main↔Renderer) | ServiceExtension / Worker / EventHub |
| contextBridge API | 统一 `ProtoPEBridge` 接口类 |
| ZIP 打包 | `@ohos.zlib` 或三方 zip 库 |
| SSE 流式 | `@ohos.net.http` 分块读取 |
| CodeMirror 编辑器 | `@ohos/arkui-advanced-CodeEditor` 或 Web 嵌入 |
| 首选项持久化 | `@ohos.data.preferences` + 加密存储 API Key |
| 文件关联 | `want` + FileTypeDescriptor（.protope/.protopep/.protopet） |

### 17.3 可复用的共享逻辑（`src/shared/`）

以下目录可在 HarmonyOS 项目中以 TypeScript/ArkTS 模块形式移植：

| 目录 | 内容 |
|------|------|
| `shared/ai/` | Prompt、输出解析、路径安全、复杂请求检测 |
| `shared/requirements/` | 需求创建、上下文同步、Markdown 处理 |
| `shared/preview/` | 预览运行时脚本（注入 Web 组件）、导航解析 |
| `shared/constants.ts` | 所有业务常量 |
| `shared/types/` | 全部 TypeScript 类型定义 |
| `shared/project/` | 默认项目模板、权限判断 |

### 17.4 UI 架构建议

```
EntryAbility
├── pages/
│   ├── Index.ets              # 首页（Startup）
│   ├── Workspace.ets          # 主工作区
│   ├── ExpertChat.ets         # 专家对话（SubWindow 或 Route）
│   ├── Settings.ets           # 设置
│   └── HelpManual.ets         # 帮助
├── viewmodel/
│   ├── ProjectViewModel.ets
│   ├── ChatViewModel.ets
│   ├── PreviewViewModel.ets
│   └── ...
├── service/
│   ├── FileService.ets
│   ├── AIService.ets
│   ├── PackageService.ets
│   └── PreferencesService.ets
└── common/
    └── shared/                # 从 src/shared 移植
```

### 17.5 安全注意事项

- API Key 使用 HUKS / 加密 Preferences，禁止明文日志
- Web 预览组件启用受限 JavaScript，禁止任意 URL 导航
- AI 生成 HTML 在 Web 组件沙箱内运行，不暴露系统 API
- 文件访问限制在应用沙箱 + 用户授权目录（FilePicker）

### 17.6 与现有 OHOS Electron 方案的关系

仓库中 `electronsig/ohos_hap/` 为 Electron-on-OHOS 移植路径（Web 引擎承载现有 React UI）。**原生 ArkTS 版**应直接实现本文档业务层，而非依赖 Electron 运行时。两者可共享：

- `src/shared/` 业务逻辑与类型
- `.protope` 包格式
- LLM Prompt 与解析规则

---

## 18. 附录

### 18.1 默认快捷键

| ID | 默认绑定 | 功能 |
|----|---------|------|
| `toggle-sidebar` | Cmd/Ctrl+B | 折叠文件树 |
| `toggle-chat` | Cmd/Ctrl+Shift+C | 折叠 AI 面板 |
| `ai-send` | Enter | 发送 AI 消息 |
| `open-settings` | Cmd/Ctrl+, | 打开设置 |
| `view-create` | Cmd/Ctrl+1 | 创建视图 |
| `view-requirements` | Cmd/Ctrl+2 | 需求视图 |
| `view-preview` | Cmd/Ctrl+3 | 预览视图 |

### 18.2 设置分段（SettingsSection）

`general` | `model` | `experts` | `webSearch` | `templates` | `system` | `about`

### 18.3 默认新项目文件

新建项目自动创建：

- `index.html` — 欢迎页模板（含 ProtoPE 引导）
- `styles.css` — 基础样式
- `script.js` — 空脚本

定义于 `src/shared/project/defaultProjectFiles.ts`。

### 18.4 完整 IPC/API 面（桌面参考）

桌面版通过 `window.protope.*` 暴露 80+ 方法，完整接口见 `src/shared/types/api.ts`。HarmonyOS 原生版建议实现等价 Service 接口，按模块分组：

- **FileSystem** — read/write/list/watch/stat
- **Project** — create/open/save/export/recent
- **AI** — startChat/abort/testConnection + stream events
- **Preview** — start/stop/setOverride
- **Preferences** — get/set/remove
- **Expert** — load/save conversations
- **Template** — list/add/remove
- **WebSearch** — search/test

### 18.5 源码索引

| 业务域 | 主要源码路径 |
|--------|-------------|
| 项目生命周期 | `src/main/services/ProjectService.ts` |
| 打包导入导出 | `src/main/services/ProtopePackageService.ts` |
| AI 流式对话 | `src/main/ai/AIService.ts` |
| 文件生成 | `src/main/ai/FileGenerationEngine.ts` |
| 预览服务 | `src/main/services/PreviewServerService.ts` |
| 需求逻辑 | `src/shared/requirements/` |
| AI Prompt | `src/shared/ai/prompts.ts` |
| 输出解析 | `src/shared/ai/codeParser.ts` |
| 预览运行时 | `src/shared/preview/previewRuntime.ts` |
| 类型定义 | `src/shared/types/` |
| 常量 | `src/shared/constants.ts` |
| 操作手册内容 | `src/renderer/modules/help-manual/helpManualData.ts` |

### 18.6 版本与兼容性

- 包格式版本：`PROTOPE_PACKAGE_VERSION = 1`
- 需求数据：检查 `PersistedRequirements.version`
- 专家对话：`PersistedExpertConversations.version = 1`
- 图表文档：`ProtoPEDiagramDocument.version = 1`

升级时需做向后兼容迁移。

---

*文档生成自 ProtoPE v1.20.28 代码库分析。实施 HarmonyOS 原生版时，请以本文档业务规则为准，具体 API 与 UI 实现可随平台特性调整。*
