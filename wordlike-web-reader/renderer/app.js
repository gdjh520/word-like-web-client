import { appState, normalizeUrl } from './state/appState.js';
import { extractArticleWithFallback } from './services/articleExtractor.js';
import { loadRecentEntries, saveRecentEntry } from './services/recentService.js';

const urlInput = document.getElementById('urlInput');
const openBtn = document.getElementById('openBtn');
const refreshBtn = document.getElementById('refreshBtn');
const copyUrlBtn = document.getElementById('copyUrlBtn');
const exportPdfBtn = document.getElementById('exportPdfBtn');
const readerModeBtn = document.getElementById('readerModeBtn');
const browserModeBtn = document.getElementById('browserModeBtn');
const readerView = document.getElementById('readerView');
const browserView = document.getElementById('browserView');
const articleSource = document.getElementById('articleSource');
const articleTitle = document.getElementById('articleTitle');
const articleExcerpt = document.getElementById('articleExcerpt');
const articleContent = document.getElementById('articleContent');
const docName = document.getElementById('docName');
const statusText = document.getElementById('statusText');
const modeText = document.getElementById('modeText');
const zoomValue = document.getElementById('zoomValue');
const webview = document.getElementById('webview');
const paperPage = document.getElementById('paperPage');
const minBtn = document.getElementById('minBtn');
const maxBtn = document.getElementById('maxBtn');
const closeBtn = document.getElementById('closeBtn');
const recentList = document.getElementById('recentList');

function setStatus(message) {
  statusText.textContent = message;
}

function setMode(mode) {
  appState.currentMode = mode;
  const readerActive = mode === 'reader';

  readerView.classList.toggle('hidden', !readerActive);
  browserView.classList.toggle('hidden', readerActive);
  readerModeBtn.classList.toggle('is-selected', readerActive);
  browserModeBtn.classList.toggle('is-selected', !readerActive);
  modeText.textContent = `模式：${readerActive ? '文字阅读' : '网页原始'}`;
}

function setZoom(nextZoom) {
  appState.zoom = Math.max(0.75, Math.min(1.8, nextZoom));
  paperPage.style.transform = `scale(${appState.zoom})`;
  webview.setZoomFactor(appState.zoom);
  zoomValue.textContent = `${Math.round(appState.zoom * 100)}%`;
}

function renderArticle(article) {
  appState.activeArticle = article;
  docName.textContent = article.title || '文字网页';
  articleTitle.textContent = article.title || '未命名网页';
  articleSource.textContent = [article.siteName, article.url, article.from === 'webview' ? '登录态提取' : '网络提取']
    .filter(Boolean)
    .join('  ·  ');
  articleExcerpt.textContent = article.excerpt || '已提取正文。';
  articleContent.innerHTML = article.content || '<p>未提取到正文内容。</p>';
}

function renderRecent(entries) {
  recentList.innerHTML = '';
  entries.slice(0, 8).forEach((item) => {
    const btn = document.createElement('button');
    btn.className = 'recent-item';
    btn.textContent = item.title || item.url;
    btn.title = item.url;
    btn.addEventListener('click', () => {
      urlInput.value = item.url;
      openUrl({ forceReader: true }).catch((error) => setStatus(`打开失败：${error.message}`));
    });
    recentList.appendChild(btn);
  });
}

async function refreshRecentList() {
  const list = await loadRecentEntries();
  renderRecent(list);
}

async function openUrl({ forceReader = false } = {}) {
  const url = normalizeUrl(urlInput.value);
  appState.currentUrl = url;
  urlInput.value = url;

  // Always keep raw-page view warm for anti-crawl / login-protected pages.
  webview.src = url;

  if (appState.currentMode === 'browser' && !forceReader) {
    setStatus('正在载入网页原始内容…');
    await saveRecentEntry({ title: url, url, mode: 'browser' });
    refreshRecentList();
    return;
  }

  setMode('reader');
  setStatus('正在提取正文…');

  const result = await extractArticleWithFallback(url, webview);
  if (!result.ok) {
    articleSource.textContent = url;
    articleTitle.textContent = '正文提取失败';
    articleExcerpt.textContent = result.error;
    articleContent.innerHTML = '<p>当前页面可能限制抓取，或者正文结构不明显。你可以点击“网页原始”继续查看。</p>';
    docName.textContent = '提取失败';
    setStatus('正文提取失败，可切换网页原始模式');
    return;
  }

  renderArticle(result.data);
  await saveRecentEntry({ title: result.data.title, url: result.data.url, mode: 'reader' });
  refreshRecentList();
  setStatus('正文提取完成');
}

async function exportCurrentPdf() {
  setStatus('正在导出 PDF…');
  const payload = {
    mode: appState.currentMode,
    title: appState.activeArticle?.title || docName.textContent,
    excerpt: appState.activeArticle?.excerpt || articleExcerpt.textContent,
    content: appState.activeArticle?.content || articleContent.innerHTML,
    url: appState.currentUrl
  };

  const result = await window.desktopBridge.exportPdf(payload);
  if (result.ok) {
    setStatus(`已导出：${result.filePath}`);
  } else if (result.canceled) {
    setStatus('已取消导出');
  } else {
    setStatus(`导出失败：${result.error || '未知错误'}`);
  }
}

openBtn.addEventListener('click', () => openUrl({ forceReader: appState.currentMode === 'reader' }).catch((error) => setStatus(`打开失败：${error.message}`)));

urlInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    openUrl({ forceReader: appState.currentMode === 'reader' }).catch((error) => setStatus(`打开失败：${error.message}`));
  }
});

refreshBtn.addEventListener('click', () => {
  if (appState.currentMode === 'browser') {
    webview.reload();
    setStatus('已刷新网页');
  } else {
    openUrl({ forceReader: true }).catch((error) => setStatus(`刷新失败：${error.message}`));
  }
});

copyUrlBtn.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(appState.currentUrl);
    setStatus('链接已复制');
  } catch {
    setStatus('复制失败');
  }
});

exportPdfBtn.addEventListener('click', () => {
  exportCurrentPdf().catch((error) => setStatus(`导出失败：${error.message}`));
});

readerModeBtn.addEventListener('click', () => {
  setMode('reader');
  openUrl({ forceReader: true }).catch((error) => setStatus(`打开失败：${error.message}`));
});

browserModeBtn.addEventListener('click', () => {
  setMode('browser');
  webview.src = appState.currentUrl;
  setStatus('正在载入网页原始内容…');
});

Array.from(document.querySelectorAll('[data-zoom]')).forEach((button) => {
  button.addEventListener('click', () => {
    const type = button.getAttribute('data-zoom');
    setZoom(appState.zoom + (type === 'in' ? 0.1 : -0.1));
  });
});

webview.addEventListener('did-start-loading', () => {
  if (appState.currentMode === 'browser') setStatus('网页加载中…');
});

webview.addEventListener('did-stop-loading', () => {
  const loadedUrl = webview.getURL();
  if (loadedUrl) {
    appState.currentUrl = loadedUrl;
    urlInput.value = loadedUrl;
  }
  if (appState.currentMode === 'browser') setStatus('网页加载完成');
});

webview.addEventListener('did-navigate', (event) => {
  appState.currentUrl = event.url;
  urlInput.value = event.url;
});

minBtn.addEventListener('click', () => window.desktopBridge.minimize());
maxBtn.addEventListener('click', () => window.desktopBridge.maximizeToggle());
closeBtn.addEventListener('click', () => window.desktopBridge.close());

setZoom(1);
setMode('reader');
refreshRecentList();
