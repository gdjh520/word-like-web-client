const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktopBridge', {
  extractArticleRemote: (url) => ipcRenderer.invoke('reader:extract-remote', url),
  listRecent: () => ipcRenderer.invoke('recent:list'),
  pushRecent: (entry) => ipcRenderer.invoke('recent:push', entry),
  exportPdf: (payload) => ipcRenderer.invoke('doc:export-pdf', payload),
  minimize: () => ipcRenderer.invoke('window:minimize'),
  maximizeToggle: () => ipcRenderer.invoke('window:maximize-toggle'),
  close: () => ipcRenderer.invoke('window:close')
});
