const fs = require('fs');
const path = require('path');

const MAX_RECENT = 20;

function getRecentFile(app) {
  return path.join(app.getPath('userData'), 'recent-opened.json');
}

function safeReadJson(filePath) {
  try {
    if (!fs.existsSync(filePath)) return [];
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeRecent(app, list) {
  const targetPath = getRecentFile(app);
  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  fs.writeFileSync(targetPath, JSON.stringify(list.slice(0, MAX_RECENT), null, 2), 'utf8');
}

function readRecent(app) {
  return safeReadJson(getRecentFile(app));
}

/**
 * Insert one URL entry at the top and de-duplicate by URL.
 */
function pushRecent(app, entry) {
  const list = safeReadJson(getRecentFile(app));
  const now = new Date().toISOString();
  const normalized = {
    title: entry.title || entry.url,
    url: entry.url,
    mode: entry.mode || 'reader',
    openedAt: now
  };

  const deduped = [normalized, ...list.filter((item) => item.url !== normalized.url)];
  writeRecent(app, deduped);
  return deduped.slice(0, MAX_RECENT);
}

module.exports = {
  readRecent,
  pushRecent
};
