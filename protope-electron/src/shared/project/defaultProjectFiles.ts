import { WELCOME_ARROW_SVG, WELCOME_LOGO_SVG } from './welcomePageAssets'

export const DEFAULT_WELCOME_STYLES = `:root {
  --text: #14120b;
  --text-muted: #91918e;
  --bg: #ffffff;
}

* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB',
    'Microsoft YaHei', sans-serif;
  background: var(--bg);
  color: var(--text);
  min-height: 100vh;
}

.welcome {
  position: relative;
  min-height: 100vh;
  padding: clamp(48px, 8vh, 96px) clamp(32px, 6vw, 96px) clamp(96px, 12vh, 160px);
}

.welcome-content {
  max-width: 640px;
}

.welcome-logo {
  width: 64px;
  height: 64px;
  margin-bottom: clamp(20px, 3vh, 32px);
}

.welcome-logo svg {
  display: block;
  width: 100%;
  height: 100%;
}

.welcome-title {
  font-size: clamp(32px, 4vw, 48px);
  font-weight: 600;
  line-height: 1.15;
  letter-spacing: -0.02em;
  margin-bottom: 12px;
}

.welcome-subtitle {
  font-size: clamp(14px, 1.6vw, 16px);
  line-height: 1.6;
  color: var(--text-muted);
  max-width: 520px;
}

.welcome-arrow {
  position: absolute;
  right: clamp(32px, 6vw, 96px);
  bottom: clamp(48px, 8vh, 96px);
  width: min(256px, 35vw);
}

.welcome-arrow svg {
  display: block;
  width: 100%;
  height: auto;
}`

export const DEFAULT_WELCOME_HTML = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>ProtoPE</title>
  <link rel="stylesheet" href="styles.css">
</head>
<body>
  <main class="welcome">
    <div class="welcome-content">
      <div class="welcome-logo">${WELCOME_LOGO_SVG}</div>
      <h1 class="welcome-title">欢迎使用ProtoPE</h1>
      <p class="welcome-subtitle">在聊天面板中描述你的创意，看着它一步步变为现实吧！</p>
    </div>
    <div class="welcome-arrow">${WELCOME_ARROW_SVG}</div>
  </main>
  <script src="script.js"></script>
</body>
</html>`

export const DEFAULT_WELCOME_SCRIPT = `// Welcome page — no runtime behavior yet.`

export const DEFAULT_PROJECT_FILES: Record<string, string> = {
  'index.html': DEFAULT_WELCOME_HTML,
  'styles.css': DEFAULT_WELCOME_STYLES,
  'script.js': DEFAULT_WELCOME_SCRIPT
}
