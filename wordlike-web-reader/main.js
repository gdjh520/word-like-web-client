const { app, BrowserWindow, ipcMain, shell } = require('electron');
const path = require('path');
const https = require('https');
const http = require('http');
const { JSDOM } = require('jsdom');
const { Readability } = require('@mozilla/readability');

function normalizeUrl(raw) {
  const value = (raw || '').trim();
  if (!value) return 'https://example.com';
  if (/^https?:\/\//i.test(value)) return value;
  return `https://${value}`;
}

function requestHtml(targetUrl) {
  return new Promise((resolve, reject) => {
    const url = normalizeUrl(targetUrl);
    const client = url.startsWith('https://') ? https : http;

    const req = client.get(
      url,
      {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
          Accept:
            'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
          'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8'
        }
      },
      (res) => {
        const statusCode = res.statusCode || 0;

        if (statusCode >= 300 && statusCode < 400 && res.headers.location) {
          resolve(requestHtml(new URL(res.headers.location, url).toString()));
          return;
        }

        if (statusCode < 200 || statusCode >= 300) {
          reject(new Error(`请求失败，状态码 ${statusCode}`));
          res.resume();
          return;
        }

        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          const buffer = Buffer.concat(chunks);
          resolve({ html: buffer.toString('utf8'), finalUrl: url });
        });
      }
    );

    req.on('error', reject);
    req.setTimeout(15000, () => {
      req.destroy(new Error('请求超时'));
    });
  });
}

async function extractArticle(targetUrl) {
  const { html, finalUrl } = await requestHtml(targetUrl);
  const dom = new JSDOM(html, { url: finalUrl });
  const reader = new Readability(dom.window.document);
  const article = reader.parse();

  if (!article || !article.content) {
    throw new Error('未能提取正文，建议切换到网页模式查看。');
  }

  return {
    title: article.title || '未命名网页',
    byline: article.byline || '',
    excerpt: article.excerpt || '',
    content: article.content,
    textContent: article.textContent || '',
    siteName: article.siteName || '',
    url: finalUrl
  };
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 960,
    minWidth: 960,
    minHeight: 700,
    frame: false,
    backgroundColor: '#dcd6d1',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true,
      sandbox: false
    }
  });

  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
}

app.whenReady().then(() => {
  ipcMain.handle('reader:extract', async (_event, targetUrl) => {
    try {
      return { ok: true, data: await extractArticle(targetUrl) };
    } catch (error) {
      return { ok: false, error: error.message || '正文提取失败' };
    }
  });

  ipcMain.handle('window:minimize', (event) => {
    BrowserWindow.fromWebContents(event.sender)?.minimize();
  });

  ipcMain.handle('window:maximize-toggle', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win) return { isMaximized: false };
    if (win.isMaximized()) win.unmaximize();
    else win.maximize();
    return { isMaximized: win.isMaximized() };
  });

  ipcMain.handle('window:close', (event) => {
    BrowserWindow.fromWebContents(event.sender)?.close();
  });

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
