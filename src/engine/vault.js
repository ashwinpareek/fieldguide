// Personal facts vault: lives ONLY on this device.
// Encrypted with AES-GCM; the key is a non-extractable CryptoKey stored in IndexedDB,
// so even the stored blob is useless if copied off the machine. Never synced, never sent.
import { run } from './ai.js';
import { maskForDisplay } from './pii.js';

const DB = 'fieldguide-vault', STORE = 'kv';

function idb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function get(k) { const db = await idb(); return new Promise((res) => { const q = db.transaction(STORE).objectStore(STORE).get(k); q.onsuccess = () => res(q.result); q.onerror = () => res(undefined); }); }
async function put(k, v) { const db = await idb(); return new Promise((res, rej) => { const tx = db.transaction(STORE, 'readwrite'); tx.objectStore(STORE).put(v, k); tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); }

async function key() {
  let k = await get('key');
  if (!k) { k = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); await put('key', k); }
  return k;
}

export async function loadFacts() {
  const blob = await get('facts');
  if (!blob) return {};
  try {
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: blob.iv }, await key(), blob.ct);
    return JSON.parse(new TextDecoder().decode(pt));
  } catch { return {}; }
}

export async function saveFacts(facts) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(), new TextEncoder().encode(JSON.stringify(facts)));
  await put('facts', { iv, ct });
}

export async function clearFacts() { await put('facts', undefined); }

// Canonical facts and the field keys / label words that map to them.
export const FACTS = {
  surname: { label: 'Surname', keys: ['surname', 'last_name', 'family_name'], words: /surname|family name|last name/i },
  given_names: { label: 'Given names', keys: ['given_names', 'first_name'], words: /given name|first name|forename/i },
  dob: { label: 'Date of birth', keys: ['dob', 'date_of_birth', 'birth_date'], words: /birth/i },
  nationality: { label: 'Nationality', keys: ['nationality', 'citizenship'], words: /national|citizen/i },
  passport_number: { label: 'Passport number', keys: ['passport_number', 'passport_no'], words: /passport (no|num)/i },
  passport_issue_date: { label: 'Passport issue date', keys: ['passport_issue_date'], words: /date of issue|issue date/i },
  passport_expiry_date: { label: 'Passport expiry date', keys: ['passport_expiry_date'], words: /expir/i },
  employment_status: { label: 'Employment status', keys: ['employment_status'], words: /employment status|occupation/i },
  employer_name: { label: 'Employer', keys: ['employer_name', 'employer'], words: /employer|company name/i },
  previous_refusal: { label: 'Previous visa refusal', keys: ['previous_refusal'], words: /refus/i },
};

function factForFieldDeterministic(field) {
  for (const [k, f] of Object.entries(FACTS)) if (f.keys.includes(field.key) || f.words.test(field.label)) return k;
  return null;
}

// Map fields -> facts. Deterministic first; leftovers go to the ON-DEVICE model only
// (labels only, never values). No on-device model => leftovers simply stay unmapped.
export async function mapFields(fields) {
  const map = {}, left = [];
  for (const f of fields) { const k = factForFieldDeterministic(f); if (k) map[f.key] = k; else if (f.type !== 'checkbox') left.push(f); }
  if (left.length) {
    const res = await run({
      name: 'Match questions to your vault',
      privacy: 'local',
      system: 'Match form question labels to fact names. Only use the fact names given. Use null when nothing fits.',
      prompt: `FACT NAMES: ${Object.keys(FACTS).join(', ')}\nQUESTIONS: ${JSON.stringify(left.map((f) => ({ key: f.key, label: f.label })))}\nReturn {"pairs": list of "questionKey=factName" strings}.`,
      schema: { pairs: 'string[]' },
      fallback: () => ({ pairs: [] }),
    });
    for (const p of res.pairs || []) { const [q, fct] = String(p).split('='); if (FACTS[fct] && left.some((f) => f.key === q)) map[q] = fct; }
  }
  return map;
}

export function conflicts(fields, facts, map) {
  const out = [];
  for (const f of fields) {
    const fk = map[f.key];
    const saved = fk && facts[fk];
    if (!saved || !f.value || String(f.value).trim().toLowerCase() === String(saved.value).trim().toLowerCase()) continue;
    out.push({ key: f.key, detail: `${FACTS[fk].label}: here “${maskForDisplay(f.value)}”, but you confirmed “${maskForDisplay(saved.value)}” on ${new Date(saved.date).toLocaleDateString()} (${saved.source}). Correction or typo?` });
  }
  return out;
}

export function rememberFrom(fields, map, facts, source) {
  const next = { ...facts };
  for (const f of fields) { const fk = map[f.key]; if (fk && f.value) next[fk] = { value: f.value, source, date: Date.now() }; }
  return next;
}
