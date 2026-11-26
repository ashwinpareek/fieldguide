// Content script: owns the page DOM (via the shared page adapter) and bridges it to the side panel.
import { pageAdapter, PAGE_MARK_CSS } from '../../src/adapters/page.js';

let adapter = null;
const ensure = () => {
  if (adapter) return adapter;
  const st = document.createElement('style'); st.textContent = PAGE_MARK_CSS; document.documentElement.appendChild(st);
  adapter = pageAdapter(document);
  return adapter;
};

chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== 'fieldguide') return;
  const a = ensure();
  const offs = ['focus', 'change', 'submit', 'form'].map((ev) => a.on(ev, (data) => port.postMessage({ ev, data })));
  port.onMessage.addListener(async (m) => {
    const res = await a[m.call](...(m.args || []));
    port.postMessage({ reply: m.id, res });
  });
  port.onDisconnect.addListener(() => offs.forEach((off) => off()));
});
