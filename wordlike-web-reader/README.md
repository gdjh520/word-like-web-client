# Word-like Web Reader

一个基于 Electron 的极简桌面客户端，用于阅读新闻、博客、帮助文档、知识库和说明页等**文字型网页**。

## 设计目标

- UI 接近 Windows 下 Word/WPS：标题区、标签区、功能带、纸张阅读区。
- 默认优先展示“正文提取后的阅读视图”，而非浏览器原始页面。
- 不做多标签页、扩展栏、收藏栏等重型浏览器能力。
- 在正文提取失败时，可无缝切换到网页模式继续阅读。

## 核心功能

- **打开 URL**：输入链接并加载页面。
- **双模式阅读**：
  - 阅读模式：正文提取 + 干净排版。
  - 网页模式：内嵌 webview 显示原网页。
- **提取兜底策略**：
  - 先走主进程网络提取（速度快，适合公共网页）。
  - 若失败，再尝试从 webview 当前 DOM 中提取（适合登录态或反爬较强网站）。
- **缩放**：统一控制阅读页与网页模式缩放比例。
- **复制当前链接**：一键复制。
- **导出 PDF**：当前页面内容导出到 PDF 文件。
- **最近打开**：本地存储最近 URL，支持快速回访。

## 安全配置说明

- Renderer 侧启用 `contextIsolation: true`、`nodeIntegration: false`。
- 主窗口启用 `sandbox: true`。
- webview 在 `will-attach-webview` 中二次加固，禁止不必要能力。
- 新窗口跳转统一交给系统浏览器。

## 运行方式（Windows 可直接运行）

```bash
npm install
npm start
```

> 需要 Node.js 18+（建议 LTS）。

## 项目结构

```text
wordlike-web-reader/
├─ main.js
├─ preload.js
├─ src/
│  └─ main/
│     ├─ article-service.js     # 网络正文提取
│     ├─ recent-store.js        # 最近打开本地存储
│     └─ pdf-service.js         # PDF 导出
├─ renderer/
│  ├─ index.html
│  ├─ styles.css
│  ├─ app.js
│  ├─ services/
│  │  ├─ articleExtractor.js    # 渲染层提取兜底逻辑
│  │  └─ recentService.js
│  └─ state/
│     └─ appState.js
└─ package.json
```

## 使用建议

- 对于新闻、博客、文档站点，优先用阅读模式。
- 对于登录后内容站点（如强反爬网站），先切网页模式登录，再切回阅读模式触发 DOM 兜底提取。
