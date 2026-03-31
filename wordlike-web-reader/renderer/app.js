const urlInput = document.getElementById('urlInput');
const openBtn = document.getElementById('openBtn');
const refreshBtn = document.getElementById('refreshBtn');
const copyUrlBtn = document.getElementById('copyUrlBtn');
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

let currentUrl = urlInput.value;
let currentMode = 'reader';
let zoom = 1;

function normalizeUrl(value) {
  const raw = (value || '').trim();
  if (!raw) return 'https://example.com';
  if (/^https?:\/\//i.test(raw)) return raw;
  return `https://${raw}`;
}

function setStatus(message) {
  statusText.textContent = message;
}

function setMode(mode) {
  currentMode = mode;
  const readerActive = mode === 'reader';

  readerView.classList.toggle('hidden', !readerActive);
  browserView.classList.toggle('hidden', readerActive);
  readerModeBtn.classList.toggle('is-selected', readerActive);
  browserModeBtn.classList.toggle('is-selected', !readerActive);
  modeText.textContent = `模式：${readerActive ? '文字阅读' : '网页原始'}`;
}

function setZoom(nextZoom) {
  zoom = Math.max(0.75, Math.min(1.6, nextZoom));
  paperPage.style.transform = `scale(${zoom})`;
  zoomValue.textContent = `${Math.round(zoom * 100)}%`;
}

function renderArticle(article) {
  docName.textContent = article.title || '文字网页';
  articleTitle.textContent = article.title || '未命名网页';
  articleSource.textContent = [article.siteName, article.url].filter(Boolean).join('  ·  ');
  articleExcerpt.textContent = article.excerpt || '已提取正文。';
  articleContent.innerHTML = article.content || '<p>未提取到正文内容。</p>';
}

async function openUrl({ forceReader = false } = {}) {
  const url = normalizeUrl(urlInput.value);
  currentUrl = url;
  urlInput.value = url;
  webview.src = url;

  if (currentMode === 'browser' && !forceReader) {
    setStatus('正在载入网页原始内容…');
    return;
  }

  setMode('reader');
  setStatus('正在提取正文…');

  const result = await window.desktopBridge.extractArticle(url);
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
  setStatus('正文提取完成');
}

openBtn.addEventListener('click', () => {
  openUrl({ forceReader: currentMode === 'reader' }).catch((error) => {
    setStatus(`打开失败：${error.message}`);
  });
});

urlInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    openUrl({ forceReader: currentMode === 'reader' }).catch((error) => {
      setStatus(`打开失败：${error.message}`);
    });
  }
});

refreshBtn.addEventListener('click', () => {
  if (currentMode === 'browser') {
    webview.reload();
    setStatus('已刷新网页');
  } else {
    openUrl({ forceReader: true }).catch((error) => {
      setStatus(`刷新失败：${error.message}`);
    });
  }
});

copyUrlBtn.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(currentUrl);
    setStatus('链接已复制');
  } catch {
    setStatus('复制失败');
  }
});

readerModeBtn.addEventListener('click', () => {
  setMode('reader');
  openUrl({ forceReader: true }).catch((error) => {
    setStatus(`打开失败：${error.message}`);
  });
});

browserModeBtn.addEventListener('click', () => {
  setMode('browser');
  webview.src = currentUrl;
  setStatus('正在载入网页原始内容…');
});

Array.from(document.querySelectorAll('[data-zoom]')).forEach((button) => {
  button.addEventListener('click', () => {
    const type = button.getAttribute('data-zoom');
    setZoom(zoom + (type === 'in' ? 0.1 : -0.1));
  });
});

webview.addEventListener('did-start-loading', () => {
  if (currentMode === 'browser') setStatus('网页加载中…');
});

webview.addEventListener('did-stop-loading', () => {
  if (currentMode === 'browser') {
    const loadedUrl = webview.getURL();
    if (loadedUrl) {
      currentUrl = loadedUrl;
      urlInput.value = loadedUrl;
    }
    setStatus('网页加载完成');
  }
});

webview.addEventListener('did-navigate', (event) => {
  currentUrl = event.url;
  urlInput.value = event.url;
});

minBtn.addEventListener('click', () => window.desktopBridge.minimize());
maxBtn.addEventListener('click', () => window.desktopBridge.maximizeToggle());
closeBtn.addEventListener('click', () => window.desktopBridge.close());

setZoom(1);
setMode('reader');
