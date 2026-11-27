// Clicking the toolbar icon opens Fieldguide for the current tab.
// Chrome: native side panel. Browsers without chrome.sidePanel (Safari, Firefox): a small window
// next to the page that is pinned to that tab.
const api = globalThis.chrome ?? globalThis.browser;

if (api.sidePanel?.setPanelBehavior) {
  api.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
} else {
  api.action.onClicked.addListener(async (tab) => {
    const url = api.runtime.getURL(`sidepanel.html?tab=${tab.id}`);
    try {
      await api.windows.create({ url, type: 'popup', width: 420, height: 760 });
    } catch {
      await api.tabs.create({ url });
    }
  });
}
