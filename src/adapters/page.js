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
[data-fg-mark="focus"]{outline:2px solid #1d6b4f !important;outline-offset:4px;border-radius:6px}`;
