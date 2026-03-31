/**
 * Try article extraction via Node-side HTTP request first.
 * If it fails (login/anti-bot sites), fallback to extracting from webview DOM.
 */
export async function extractArticleWithFallback(url, webview) {
  const remoteResult = await window.desktopBridge.extractArticleRemote(url);
  if (remoteResult.ok) return remoteResult;

  const webviewResult = await extractFromWebviewDom(webview);
  if (webviewResult.ok) return webviewResult;

  return remoteResult;
}

async function extractFromWebviewDom(webview) {
  if (!webview) return { ok: false, error: '网页视图不可用，无法执行兜底提取。' };

  const script = `(() => {
    const blocked = ['SCRIPT','STYLE','NOSCRIPT','IFRAME','VIDEO','SVG','CANVAS','FORM','ASIDE','NAV','FOOTER','HEADER'];
    const removeNoise = (root) => {
      root.querySelectorAll('*').forEach((el) => {
        if (blocked.includes(el.tagName)) el.remove();
        const cls = (el.className || '').toString();
        const id = (el.id || '').toString();
        if (/comment|share|related|recommend|ad-|ads|sidebar|toolbar|menu|nav/i.test(cls + ' ' + id)) {
          el.remove();
        }
      });
      root.querySelectorAll('img,picture,video,iframe,object').forEach((el) => el.remove());
    };

    const candidates = Array.from(document.querySelectorAll('article, main, .article, .post, .content, .entry-content, #content'));
    const scored = candidates
      .map((el) => ({
        el,
        score: (el.innerText || '').trim().length
      }))
      .sort((a, b) => b.score - a.score);

    const base = scored[0]?.el || document.body;
    const clone = base.cloneNode(true);
    removeNoise(clone);

    const text = (clone.innerText || '').trim();
    if (!text || text.length < 120) {
      return { ok: false, error: '网页正文较短或受保护，建议使用网页模式阅读。' };
    }

    return {
      ok: true,
      data: {
        title: document.title || '未命名网页',
        byline: '',
        excerpt: text.slice(0, 100),
        content: clone.innerHTML,
        textContent: text,
        siteName: location.hostname,
        url: location.href,
        from: 'webview'
      }
    };
  })();`;

  try {
    return await webview.executeJavaScript(script, true);
  } catch {
    return { ok: false, error: '网页模式兜底提取执行失败。' };
  }
}
