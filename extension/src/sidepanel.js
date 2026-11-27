// Side panel: runs the engine + panel in the extension origin (Gemini Nano via Firebase AI Logic)
// and talks to the page through the content-script bridge.
import { mountPanel } from '../../src/ui/panel.js';

function portAdapter(port) {
  const handlers = { focus: new Set(), change: new Set(), submit: new Set(), form: new Set() };
  const waiting = new Map(); let seq = 0;
  port.onMessage.addListener((m) => {
    if (m.reply) { waiting.get(m.reply)?.(m.res); waiting.delete(m.reply); return; }
    handlers[m.ev]?.forEach((fn) => fn(m.data));
  });
  const call = (name, ...args) => new Promise((res) => { const id = ++seq; waiting.set(id, res); port.postMessage({ id, call: name, args }); });
  return {
    kind: 'extension',
    on(ev, fn) { handlers[ev].add(fn); return () => handlers[ev].delete(fn); },
    snapshot: () => call('snapshot'), focus: (k) => call('focus', k), mark: (m) => call('mark', m),
    fill: (k, v) => call('fill', k, v), plain: (m) => call('plain', m), resolveSubmit: (id, allow) => call('resolveSubmit', id, allow),
  };
}

let current = null;
async function attach() {
  const forced = +new URLSearchParams(location.search).get('tab'); // for testing: sidepanel.html?tab=<id>
  const [tab] = forced ? [{ id: forced }] : await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id || current?.tabId === tab.id) return;
  current?.panel?.el.remove();
  const host = document.getElementById('host');
  if (pinned) document.title = 'Fieldguide';
  const empty = () => { host.innerHTML = '<p style="font:14px Inter Tight,system-ui;padding:20px">Fieldguide works on web pages with a form. Open one (try the demo portal) and click the toolbar icon again.</p>'; current = null; };
  const port = chrome.tabs.connect(tab.id, { name: 'fieldguide' });
  let alive = true; port.onDisconnect.addListener(() => { alive = false; void chrome.runtime.lastError; if (!current?.panel) empty(); });
  current = { tabId: tab.id };
  const panel = await Promise.race([mountPanel(portAdapter(port), { host, docked: false }), new Promise((r) => setTimeout(() => r(null), 4000))]);
  if (!panel || !alive) { panel?.el.remove(); return empty(); }
  host.querySelector('p')?.remove();
  current.panel = panel;
}
const pinned = new URLSearchParams(location.search).has('tab');
if (!pinned) chrome.tabs.onActivated.addListener(attach);
chrome.tabs.onUpdated.addListener((id, info) => { if (info.status === 'complete' && id === current?.tabId) { current = null; attach(); } });
attach();
