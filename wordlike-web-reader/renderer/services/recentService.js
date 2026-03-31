export async function loadRecentEntries() {
  const result = await window.desktopBridge.listRecent();
  return result.ok ? result.data : [];
}

export async function saveRecentEntry(entry) {
  await window.desktopBridge.pushRecent(entry);
}
