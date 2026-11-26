// Clicking the toolbar icon opens the Fieldguide side panel for the current tab.
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
