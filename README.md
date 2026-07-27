# ProtoPE for HarmonyOS

> AI 驱动的 Web 原型设计与需求标注工具 —— 用自然语言生成可运行的 HTML/CSS/JS 原型。

**ProtoPE**（HarmonyOS 原生版）面向华为鸿蒙设备，帮助产品经理、设计师与开发者快速把想法变成可交互的多页 Web 原型，并在预览中验证、标注需求、打包交付。

---

## 产品简介

用一句话描述需求，大模型即可生成纯前端原型（HTML / CSS / 原生 JS），在应用内实时预览与迭代；支持需求标注、专家咨询、模板复用与多种项目包导出。

| 能力 | 说明 |
|------|------|
| **快速原型** | 自然语言 → 可运行多页原型，缩短从想法到可视化的路径 |
| **实时预览** | 内置 Web 预览，支持多页跳转、刷新与系统浏览器打开 |
| **需求沉淀** | 在预览上下文中创建页面 / 模块 / 元素级需求与附件 |
| **协作交付** | 导出可编辑包、只读预览包、风格模板或 HTML ZIP |
| **专家咨询** | 独立专家对话（仅讨论 UI/UX，不写项目文件） |
| **风格复用** | 模板库 + AI 风格摘要，新建项目时保持视觉一致 |

AI **仅生成** HTML、CSS、原生 JavaScript，不生成 React / Vue / Angular 或后端代码。

---

## 功能概览

- **启动页**：新建空白项目、基于模板创建、打开项目包、最近项目、专家对话入口
- **工作区**：资源管理器 + 创建 / 需求 / 预览 Tab + AI 对话侧栏
- **AI 对话**：流式生成、需求澄清与计划确认、复杂多页编排生成、质量核查与资源补齐
- **预览**：沙箱内 WebView 加载原型；预览模式（`.protopep`）硬锁写操作
- **需求管理**：列表 / 创建 / 详情，预览元素选取与高亮联动
- **项目包**：`.protope`（可编辑）、`.protopep`（只读预览）、`.protopet`（模板）、HTML ZIP
- **设置**：多模型配置、专家配置、联网搜索、模板库、主题、快捷键、关于与法律文档

用户自行配置大模型 API Key（本地加密存储，不会随本仓库分发）。

---

## 技术栈

| 能力 | 方案 |
|------|------|
| 系统 / SDK | HarmonyOS **6.1.1 (API 24)** |
| 应用模型 | Stage 模型（UIAbility + WindowStage） |
| UI | ArkUI 声明式组件 |
| 语言 | ArkTS |
| 网络 / SSE | `@kit.NetworkKit` |
| 本地存储 | `@kit.ArkData` Preferences |
| API Key | HUKS 加密存储 |
| 打包 | zlib 压缩 / 解压 |
| 预览 | ArkUI `Web` + 受限 JS 运行时 |
| 构建 | DevEco Studio 6.1.1 + hvigor |

包名：`com.protope.app`  
许可证：Apache-2.0（见 `oh-package.json5` / `package.json`）

---

## 环境要求

- [DevEco Studio](https://developer.huawei.com/consumer/cn/deveco-studio/) **6.1.1**
- HarmonyOS SDK **API 24**（与工程 `compatibleSdkVersion` / `targetSdkVersion` / `compileSdkVersion` 一致）
- 真机或模拟器需自行配置调试签名（见下文「签名配置」）

---

## 快速开始

### 1. 克隆仓库

```bash
git clone https://github.com/<your-org>/ProtoPEforharmonyOS.git
cd ProtoPEforharmonyOS
```

### 2. 用 DevEco Studio 打开

1. 打开工程根目录
2. 等待 Ohpm / hvigor 同步完成
3. 在 **File → Project Structure → Signing Configs** 中配置本机调试签名（不要将密码与证书路径提交到 Git）
4. 选择设备，运行 `entry` 模块

### 3. 配置 AI 模型

首次使用请打开应用内 **设置 → 模型**，添加 OpenAI 兼容的 Provider（如 DeepSeek、通义、本地 Ollama 等），填写 Base URL、模型名与 API Key 后保存。

可选：在设置中配置联网搜索、专家 Profile 与模板库。

---

## 签名配置（重要）

开源仓库中的 `build-profile.json5` **不应包含** 本机 `keyPassword` / `storePassword` 与绝对路径。

本地开发时由 DevEco 自动生成调试签名，或按官方文档配置自己的签名材料。请勿将 `.p12` / `.p7b` / `.cer` 及签名密码提交到版本库。

---

## 工程结构

```
ProtoPEforharmonyOS/
├── AppScope/                 # 应用级配置与图标
├── entry/                    # 主模块 HAP
│   └── src/main/
│       ├── ets/
│       │   ├── pages/        # Index / Workspace / ExpertChat / Settings …
│       │   ├── viewmodel/    # 状态与编排
│       │   ├── service/      # 业务服务
│       │   ├── components/   # UI 组件
│       │   └── common/       # 共享逻辑（含 AI / 预览 / 文件规则等）
│       ├── resources/        # 字符串、媒体、rawfile（隐私政策等）
│       └── module.json5
├── build-profile.json5       # SDK 与产品配置（签名请本地填写）
├── PROTOPE_PRODUCT_SPEC.md   # 产品功能与业务规格
├── 更新日志.md               # 版本变更记录
└── README.md
```

仓库中若包含 `protope-electron/`，为桌面版参考实现，**不是** HarmonyOS 构建所必需。

---

## 项目包格式

| 扩展名 | 用途 |
|--------|------|
| `.protope` | 可编辑项目包（保存 / 打开） |
| `.protopep` | 只读预览包（评审与交付） |
| `.protopet` | 风格模板包 |
| HTML ZIP | 纯静态站点导出 |

包内为 ZIP，典型结构含 `manifest.json`、`prototype/`、`meta/` 等，细节见 [PROTOPE_PRODUCT_SPEC.md](./PROTOPE_PRODUCT_SPEC.md)。

---

## 权限说明

应用仅声明 **网络权限**（`ohos.permission.INTERNET`），用于访问大模型 API 与可选的联网搜索服务。

打开 / 保存 / 导出项目文件均通过系统文档选择器完成，不申请公共媒体目录读写权限。更多说明见应用内隐私政策与用户协议。

---

## 文档

| 文档 | 说明 |
|------|------|
| [PROTOPE_PRODUCT_SPEC.md](./PROTOPE_PRODUCT_SPEC.md) | 产品定位、业务流程、数据格式与约束 |
| [更新日志.md](./更新日志.md) | 功能与修复变更记录 |
| [AGC_上架权限说明.md](./AGC_上架权限说明.md) | 上架相关权限与隐私声明要点（可选） |

HarmonyOS API 参考：[开发说明](https://developer.huawei.com/consumer/cn/doc/harmonyos-references/development-intro-api)

---

## 贡献

欢迎通过 Issue 与 Pull Request 参与改进。提交前请：

1. 确认未包含签名密码、本机绝对路径、API Key 等敏感信息
2. 尽量保持 ArkTS 静态类型与现有目录约定（`pages` / `viewmodel` / `service` / `common`）
3. 若改动用户可见行为，可同步更新 `更新日志.md`

---

## 许可证

本项目采用 [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0) 许可。

---

## 致谢

产品业务语义对齐 ProtoPE 桌面版规格；HarmonyOS 版基于 ArkUI 与系统 Kit 重新实现。感谢华为鸿蒙开放能力与社区文档。
