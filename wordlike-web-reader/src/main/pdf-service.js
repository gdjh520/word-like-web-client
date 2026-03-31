const path = require('path');
const fs = require('fs');
const { BrowserWindow, dialog } = require('electron');

function buildReaderPrintHtml(payload) {
  const title = payload.title || '网页阅读导出';
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<title>${title}</title>
<style>
body { font-family: Calibri, "Microsoft YaHei", sans-serif; line-height: 1.8; color: #23201d; margin: 0; }
.page { max-width: 780px; margin: 0 auto; padding: 48px 52px; }
h1 { font-size: 32px; line-height: 1.35; margin-bottom: 12px; }
.meta { color: #666; font-size: 13px; margin-bottom: 16px; }
.excerpt { color: #4f4b47; border-bottom: 1px solid #ece8e4; margin-bottom: 24px; padding-bottom: 14px; }
.content img, .content video, .content iframe, .content svg, .content figure { display: none !important; }
</style>
</head>
<body>
<article class="page">
  <h1>${title}</h1>
  <div class="meta">${payload.url || ''}</div>
  <p class="excerpt">${payload.excerpt || ''}</p>
  <div class="content">${payload.content || ''}</div>
</article>
</body>
</html>`;
}

async function exportPdf(mainWindow, payload) {
  const targetTitle = (payload.title || 'web-reader').replace(/[\\/:*?"<>|]/g, '_').slice(0, 60);
  const defaultPath = path.join(process.env.USERPROFILE || process.cwd(), 'Documents', `${targetTitle}.pdf`);

  const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
    title: '导出为 PDF',
    defaultPath,
    filters: [{ name: 'PDF 文件', extensions: ['pdf'] }]
  });
  if (canceled || !filePath) return { ok: false, canceled: true };

  const worker = new BrowserWindow({
    show: false,
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  try {
    if (payload.mode === 'browser' && payload.url) {
      await worker.loadURL(payload.url);
    } else {
      const html = buildReaderPrintHtml(payload);
      await worker.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
    }

    const data = await worker.webContents.printToPDF({
      printBackground: true,
      margins: { top: 0.6, bottom: 0.6, left: 0.55, right: 0.55 }
    });
    fs.writeFileSync(filePath, data);
    return { ok: true, filePath };
  } finally {
    if (!worker.isDestroyed()) worker.destroy();
  }
}

module.exports = { exportPdf };
