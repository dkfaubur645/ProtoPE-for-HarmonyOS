export interface HelpManualSection {
  id: string
  title: string
  content: string
  children?: HelpManualSection[]
}

/** ProtoPE 操作手册目录与正文。后续增删章节只需编辑此文件。 */
export const HELP_MANUAL_SECTIONS: HelpManualSection[] = [
  {
    id: 'welcome',
    title: '认识 ProtoPE',
    content:
      'ProtoPE 是面向原型设计、需求标注与项目交付的一体化 AI 工具。你可以通过自然语言生成 HTML 原型，在预览区验证交互，在需求视图沉淀说明，并将项目导出为可编辑、只读预览或模板包。',
    children: [
      {
        id: 'welcome-intro',
        title: '产品能做什么',
        content:
          'ProtoPE 适合从需求想法快速得到可运行的 Web 原型。核心能力包括：AI 生成与修改 HTML/CSS/JS；代码编辑器与实时预览；项目文件、附件与需求管理；专家咨询；图表绘制；模板复用；项目打包分享。\n\n编辑模式项目会保存原型源码、需求、附件、AI 对话历史等数据，便于继续迭代。预览模式项目用于交付验收，只允许查看原型与需求。模板包用于复用已有项目的结构与设计风格。'
      },
      {
        id: 'welcome-package-types',
        title: '项目包类型',
        content:
          'ProtoPE 当前支持三类包文件：\n\n.protope：可编辑项目。包含原型、需求、附件、编辑模式下的 AI 对话历史等数据，打开后可继续编辑与生成。\n\n.protopep：预览项目。适合分享给客户、测试人员或评审方，只读查看原型与需求，不包含 AI 对话历史，无法编辑或再次导出。\n\n.protopet：模板。通过“导出为模板”生成，可添加到模板库，再从首页“基于模板创建”生成同风格新项目。\n\n.excalidraw 用于图表文件，不属于项目包，可通过 ProtoPE 图表编辑窗口打开。'
      },
      {
        id: 'welcome-home',
        title: '首页入口',
        content:
          '未打开项目时会显示首页。左侧导航包含打开原型、创建原型、最近的文件、与专家沟通、创建图表、帮助手册和偏好设置。\n\n“创建原型”区域可新建空白项目，也可从模板库选择模板创建。\n\n“最近的文件”会展示最近保存或打开过的项目包，支持卡片视图和列表视图，并会自动过滤已经不存在的文件。\n\n首页底部显示当前应用版本，便于确认安装包版本。'
      },
      {
        id: 'welcome-ui',
        title: '工作区概览',
        content:
          '打开项目后，界面由标题栏、资源管理器、中央工作区和右侧面板组成。\n\n标题栏：显示项目名、创建 / 需求 / 预览视图切换、专家沟通、导出和设置入口。\n\n左侧资源管理器：浏览、创建、上传、重命名、删除、拖拽移动项目文件。\n\n中央工作区：根据当前视图显示编辑器、预览、需求标注或全屏预览。\n\n右侧面板：创建视图显示 AI 对话；需求视图显示需求列表、表单和详情；预览模式项目只显示只读需求相关内容。'
      },
      {
        id: 'welcome-manual',
        title: '如何使用本手册',
        content:
          '通过首页“帮助手册”、菜单“帮助 → 帮助手册”或相关入口打开本窗口。\n\n左侧目录用于切换章节；标题栏搜索框可全局检索章节标题和正文；搜索命中后左侧会显示结果列表，右侧默认展示第一个匹配章节。\n\n帮助手册窗口是独立窗口，再次打开会聚焦已有窗口。你可以拖动标题栏空白区域移动窗口。'
      }
    ]
  },
  {
    id: 'quickstart',
    title: '快速开始',
    content: '本节介绍从创建项目到生成、预览、标注和导出的推荐流程。',
    children: [
      {
        id: 'quickstart-new',
        title: '新建空白项目',
        content:
          '在首页选择“创建原型”，点击新建空白项目即可进入工作区。也可以使用菜单“文件 → 新建项目”，快捷键为 Cmd/Ctrl+N。\n\n新项目会自动创建基础文件，例如 index.html、styles.css 和 script.js。首次保存时，系统会提示选择 .protope 文件保存位置。\n\n如果当前有未保存内容或 AI 正在生成，切换项目或新建项目时会先提示保存、放弃或取消，避免误丢工作。'
      },
      {
        id: 'quickstart-template',
        title: '基于模板创建',
        content:
          '如果已经在设置“模板管理”中添加 .protopet 模板，首页“基于模板创建”会显示模板卡片。\n\n点击模板卡片即可复制模板内容并创建新项目，模板源文件不会被修改。模板中包含的设计风格摘要会作为后续 AI 生成的风格约束，让新增页面尽量保持同一视觉与交互风格。\n\n模板卡片支持右键菜单，可打开或从模板库删除。删除只会移除本机模板库中的副本，不会删除原始来源文件。'
      },
      {
        id: 'quickstart-open',
        title: '打开已有项目',
        content:
          '在首页点击“打开原型”，或使用菜单“文件 → 打开项目…”，快捷键为 Cmd/Ctrl+O。\n\n可以打开 .protope 可编辑项目和 .protopep 预览项目。.protopet 模板文件请通过“设置 → 模板管理”添加，或从模板卡片创建新项目，不建议直接作为普通项目打开。\n\n打开项目后，ProtoPE 会解包到本地工作区，启动本地预览服务，并恢复文件树、需求、预览状态和编辑模式项目的 AI 对话历史。'
      },
      {
        id: 'quickstart-workflow',
        title: '推荐工作流',
        content:
          '1. 新建空白项目，或基于模板创建项目。\n\n2. 在设置中确认模型可用，然后在“创建”视图右侧 AI 对话中描述页面、交互、数据和视觉风格。\n\n3. 等待 AI 生成并写入文件，在中央预览区查看效果；需要精确修改时，可把文件、文件夹或预览元素添加到对话。\n\n4. 切换到“需求”视图，为页面、模块、弹窗或元素补充需求说明和附件。\n\n5. 使用保存或全部保存持久化项目；需要交付时选择导出为预览项目、编辑项目或模板。'
      }
    ]
  },
  {
    id: 'project',
    title: '项目管理',
    content: '项目管理包括保存、打开、最近项目、只读模式和多窗口协作边界。',
    children: [
      {
        id: 'project-save',
        title: '保存与全部保存',
        content:
          '保存：菜单“文件 → 保存”或 Cmd/Ctrl+S，会保存当前编辑器中未保存的文件，并将项目写入 .protope 包。如果项目还没有保存路径，会弹出保存对话框。\n\n全部保存：菜单“文件 → 全部保存”或 Cmd/Ctrl+Shift+S，会保存所有已打开且有修改的编辑器标签、需求草稿和项目包。\n\n保存或导出前，系统会先同步当前工作区内容，确保文件、需求和元数据尽量完整写入。预览项目为只读，无法保存修改。'
      },
      {
        id: 'project-recent',
        title: '最近项目',
        content:
          '首页“最近的文件”和菜单“文件 → 最近打开的项目”会展示最多 10 个最近项目。\n\n列表会显示项目名称、文件路径、更新时间和项目模式。若文件已被移动或删除，打开时会提示并从最近列表中移除。\n\n从最近项目打开时仍会执行未保存检查和 AI 生成状态检查，避免覆盖当前工作。'
      },
      {
        id: 'project-readonly',
        title: '预览模式限制',
        content:
          '.protopep 预览项目用于分享与验收。打开后会进入只读预览模式：不能编辑原型源码，不能使用 AI 生成写入，不能添加或修改需求，也不能再次导出。\n\n预览模式仍可浏览原型、切换预览 Tab、查看需求列表和需求详情、打开可预览附件。\n\n如果需要继续编辑，请向项目提供方索取 .protope 可编辑项目。'
      },
      {
        id: 'project-switch-guard',
        title: '切换项目保护',
        content:
          '当你新建、打开、从最近项目切换或关闭窗口时，ProtoPE 会检查当前项目是否有未保存更改。\n\n如果 AI 正在生成，会先阻止切换并提示等待生成结束或停止生成。\n\n如果存在未保存内容，系统会提示保存、放弃或取消操作。建议在大型生成完成后先检查预览和文件，再执行保存或导出。'
      },
      {
        id: 'project-multiwindow',
        title: '新建窗口',
        content:
          '菜单“文件 → 新建窗口”或 Cmd/Ctrl+Shift+N 可打开新的主窗口。专家沟通、帮助手册和图表也是独立窗口。\n\n专家、帮助手册和图表窗口均为单例：重复打开会恢复、显示并聚焦已有窗口。\n\n多个主窗口可以分别浏览首页或打开项目，但主进程中的当前项目服务以最后一次打开的项目为准。涉及保存和切换时，请留意当前活动窗口。'
      }
    ]
  },
  {
    id: 'templates',
    title: '模板库',
    content: '模板库用于复用已有原型的文件结构、视觉风格和交互规范。',
    children: [
      {
        id: 'templates-add',
        title: '添加模板',
        content:
          '入口：设置 → 模板管理 → 添加模板。选择 .protopet 模板包后，ProtoPE 会复制到本机模板库目录，并记录模板名称、描述、来源路径、创建时间、更新时间和设计风格摘要。\n\n模板包通常来自“导出为模板”。添加后即使重启应用也会保留。\n\n如果添加失败，请确认文件扩展名是 .protopet，且模板包内包含有效的 manifest.json 和 meta/template.json。'
      },
      {
        id: 'templates-create',
        title: '从模板创建原型',
        content:
          '首页“创建原型”中的“基于模板创建”区域会展示已添加模板。\n\n点击模板后会以模板内容创建一个新的可编辑项目，原模板不会被修改。新项目可继续通过 AI 生成页面、编辑文件、管理需求和导出分享。\n\n模板的设计风格摘要会注入 AI 上下文，帮助 AI 在新增页面或修改界面时延续色彩、排版、组件和交互规则。'
      },
      {
        id: 'templates-export',
        title: '导出为模板',
        content:
          '入口：项目标题栏“导出”按钮或菜单“文件 → 导出…”，选择“导出为模板”。\n\n导出模板需要填写模板名称，可选填写模板描述。导出时会调用当前 AI 模型分析项目 HTML/CSS/JS，生成 300 到 800 字左右的设计风格摘要；如果摘要生成失败，模板导出不会继续。\n\n模板导出会清空 AI 对话记录，只保留适合复用的原型文件和模板元数据。导出的文件扩展名为 .protopet。'
      },
      {
        id: 'templates-delete',
        title: '删除模板',
        content:
          '可在设置“模板管理”中删除模板，也可在首页模板卡片右键菜单中删除。\n\n删除会移除本机模板库中的模板副本和索引记录，不会删除你最初导入时选择的原始文件。\n\n如果首页没有显示模板，请先打开设置检查模板管理列表，或重新添加 .protopet 文件。'
      }
    ]
  },
  {
    id: 'workspace',
    title: '工作区与视图',
    content: 'ProtoPE 通过创建、需求和预览三种视图组织原型生产流程。',
    children: [
      {
        id: 'workspace-tabs',
        title: '创建 / 需求 / 预览',
        content:
          '创建视图：用于 AI 对话、代码编辑和预览原型。右侧显示 AI 对话面板。\n\n需求视图：用于查看预览并管理需求。右侧显示需求列表、表单或详情。\n\n预览视图：用于演示和验收，会收起侧边栏与右侧面板，尽量提供更大的预览区域。\n\n快捷键默认是 Cmd/Ctrl+1 切到创建，Cmd/Ctrl+2 切到需求，Cmd/Ctrl+3 切到预览。'
      },
      {
        id: 'workspace-panels',
        title: '面板布局',
        content:
          '左侧资源管理器和右侧面板都支持显示、隐藏和调整宽度。\n\nCmd/Ctrl+B 切换侧边栏，Cmd/Ctrl+Shift+C 切换 AI 对话面板，Cmd/Ctrl+E 切换编辑器。\n\n切到预览视图时，侧边栏和右侧面板会自动收起；切回创建或需求视图时，会尽量恢复之前的布局。'
      },
      {
        id: 'workspace-editor',
        title: '代码编辑器',
        content:
          '编辑器基于 CodeMirror 6，支持 HTML、CSS、JS 等文本文件。\n\n单击资源管理器中的文本文件会在编辑器中打开，多文件以 Tab 管理。修改后 Tab 会显示未保存状态。\n\n保存文件后预览会自动更新；如果文件被外部修改且当前编辑器没有未保存内容，ProtoPE 会从磁盘同步最新内容。'
      },
      {
        id: 'workspace-settings-dialogs',
        title: '全局弹窗',
        content:
          '设置弹窗和导出弹窗会覆盖在当前工作区上方。\n\n设置用于配置主题、模板、模型、专家、联网搜索、系统和关于信息。\n\n导出弹窗用于选择预览项目、编辑项目或模板三种导出模式。导出前建议先保存项目，并确认预览效果符合预期。'
      }
    ]
  },
  {
    id: 'filetree',
    title: '资源管理器',
    content: '资源管理器用于浏览、导入和整理项目文件。',
    children: [
      {
        id: 'filetree-browse',
        title: '浏览与打开文件',
        content:
          '文件夹可展开或折叠。单击 HTML/CSS/JS/Markdown 等文本文件会打开编辑器。\n\n双击 HTML 文件会在预览 Tab 中渲染页面；双击图片、PDF、视频、Office 文档、Markdown 或 .excalidraw 图表文件，会用对应预览方式打开。\n\n资源管理器使用虚拟滚动，项目文件较多时也能保持顺畅浏览。'
      },
      {
        id: 'filetree-display-mode',
        title: '显示模式',
        content:
          '资源管理器支持“仅显示 HTML 页面”和“显示全部文件”两种显示模式。\n\n可在设置“通用设置”中调整默认显示方式，也可通过资源管理器菜单切换隐藏或显示 CSS/JS 文件。\n\n隐藏只影响文件树展示，不影响 AI 读取、文件保存或预览加载。'
      },
      {
        id: 'filetree-menu',
        title: '菜单与右键操作',
        content:
          '资源管理器标题栏的更多菜单可新建 HTML 文件、创建图表、新建文件夹、上传文件和切换显示模式。\n\n右键文件或文件夹可执行打开、添加到 AI 对话、在默认浏览器打开 HTML、打开图表编辑、重命名、删除等操作。\n\n预览模式项目会禁用新建、上传、重命名、删除、拖拽移动等编辑类操作。'
      },
      {
        id: 'filetree-upload-drag',
        title: '上传与拖拽',
        content:
          '支持上传和拖入项目的文件类型包括 html、css、js、md、pdf、doc/docx、xls/xlsx、jpg、jpeg、png、webp、mp4 和 .excalidraw。\n\n可以在文件树内部拖拽文件或文件夹调整位置，也可以拖拽到根目录。外部文件或文件夹拖入项目时会按允许格式过滤。\n\n新建文件和文件夹时，系统会自动生成不冲突名称。'
      },
      {
        id: 'filetree-ai-context',
        title: '添加到 AI 对话',
        content:
          '可将项目文件或文件夹添加到右侧 AI 对话，作为下一条消息的上下文。\n\n添加文件夹时，AI 会获得文件夹内可读取文本资源的上下文摘要。\n\n也可以直接把文件从资源管理器或系统文件管理器拖到 AI 输入区，作为附件随消息发送。'
      }
    ]
  },
  {
    id: 'preview',
    title: '预览与资源查看',
    content: '预览区用于运行 HTML 原型，也可查看项目内多种资源文件。',
    children: [
      {
        id: 'preview-html',
        title: 'HTML 预览',
        content:
          'ProtoPE 会在 127.0.0.1 的随机端口启动本地预览服务，用 iframe 渲染 HTML 页面。\n\nHTML 可以通过相对路径引用 CSS、JS 和图片。保存 HTML/CSS/JS 后，预览通常会自动刷新；也可使用菜单“视图 → 刷新预览”或 Cmd/Ctrl+R 手动刷新。\n\n预览服务会注入运行时脚本，用于元素选择、需求标记、上下文识别和右键菜单等功能。'
      },
      {
        id: 'preview-tabs',
        title: '预览 Tab',
        content:
          '预览区支持同时打开多个文件，每个文件对应一个 Tab。\n\nHTML 页面、Markdown 文档、图片、PDF、视频、Office 文档和图表可在不同 Tab 之间切换。关闭 Tab 不会删除文件。\n\n如果预览区为空，可在资源管理器中双击 HTML、图片、PDF、视频、Markdown 或图表文件打开。'
      },
      {
        id: 'preview-context',
        title: '页面、模块与弹窗上下文',
        content:
          '多页原型中，点击页面内链接会在预览区内跳转，并同步当前预览文件路径。\n\n单页多模块原型可通过模块上下文识别当前侧边栏、Tab 或局部视图。打开模态框后，需求也可绑定到弹窗范围。\n\n这些上下文会影响“添加需求”和“将元素添加到对话”的目标范围。'
      },
      {
        id: 'preview-context-menu',
        title: '预览区右键菜单',
        content:
          '在创建视图的 HTML 预览中右键元素，可刷新当前页面/模块/弹窗上下文，也可将元素添加到 AI 对话。\n\n“将元素添加到对话”会记录标签、选择器、文本和上下文信息，便于 AI 精确修改指定区域。\n\n在需求或预览相关场景中，点击预览里的需求标记可查看需求详情气泡。'
      },
      {
        id: 'preview-assets',
        title: '非 HTML 资源预览',
        content:
          'Markdown 文件会以文档视图展示。图片、PDF、视频可直接在预览 Tab 中查看。doc/docx/xls/xlsx 等 Office 文件会尽量使用内置或系统能力预览，部分格式可能需要下载后用本机应用打开。\n\n.excalidraw 图表文件支持只读预览，也可从资源管理器右键进入图表编辑窗口。'
      }
    ]
  },
  {
    id: 'ai-create',
    title: 'AI 创建',
    content: 'AI 创建用于通过对话生成、修改和解释原型。',
    children: [
      {
        id: 'ai-model-select',
        title: '选择模型',
        content:
          '使用 AI 前，请先在设置“模型配置”中添加并启用模型。主 AI 对话输入区提供模型选择器。\n\n支持 OpenAI 兼容的 DeepSeek、Qwen、本地 Ollama 等配置。Ollama 通常使用 http://localhost:11434/v1 作为 Base URL，可刷新本地模型列表。\n\n如果没有可用模型，AI 生成、需求润色、模板风格摘要和专家对话都无法正常工作。'
      },
      {
        id: 'ai-send',
        title: '发送需求',
        content:
          '在创建视图右侧输入框中描述要生成或修改的页面、组件、交互和视觉风格。默认按 Enter 发送，可在快捷键设置中调整。\n\nAI 会流式返回内容，并以步骤气泡展示分析需求、生成代码、写入文件等进度。生成过程中可以点击停止。\n\n复杂需求可能先生成执行计划，用户确认后才会真正写入项目文件。'
      },
      {
        id: 'ai-attachments',
        title: '附件与上下文',
        content:
          'AI 请求会结合当前项目 Web 文件、当前预览文件、聊天历史摘要、附件和模板风格摘要。\n\n可把项目文件、文件夹、外部文件或预览元素添加到对话中。附件标签会显示在输入区，可在发送前移除。\n\n建议在提示中明确说明目标文件、期望交互和验收标准，这样 AI 更容易修改已有页面，而不是重复创建新页面。'
      },
      {
        id: 'ai-output',
        title: '生成结果',
        content:
          'AI 可写入 HTML、CSS、JS 以及 SVG、JSON、CSV、Markdown、TXT、XML 等文本资源。图片、字体、音视频和 Office 等二进制资源只能由用户上传，AI 只能引用不能生成。\n\n写入文件前会做路径和扩展名校验。生成完成后会刷新文件树、编辑器和预览。\n\n如果 AI 回复格式不完整，系统会尝试补全或重试，以获得可应用的完整代码。'
      },
      {
        id: 'ai-history',
        title: '对话历史',
        content:
          '编辑模式项目的 AI 对话历史会随项目保存在 .protope 元数据中。\n\nAI 面板提供清空聊天记录操作。清空只影响对话历史，不会删除已经生成的项目文件或需求数据。\n\n预览模式项目不包含 AI 对话历史，也不允许继续使用 AI 写入文件。'
      },
      {
        id: 'ai-visual-output',
        title: '消息中的图表',
        content:
          'AI 回复中可以渲染 Markdown、代码高亮、Mermaid 流程图、ECharts 图表、桑基图等内容。\n\n这些图表显示在聊天气泡中，适合解释架构、流程、统计和页面关系。\n\n如果你需要可编辑的独立图表文件，请使用首页或菜单中的“创建图表”功能。'
      }
    ]
  },
  {
    id: 'requirements',
    title: '需求管理',
    content: '需求管理用于把原型页面、模块、弹窗或元素上的业务说明沉淀到项目中。',
    children: [
      {
        id: 'requirements-add',
        title: '添加需求',
        content:
          '切换到需求视图，右侧面板会显示当前预览上下文和需求列表。点击“添加需求”即可新建需求。\n\n新需求会自动绑定到当前 HTML 页面；如果当前处于模块或弹窗上下文，会绑定到对应模块或弹窗。\n\n创建模式下也可以选择预览元素并把元素上下文加入 AI 对话；需求模式下可围绕当前预览上下文管理需求。'
      },
      {
        id: 'requirements-scope',
        title: '绑定范围',
        content:
          '页面级需求适合整页规则、流程和整体说明。\n\n模块级需求适合单页应用中的局部视图，例如侧边栏菜单、Tab 页面或卡片模块。\n\n弹窗级需求适合模态框、抽屉、浮层等临时界面。\n\n元素级需求适合按钮、表单项、表格列、状态标签等具体控件。点击元素级需求时，预览区会尽量高亮或聚焦对应元素。'
      },
      {
        id: 'requirements-edit',
        title: '编辑内容与附件',
        content:
          '需求表单包含名称、描述、富文本内容、表格和附件。描述支持 Markdown 富文本展示，可插入列表、图片和结构化表格。\n\n单个需求附件最大 100MB。附件可在详情中预览、下载或复制相关内容。\n\n全局保存会一并保存正在编辑的需求草稿。预览模式项目中需求只读，不能新建或编辑。'
      },
      {
        id: 'requirements-polish',
        title: 'AI 需求润色',
        content:
          '需求编辑区提供 AI 润色能力，可优化文字表达、结构和可读性。\n\n润色需要可用模型配置。润色完成后可以保留结果，也可以撤回到润色前内容。\n\n建议先写清楚业务目标、交互规则、异常状态和验收条件，再使用 AI 润色提升表述质量。'
      },
      {
        id: 'requirements-doc',
        title: '需求文档',
        content:
          '需求数据会保存在项目 .protope 元数据目录中。\n\n需求变更或 AI 生成结束后，ProtoPE 会刷新项目根目录的人类可读需求文档“需求文档.md”，便于在文件树中查看或随项目交付。\n\n不要手动删除 .protope 目录，否则聊天历史、需求明细和附件等项目元数据可能丢失。'
      },
      {
        id: 'requirements-faq',
        title: '需求保存提示',
        content:
          '如果保存需求时提示页面或上下文已变化，通常表示打开表单后预览跳转到了其他页面、模块或弹窗。\n\n新建需求一般会自动跟随当前上下文；编辑已有需求时，请回到正确页面或取消后重新打开目标需求。\n\n如果附件无法保存，请检查单文件是否超过 100MB，或文件是否仍可被系统访问。'
      }
    ]
  },
  {
    id: 'expert',
    title: '专家沟通与联网搜索',
    content: '专家沟通是独立的 AI 咨询窗口，不会生成或修改项目文件。',
    children: [
      {
        id: 'expert-open',
        title: '打开专家沟通',
        content:
          '可从首页“与专家沟通”、菜单“文件 → 与专家沟通”或项目标题栏入口打开专家窗口。\n\n专家窗口是单例窗口，重复打开会聚焦已有窗口。专家对话不依赖当前项目，也不会写入项目文件。\n\n会话记录保存在本机用户数据目录，与 .protope 项目文件独立。'
      },
      {
        id: 'expert-use',
        title: '使用专家窗口',
        content:
          '专家窗口左侧是会话列表，右侧是聊天区域。无会话时会显示居中输入框。\n\n输入 @ 可以选择专家角色，也可以选择模型。支持流式回复、思考气泡、步骤气泡、停止回复和引用选中文本继续追问。\n\n专家对话适合做产品评审、UI/UX 建议、技术方案讨论、文案优化和竞品分析。'
      },
      {
        id: 'expert-config',
        title: '专家配置',
        content:
          '入口：设置 → 专家配置。可添加、编辑、删除专家角色。每个专家包含名称和能力描述，这些描述会作为系统提示词影响回答风格。\n\n专家配置与模型配置共用应用级设置，不随项目包保存。\n\n如果专家回答不符合预期，可调整专家能力描述，或在提问中指定更明确的角色、场景和输出格式。'
      },
      {
        id: 'expert-web-search',
        title: '联网搜索',
        content:
          '入口：设置 → 联网搜索。配置搜索 Provider 和 API Key 后，专家对话可以启用联网搜索。\n\n启用后，专家会先执行搜索步骤，把搜索结果作为上下文提供给模型，再生成回答。搜索来源会在步骤详情或消息来源中展示。\n\n联网搜索适合查询实时资料、政策、竞品动态、公开数据和技术文档。主原型生成仍以项目上下文和模型配置为主。'
      }
    ]
  },
  {
    id: 'diagrams',
    title: '图表功能',
    content: '图表功能用于创建、编辑和导出 Excalidraw 图表，也支持从 Mermaid 转换为图表。',
    children: [
      {
        id: 'diagrams-create',
        title: '创建图表',
        content:
          '可从首页“创建图表”、菜单“文件 → 创建图表”或资源管理器相关菜单打开图表窗口。\n\n图表窗口使用独立 hash 路由和单例窗口，重复打开会聚焦已有图表窗口。\n\n图表文件通常保存为 .excalidraw，可作为项目资源在文件树中管理和预览。'
      },
      {
        id: 'diagrams-editor',
        title: '编辑图表',
        content:
          '图表编辑器基于 Excalidraw。标题栏会显示文件名和保存状态。\n\n支持打开素材库、搜索图形内容、使用 Mermaid 转图表入口，以及导出图表。\n\n从资源管理器双击或右键打开 .excalidraw 文件时，可进入图表编辑；在预览区也可查看图表只读效果。'
      },
      {
        id: 'diagrams-export',
        title: '导出图表',
        content:
          '图表窗口标题栏提供导出菜单，可导出 PNG 或 SVG。\n\nPNG 适合插入演示稿、文档和需求说明；SVG 适合保留矢量质量并继续在设计工具中处理。\n\n.excalidraw 图表文件已注册文件关联，可双击调起 ProtoPE 图表编辑窗口。'
      },
      {
        id: 'diagrams-mermaid',
        title: 'Mermaid 转图表',
        content:
          '图表窗口提供 Mermaid 转图表入口，适合把流程图、时序图、状态图、ER 图、类图等文本图表转为可视化图表。\n\nAI 聊天气泡中的 Mermaid 主要用于消息内预览；如果需要后续编辑和导出，建议转为独立图表文件。'
      }
    ]
  },
  {
    id: 'export',
    title: '导出与分享',
    content: '导出用于把当前项目打包为预览项目、编辑项目或模板。',
    children: [
      {
        id: 'export-open',
        title: '打开导出窗口',
        content:
          '入口：标题栏“导出”按钮、菜单“文件 → 导出…”，快捷键 Cmd/Ctrl+Shift+E。\n\n导出前会先持久化当前工作区内容。建议在导出前保存项目，并确认预览和需求都已经检查完毕。\n\n预览模式项目自身为只读，不能再次导出。'
      },
      {
        id: 'export-preview',
        title: '导出预览项目 .protopep',
        content:
          '预览项目适合分享与验收。接收方打开后直接进入预览模式，可查看原型和需求，但不能编辑原型、使用 AI 写入、添加需求或再次导出。\n\n预览项目不包含 AI 对话历史，有利于减少交付包中的过程信息。\n\n适合发给客户、业务评审、测试人员或只需要查看成果的同事。'
      },
      {
        id: 'export-edit',
        title: '导出编辑项目 .protope',
        content:
          '编辑项目是完整项目快照。打开后可以继续编辑原型、管理需求、使用 AI 对话和再次导出。\n\n编辑项目会保留编辑模式下的项目元数据和 AI 对话历史，适合备份、移交给团队成员或跨设备继续工作。\n\n如果对方需要继续修改，请选择编辑项目而不是预览项目。'
      },
      {
        id: 'export-template',
        title: '导出模板 .protopet',
        content:
          '模板适合把当前项目沉淀为可复用起点。导出时需要填写模板名称，可选填写描述，并由 AI 生成设计风格摘要。\n\n模板不会保留 AI 对话历史，重点保留原型文件和模板元数据。\n\n导出后可在设置“模板管理”中添加 .protopet 文件，之后首页会展示该模板卡片。'
      },
      {
        id: 'export-package-content',
        title: '包内容说明',
        content:
          'ProtoPE 包内部包含 manifest.json、prototype/ 原型文件目录和 meta/ 元数据目录。\n\n打包时会排除 .protope.json、.protope、node_modules、隐藏文件和其他忽略项，仅纳入允许的原型文件、需求、需求附件、模板元数据和必要历史数据。\n\n请不要手动解压修改包结构后再导入，否则可能导致项目打开失败或元数据缺失。'
      }
    ]
  },
  {
    id: 'settings',
    title: '设置、菜单与快捷键',
    content: '设置用于管理外观、模板、模型、专家、联网搜索、系统缓存和应用信息。',
    children: [
      {
        id: 'settings-general',
        title: '通用设置',
        content:
          '入口：标题栏设置按钮、菜单“偏好设置”或 Cmd/Ctrl+,。\n\n通用设置包含主题模式：浅色、深色、跟随系统；资源管理器显示模式：仅显示 HTML 页面或显示全部文件；以及快捷键设置区域。\n\n主题会立即应用到主窗口、专家窗口、帮助手册和图表窗口。'
      },
      {
        id: 'settings-model',
        title: '模型配置',
        content:
          '模型配置支持添加、编辑、删除、启用和禁用模型。配置项包括显示名称、Provider 模板、模型 ID、Base URL 和 API Key。\n\n可点击测试连接确认模型是否可用。Ollama 本地模型可刷新模型列表。\n\n主 AI 创建、需求润色、模板风格摘要和专家对话都依赖可用模型。'
      },
      {
        id: 'settings-template-search-expert',
        title: '模板、专家与联网搜索设置',
        content:
          '模板管理：添加或删除 .protopet 模板，查看模板名称、描述和风格摘要。\n\n专家配置：管理专家角色和能力描述，影响专家对话窗口中的回答方式。\n\n联网搜索：配置搜索 Provider 和 API Key，为专家对话提供实时资料检索能力。'
      },
      {
        id: 'settings-system-about',
        title: '系统设置与关于',
        content:
          '系统设置提供清理缓存等维护能力。清理缓存可能清除网络缓存、临时存储和当前对话状态，但不会删除项目包文件。\n\n关于 ProtoPE 页面显示应用名称、版本和基础信息。\n\n如果遇到异常，可先保存项目，再尝试清理缓存、重启应用或重新打开项目包。'
      },
      {
        id: 'settings-menu',
        title: '菜单说明',
        content:
          '文件菜单：新建项目、新建窗口、打开项目、最近打开的项目、创建图表、与专家沟通、保存、全部保存、导出和退出。\n\n编辑菜单：撤销、重做、剪切、复制、粘贴、删除、全选等系统编辑操作。\n\n视图菜单：切换侧边栏、AI 对话、编辑器、刷新预览、缩放和开发者工具。\n\n窗口菜单：最小化、缩放和 macOS 前置全部窗口。帮助菜单：帮助手册和了解 ProtoPE。'
      },
      {
        id: 'settings-shortcuts',
        title: '快捷键速查',
        content:
          '文件：新建项目 Cmd/Ctrl+N；新建窗口 Cmd/Ctrl+Shift+N；打开项目 Cmd/Ctrl+O；保存 Cmd/Ctrl+S；全部保存 Cmd/Ctrl+Shift+S；导出 Cmd/Ctrl+Shift+E。\n\n视图：切换侧边栏 Cmd/Ctrl+B；切换 AI 对话 Cmd/Ctrl+Shift+C；切换编辑器 Cmd/Ctrl+E；刷新预览 Cmd/Ctrl+R。\n\n视图切换：创建 Cmd/Ctrl+1；需求 Cmd/Ctrl+2；预览 Cmd/Ctrl+3。\n\n其他：打开设置 Cmd/Ctrl+,；AI 发送默认 Enter。快捷键可在设置“通用设置”中录制、清除、恢复默认，并会检测冲突。'
      }
    ]
  },
  {
    id: 'faq',
    title: '常见问题',
    content: '遇到问题时，可先根据本节检查项目状态、模型配置和文件类型。',
    children: [
      {
        id: 'faq-model',
        title: '模型无法使用',
        content:
          '现象：AI 对话无响应、需求润色失败、模板导出卡住或提示连接失败。\n\n检查：是否已在设置“模型配置”中启用模型；API Key 是否正确；模型 ID 是否存在；Base URL 是否包含正确路径；Ollama 服务是否已启动；网络是否可访问对应服务。\n\n建议先点击“测试连接”，根据错误信息修正配置。'
      },
      {
        id: 'faq-preview',
        title: '预览空白或未刷新',
        content:
          '检查项目中是否有 HTML 文件，并在资源管理器中双击打开。\n\n确认 HTML 语法、CSS/JS 路径和资源路径是否正确。可以尝试 Cmd/Ctrl+R 刷新预览，或保存文件后等待预览服务重建。\n\n如果刚完成 AI 生成，请等待文件写入和文件树刷新结束后再预览。'
      },
      {
        id: 'faq-readonly',
        title: '无法编辑项目',
        content:
          '如果无法保存、无法 AI 生成、无法添加需求或导出，通常是因为当前打开的是 .protopep 预览项目。\n\n预览项目是设计为只读的交付包。需要修改时，请获取 .protope 编辑项目，或让提供方重新导出编辑模式项目。'
      },
      {
        id: 'faq-template',
        title: '模板添加失败',
        content:
          '请确认选择的是 .protopet 文件，而不是 .protope 或 .protopep。\n\n如果文件扩展名正确但仍失败，可能是模板包缺少 manifest.json、meta/template.json 或模板元数据不完整。请从可编辑项目重新“导出为模板”。\n\n导出模板需要可用 AI 模型生成设计风格摘要，模型不可用时模板导出会失败。'
      },
      {
        id: 'faq-switch-project',
        title: '无法切换项目',
        content:
          '如果 AI 正在生成，ProtoPE 会阻止新建、打开或切换项目。请等待生成完成，或手动停止生成后再操作。\n\n如果有未保存内容，系统会提示保存、放弃或取消。建议先选择保存，确认项目包写入成功后再切换。'
      },
      {
        id: 'faq-requirements',
        title: '需求无法保存',
        content:
          '如果提示页面或上下文已变化，请确认预览区是否已经从原页面跳转到其他页面、模块或弹窗。\n\n编辑已有需求时，请回到该需求原本绑定的上下文后再编辑。新建需求失败时，可取消表单后在目标页面重新点击“添加需求”。\n\n如果附件相关操作失败，请检查文件是否存在、是否超过 100MB、是否被系统权限限制。'
      }
    ]
  }
]

export function flattenHelpManualSections(
  sections: HelpManualSection[],
  ancestors: string[] = []
): Array<{ section: HelpManualSection; path: string[] }> {
  const result: Array<{ section: HelpManualSection; path: string[] }> = []

  for (const section of sections) {
    const path = [...ancestors, section.id]
    result.push({ section, path })
    if (section.children?.length) {
      result.push(...flattenHelpManualSections(section.children, path))
    }
  }

  return result
}

export function findHelpManualSectionById(
  sections: HelpManualSection[],
  id: string
): HelpManualSection | null {
  for (const section of sections) {
    if (section.id === id) return section
    if (section.children?.length) {
      const found = findHelpManualSectionById(section.children, id)
      if (found) return found
    }
  }
  return null
}

export function searchHelpManualSections(
  sections: HelpManualSection[],
  query: string
): Array<{ section: HelpManualSection; path: string[] }> {
  const normalized = query.trim().toLowerCase()
  if (!normalized) return []

  return flattenHelpManualSections(sections).filter(({ section }) => {
    const haystack = `${section.title}\n${section.content}`.toLowerCase()
    return haystack.includes(normalized)
  })
}
