// Page adapter: the only code that touches the host page's DOM.
// The panel talks to it through a small async API, so the same panel runs
// in-page (hosted demo) and in the Chrome side panel (via the bridge in extension/).
import { extractFields, declarationText, feeLines } from '../engine/extract.js';

const strip = (f) => { const { els, ...rest } = f; return rest; };
// Demo only: lets the fictional portal pretend to be served from a look-alike domain.
const hostOf = (doc) => doc.querySelector('meta[name="fg-demo-host"]')?.content || location.hostname;

export function pageAdapter(doc = document) {
  const handlers = { focus: new Set(), change: new Set(), submit: new Set(), form: new Set() };
  let form = null, pending = new Map(), seq = 0, bypass = false;

  const findForm = () => doc.querySelector('form[data-portal]') || [...doc.forms].sort((a, b) => b.elements.length - a.elements.length)[0] || null;
  const fieldsRaw = () => (form ? extractFields(form) : []);
  const emit = (ev, data) => handlers[ev].forEach((fn) => fn(data));

  function snapshot() {
    if (!form) return { fields: [], fees: [], declaration: '', host: hostOf(doc), portal: null, title: doc.title };
    return {
      fields: fieldsRaw().map(strip),
      fees: feeLines(form).map(({ el, ...f }) => f),
      declaration: declarationText(form),
      host: hostOf(doc),
      portal: form.dataset.portal || null,
      title: doc.title,
    };
  }

  function attach(f) {
    if (form === f) return;
    form = f;
    if (!form) return;
    form.addEventListener('focusin', (e) => { const k = e.target.name || e.target.id; if (k) emit('focus', k); });
    let t; const changed = () => { clearTimeout(t); t = setTimeout(() => emit('change', snapshot()), 250); };
    form.addEventListener('input', changed); form.addEventListener('change', changed);
    form.addEventListener('submit', (e) => {
      if (bypass || !handlers.submit.size) { bypass = false; return; }
      e.preventDefault(); e.stopImmediatePropagation();
      const id = ++seq; pending.set(id, e.submitter);
      emit('submit', { id, snapshot: snapshot() });
    }, true);
    emit('form', snapshot());
  }

  attach(findForm());
  new MutationObserver(() => { const f = findForm(); if (f !== form) attach(f); }).observe(doc.documentElement, { childList: true, subtree: true });

  const els = (key) => form ? [...form.querySelectorAll(`[name="${CSS.escape(key)}"], #${CSS.escape(key)}`)] : [];

  return {
    kind: 'page',
    on(ev, fn) { handlers[ev].add(fn); return () => handlers[ev].delete(fn); },
    async snapshot() { return snapshot(); },
    async focus(key) { const el = els(key)[0]; if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.focus({ preventScroll: true }); } },
    async mark(map) {
      if (!form) return;
      form.querySelectorAll('[data-fg-mark]').forEach((el) => el.removeAttribute('data-fg-mark'));
      for (const [key, sev] of Object.entries(map)) els(key).forEach((el) => (el.closest('.field, fieldset') || el).setAttribute('data-fg-mark', sev));
    },
    // Plain mode: write a plain-words version under each printed question; strike the original.
    // map: { key: { text, route } } adds/updates, null clears everything.
    async plain(map) {
      if (!form) return;
      if (map === null) {
        form.querySelectorAll('[data-fg-plain]').forEach((n) => n.remove());
        form.querySelectorAll('[data-fg-struck]').forEach((n) => n.removeAttribute('data-fg-struck'));
        return;
      }
      for (const [key, v] of Object.entries(map)) {
        const el = els(key)[0]; if (!el) continue;
        const box = el.closest('.field, fieldset') || el.parentElement;
        const label = (el.id && doc.querySelector(`label[for="${CSS.escape(el.id)}"]`)) || box?.querySelector('legend, label') || el.closest('label');
        if (!label) continue;
        let note = box.querySelector(`[data-fg-plain="${CSS.escape(key)}"]`);
        if (!v) { note?.remove(); label.removeAttribute('data-fg-struck'); continue; }
        if (!note) {
          note = doc.createElement('span'); note.setAttribute('data-fg-plain', key);
          label.insertAdjacentElement(label.tagName === 'LEGEND' ? 'afterend' : 'afterend', note);
        }
        note.dataset.route = v.route || '';
        note.textContent = v.text;
        note.title = v.route === 'on_device' ? 'Rewritten on this device' : v.route === 'in_cloud' ? 'Rewritten in the cloud from the masked question' : 'From the built-in guide';
        label.setAttribute('data-fg-struck', '');
      }
    },
    async fill(key, value) {
      const [el] = els(key); if (!el) return;
      const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
      el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
    },
    async resolveSubmit(id, allow) {
      const submitter = pending.get(id); pending.delete(id);
      if (allow && form) { bypass = true; form.requestSubmit(submitter || undefined); }
    },
    rawValues() { return fieldsRaw().map((f) => f.value).filter(Boolean); },
  };
}

// Styles the page adapter needs on the host page (outline marks).
export const PAGE_MARK_CSS = `
[data-fg-mark="block"]{outline:2px solid #d7261e !important;outline-offset:4px;border-radius:6px}
[data-fg-mark="review"]{outline:2px dashed #c98a00 !important;outline-offset:4px;border-radius:6px}
[data-fg-mark="focus"]{outline:2px solid #1d6b4f !important;outline-offset:4px;border-radius:6px}
[data-fg-struck]{width:fit-content;max-width:100%;opacity:.55;background:linear-gradient(#c2412d,#c2412d) no-repeat 0 55%/100% 1.5px;animation:fg-strike .45s ease-out both}
legend[data-fg-struck]{display:inline-block}
@keyframes fg-strike{from{background-size:0 1.5px}to{background-size:100% 1.5px}}
[data-fg-plain]{display:block;margin:4px 0 6px;font:500 1.02em/1.35 Fraunces,Georgia,"Times New Roman",serif;color:#1e6b55;animation:fg-write .5s .15s ease-out both}
[data-fg-plain]::after{content:" ●";font-size:.6em;vertical-align:middle;color:#1e6b55}
[data-fg-plain][data-route="in_cloud"]::after{content:" ☁";color:#3d63dd;font-size:.75em}
[data-fg-plain][data-route="local_rules"]::after,[data-fg-plain][data-route="blocked"]::after{content:" ◆";color:#16202b99}
@keyframes fg-write{from{opacity:0;transform:translateY(-4px);clip-path:inset(0 100% 0 0)}to{opacity:1;transform:none;clip-path:inset(0 0 0 0)}}
@media (prefers-reduced-motion:reduce){[data-fg-struck],[data-fg-plain]{animation:none}}`;
