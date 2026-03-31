const path = require('path');
const { app, BrowserWindow, ipcMain, shell } = require('electron');
const { extractArticleFromRemote } = require('./src/main/article-service');
const { readRecent, pushRecent } = require('./src/main/recent-store');
const { exportPdf } = require('./src/main/pdf-service');

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 960,
    minWidth: 1024,
    minHeight: 720,
    frame: false,
    backgroundColor: '#dcd6d1',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true,
      sandbox: true
    }
  });

  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  // Harden webview instances used for the raw-page fallback mode.
  win.webContents.on('will-attach-webview', (_event, webPreferences, params) => {
    webPreferences.nodeIntegration = false;
    webPreferences.contextIsolation = true;
    webPreferences.sandbox = true;
    webPreferences.allowRunningInsecureContent = false;
    params.allowpopups = 'false';
  });

  return win;
}

app.whenReady().then(() => {
  let mainWindow = createWindow();

  ipcMain.handle('reader:extract-remote', async (_event, targetUrl) => {
    try {
      return { ok: true, data: await extractArticleFromRemote(targetUrl) };
    } catch (error) {
      return { ok: false, error: error.message || '正文提取失败' };
    }
  });

  ipcMain.handle('recent:list', () => ({ ok: true, data: readRecent(app) }));

  ipcMain.handle('recent:push', (_event, entry) => ({ ok: true, data: pushRecent(app, entry) }));

  ipcMain.handle('doc:export-pdf', async (_event, payload) => {
    try {
      return await exportPdf(mainWindow, payload);
    } catch (error) {
      return { ok: false, error: error.message || '导出失败' };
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

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) mainWindow = createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
