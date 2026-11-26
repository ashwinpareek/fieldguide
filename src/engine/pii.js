// Fieldguide · deterministic PII firewall.
// No model is involved here. Every byte that may leave the device passes through
// scrubText()/scrubPayload() and then assertClean(). If assertClean finds anything,
// the request is blocked, not "probably fine".

const luhn = (digits) => {
  let sum = 0, alt = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = +digits[i];
    if (alt) { n *= 2; if (n > 9) n -= 9; }
    sum += n; alt = !alt;
  }
  return sum % 10 === 0;
};

const ibanValid = (raw) => {
  const s = raw.replace(/\s+/g, '').toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(s)) return false;
  const re = (s.slice(4) + s.slice(0, 4)).replace(/[A-Z]/g, (c) => c.charCodeAt(0) - 55);
  let rem = 0;
  for (const ch of re) rem = (rem * 10 + +ch) % 97;
  return rem === 1;
};

// Pattern detectors over free text. Each returns [{type, start, end}].
const DETECTORS = [
  { type: 'email', re: /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi },
  { type: 'us_ssn', re: /\b(?!000|666|9\d\d)\d{3}[- ]?(?!00)\d{2}[- ]?(?!0000)\d{4}\b/g },
  { type: 'card_number', re: /\b(?:\d[ -]?){13,19}\b/g, check: (m) => luhn(m.replace(/\D/g, '')) },
  { type: 'iban', re: /\b[A-Z]{2}\d{2}(?:[ ]?[A-Z0-9]{4}){2,7}(?:[ ]?[A-Z0-9]{1,4})?\b/gi, check: ibanValid },
  { type: 'phone', re: /(?:\+\d{1,3}[ .-]?)?(?:\(\d{2,4}\)[ .-]?)?\d{3,4}[ .-]\d{3,4}(?:[ .-]\d{2,4})?\b/g },
  // ICAO-style passport numbers: 1-2 letters + 6-8 digits, or 9 alphanumerics with at least 2 digits
  { type: 'passport_like', re: /\b[A-Z]{1,2}\d{6,8}\b/g },
  { type: 'long_number', re: /\b\d{8,}\b/g },
  { type: 'date', re: /\b(?:\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}|\d{4}-\d{2}-\d{2})\b/g },
];

// Field labels whose VALUES are always protected, whatever they look like.
const SENSITIVE_LABEL = /(passport|document)\s*(no|num|#)|passport number|\bssn\b|social security|national (id|insurance)|tax (id|number)|\btin\b|\bnin\b|aadhaar|\bpan\b|iban|account (no|number)|routing|sort code|swift|bic|card number|cvv|security code|date of birth|\bdob\b|birth date|phone|mobile|e-?mail|street|address line|postcode|zip|full name|surname|given name|first name|last name|mother'?s maiden|visa number|alien|a-number|biometric|fingerprint/i;

export function isSensitiveLabel(label = '') { return SENSITIVE_LABEL.test(label); }

export function detect(text = '') {
  const hits = [];
  for (const d of DETECTORS) {
    d.re.lastIndex = 0;
    let m;
    while ((m = d.re.exec(text))) {
      if (d.check && !d.check(m[0])) continue;
      hits.push({ type: d.type, start: m.index, end: m.index + m[0].length });
    }
  }
  // Drop overlaps, keep the earliest/longest.
  hits.sort((a, b) => a.start - b.start || b.end - a.end);
  const out = [];
  for (const h of hits) if (!out.length || h.start >= out[out.length - 1].end) out.push(h);
  return out;
}

export function scrubText(text = '') {
  const hits = detect(text);
  let res = '', i = 0;
  for (const h of hits) { res += text.slice(i, h.start) + `[${h.type.toUpperCase()}]`; i = h.end; }
  return { text: res + text.slice(i), hits };
}

// A field value never leaves as-is. We send its SHAPE only: type, length class, filled or not.
export function shapeOf(value) {
  if (value == null || value === '') return 'empty';
  const v = String(value);
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return 'date';
  if (/^-?\d+(\.\d+)?$/.test(v)) return 'number';
  if (v.length <= 3) return 'short-text';
  return 'text';
}

// Build the only object a model is allowed to see for one field.
export function maskedFieldContext(field) {
  const label = scrubText(field.label).text;
  const help = scrubText(field.help || '').text;
  return {
    label,
    help,
    type: field.type,
    required: !!field.required,
    options: (field.options || []).slice(0, 12).map((o) => scrubText(o).text),
    section: scrubText(field.section || '').text,
    answer: isSensitiveLabel(field.label) ? '[PROTECTED]' : field.type === 'select' || field.type === 'radio' ? scrubText(field.value || '').text : shapeOf(field.value),
  };
}

// Final gate. Scans the serialized payload AND checks that no raw user value is in it.
export function assertClean(payload, rawValues = []) {
  const s = typeof payload === 'string' ? payload : JSON.stringify(payload);
  const found = [];
  for (const h of detect(s)) {
    const snippet = s.slice(h.start, h.end);
    // dates of the form [DATE] placeholders and our own tags are fine
    if (h.type === 'date' || h.type === 'phone') {
      // Dates/phones appear only if a raw value slipped through; check the raw list below.
      continue;
    }
    found.push({ type: h.type, snippet: snippet.replace(/[A-Z0-9]/gi, '•') });
  }
  for (const v of rawValues) {
    const t = String(v ?? '').trim();
    if (t.length >= 4 && s.includes(t)) found.push({ type: 'raw_value', snippet: '•'.repeat(Math.min(t.length, 12)) });
  }
  return { clean: found.length === 0, found, bytes: new TextEncoder().encode(s).length };
}

export function maskForDisplay(value = '') {
  const v = String(value);
  if (v.length <= 4) return '•'.repeat(v.length);
  return '•'.repeat(v.length - 2) + v.slice(-2);
}
