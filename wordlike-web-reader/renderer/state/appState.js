export const appState = {
  currentUrl: 'https://example.com',
  currentMode: 'reader',
  zoom: 1,
  activeArticle: null
};

export function normalizeUrl(value) {
  const raw = (value || '').trim();
  if (!raw) return 'https://example.com';
  if (/^https?:\/\//i.test(raw)) return raw;
  return `https://${raw}`;
}
