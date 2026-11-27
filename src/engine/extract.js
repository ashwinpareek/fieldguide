// Deterministic form understanding: DOM -> compact field list. No model involved.

const txt = (el) => (el?.textContent || '').replace(/\s+/g, ' ').trim();

function labelFor(el, root) {
  if (el.getAttribute('aria-label')) return el.getAttribute('aria-label');
  if (el.id) {
    const l = root.querySelector(`label[for="${CSS.escape(el.id)}"]`);
    if (l) return txt(l).replace(/\*$/, '').trim();
  }
  const wrap = el.closest('label');
  if (wrap) return txt(wrap);
  const fs = el.closest('fieldset');
  if (fs && (el.type === 'radio' || el.type === 'checkbox')) return txt(fs.querySelector('legend'));
  return el.placeholder || el.name || el.id || '';
}

function helpFor(el, root) {
  const ids = (el.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
  const t = ids.map((id) => txt(root.getElementById ? root.getElementById(id) : root.querySelector('#' + CSS.escape(id)))).join(' ');
  if (t) return t;
  const hint = el.closest('.field, .form-group, div')?.querySelector('.hint, .help, small');
  return txt(hint);
}

export function fieldKey(el) { return el.name || el.id; }

export function extractFields(form) {
  const root = form.ownerDocument;
  const seen = new Map();
  for (const el of form.querySelectorAll('input, select, textarea')) {
    if (['hidden', 'submit', 'button'].includes(el.type)) continue;
    const key = fieldKey(el);
    if (!key) continue;
    if (el.type === 'radio') {
      const legend = txt(el.closest('fieldset')?.querySelector('legend'));
      const f = seen.get(key) || { key, type: 'radio', label: legend || labelFor(el, root), help: helpFor(el, root), required: el.required, options: [], value: '', els: [] };
      const optLabel = txt(root.querySelector(`label[for="${CSS.escape(el.id)}"]`)) || el.value;
      f.options.push(optLabel); f.els.push(el);
      if (el.checked) { f.value = el.value; f.display = optLabel; }
      seen.set(key, f);
      continue;
    }
    seen.set(key, {
      key,
      type: el.tagName === 'SELECT' ? 'select' : el.tagName === 'TEXTAREA' ? 'textarea' : el.type,
      label: labelFor(el, root),
      help: helpFor(el, root),
      required: el.required,
      options: el.tagName === 'SELECT' ? [...el.options].filter((o) => o.value).map((o) => o.textContent.trim()) : [],
      value: el.type === 'checkbox' ? (el.checked ? 'checked' : '') : el.value,
      display: el.tagName === 'SELECT' && el.value ? el.selectedOptions[0]?.textContent.trim() : undefined,
      section: txt(el.closest('section, fieldset')?.querySelector('h2, h3, legend')),
      els: [el],
    });
  }
  return [...seen.values()];
}

export const answers = (fields) => Object.fromEntries(fields.map((f) => [f.key, f.value]));

// The declaration text a user is about to sign: the block around the declaration checkbox.
export function declarationText(form) {
  const box = form.querySelector('[data-declaration], [name="declaration"]');
  const block = box?.closest('section, fieldset, .declaration');
  return txt(block?.querySelector('.declaration-text') || block);
}

// Fees listed in the payment area: [{label, amount, checked, el}]
export function feeLines(form) {
  return [...form.querySelectorAll('[data-fee]')].map((el) => ({
    label: txt(el.closest('label') || el.parentElement),
    amount: +el.dataset.fee,
    checked: el.type === 'checkbox' ? el.checked : true,
    official: el.dataset.official === 'true',
    el,
  }));
}
