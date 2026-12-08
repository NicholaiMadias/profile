function openExtensionTab() {
  return chrome.tabs.create({ url: chrome.runtime.getURL('panel.html') });
}

chrome.action.onClicked.addListener(tab => {
  if (!chrome.sidePanel?.open || !Number.isInteger(tab.windowId)) {
    void openExtensionTab();
    return;
  }
  // Call directly inside the click handler to preserve the user gesture.
  try {
    Promise.resolve(chrome.sidePanel.open({ windowId: tab.windowId }))
      .catch(() => openExtensionTab());
  } catch {
    void openExtensionTab();
  }
});
