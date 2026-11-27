// Hybrid inference router.
// Policy, in order:
//  1. The prompt is built ONLY from masked field context (pii.maskedFieldContext).
//  2. pii.assertClean() runs on the final prompt; anything found => BLOCKED, deterministic fallback.
//  3. Private tasks (the facts vault) => ONLY_ON_DEVICE, never cloud. No on-device model => rules only.
//  4. Language Gemini Nano supports (en, es, ja, de, fr) => PREFER_ON_DEVICE.
//     Any other language => ONLY_IN_CLOUD with the masked prompt.
//  5. User switch "Never use cloud" => ONLY_ON_DEVICE for everything.
// The actual route is read back from response.inferenceSource and written to the ledger.
import { firebase } from './firebase.js';
import { cloudModel } from '../firebase-config.js';
import { assertClean } from './pii.js';
import { record, ROUTE } from './ledger.js';

export const ON_DEVICE_LANGS = ['en', 'es', 'ja', 'de', 'fr'];
// neverCloud = Strict privacy mode. simulateNoNano = demo switch that behaves as if Gemini Nano were missing.
export const settings = { neverCloud: false, simulateNoNano: false, lang: 'en' };

export const LANGS = {
  en: 'English', es: 'Español', fr: 'Français', de: 'Deutsch', ja: '日本語',
  ar: 'العربية', hi: 'हिन्दी', zh: '中文', pt: 'Português', ru: 'Русский', tr: 'Türkçe', vi: 'Tiếng Việt', tl: 'Tagalog', sw: 'Kiswahili',
};

let nanoState = 'unknown';
export async function onDeviceStatus() {
  try {
    if (!('LanguageModel' in self)) return (nanoState = 'unsupported');
    nanoState = await self.LanguageModel.availability({ expectedInputs: [{ type: 'text', languages: ['en'] }], expectedOutputs: [{ type: 'text', languages: ['en'] }] });
  } catch { nanoState = 'unsupported'; }
  return nanoState; // 'available' | 'downloadable' | 'downloading' | 'unavailable' | 'unsupported'
}

function decide(task, lang) {
  if (task.privacy === 'local') return { mode: 'only_on_device', reason: 'Private task: on-device only' };
  if (settings.neverCloud) return { mode: 'only_on_device', reason: 'Strict privacy mode: cloud refused' };
  if (settings.simulateNoNano) return { mode: 'only_in_cloud', reason: 'Simulated: no on-device model, so masked text goes to cloud' };
  if (ON_DEVICE_LANGS.includes(lang)) return { mode: 'prefer_on_device', reason: `${LANGS[lang] || lang} runs on-device` };
  return { mode: 'only_in_cloud', reason: `${LANGS[lang] || lang} isn't supported on-device yet, masked text goes to cloud` };
}

// schema: { key: 'string' | 'string[]' | 'boolean' }
function jsonSchema(schema) {
  const props = {};
  for (const [k, t] of Object.entries(schema)) props[k] = t === 'string[]' ? { type: 'array', items: { type: 'string' } } : { type: t };
  return { type: 'object', properties: props, required: Object.keys(schema) };
}

function parseJSON(text) {
  try { return JSON.parse(text); } catch {}
  const m = text.match(/\{[\s\S]*\}/);
  if (m) { try { return JSON.parse(m[0]); } catch {} }
  return null;
}

/**
 * run({ name, privacy, prompt, system, schema, rawValues, fallback })
 * fallback(): deterministic result used when there is no model, the firewall blocks, or the call fails.
 */
export async function run(task) {
  const lang = task.lang || settings.lang;
  const t0 = performance.now();
  const check = assertClean({ system: task.system, prompt: task.prompt }, task.rawValues || []);
  if (!check.clean) {
    record({ task: task.name, route: ROUTE.BLOCKED, asked: 'NONE', reason: `Firewall found ${check.found.length} sensitive value(s); request not sent`, sensitiveDetected: check.found.length });
    return { ...(await task.fallback()), route: ROUTE.BLOCKED };
  }
  const fb = await firebase();
  const { mode, reason } = decide(task, lang);
  const asked = mode.toUpperCase();
  if (settings.simulateNoNano && mode === 'only_on_device') {
    record({ task: task.name, route: ROUTE.LOCAL_RULES, asked, reason: 'Simulated: no on-device model and cloud not allowed, so local rules', sensitiveDetected: task.sensitiveDetected });
    return { ...(await task.fallback()), route: ROUTE.LOCAL_RULES };
  }
  if (!fb.ready) {
    record({ task: task.name, route: ROUTE.LOCAL_RULES, reason: 'Firebase not configured: local rules only', sensitiveDetected: task.sensitiveDetected });
    return { ...(await task.fallback()), route: ROUTE.LOCAL_RULES };
  }
  try {
    const { getGenerativeModel } = await import('firebase/ai');
    const system = `${task.system}\nRespond in ${LANGS[lang] || 'English'}. Output JSON only.`;
    const schema = task.schema ? jsonSchema(task.schema) : undefined;
    const model = getGenerativeModel(fb.ai, {
      mode,
      inCloudParams: {
        model: cloudModel,
        systemInstruction: system,
        generationConfig: schema ? { responseMimeType: 'application/json', temperature: 0.2 } : { temperature: 0.2 },
      },
      onDeviceParams: {
        createOptions: { initialPrompts: [{ role: 'system', content: system }] },
        promptOptions: schema ? { responseConstraint: schema } : undefined,
      },
    });
    const res = await model.generateContent(task.prompt);
    const text = res.response.text();
    const src = res.response.inferenceSource === 'in_cloud' ? ROUTE.IN_CLOUD : ROUTE.ON_DEVICE;
    const why = mode === 'prefer_on_device' && src === ROUTE.IN_CLOUD ? 'On-device model not available here: fell back to cloud with masked text' : reason;
    record({
      task: task.name, route: src, reason: why, asked, source: res.response.inferenceSource || 'n/a', ms: Math.round(performance.now() - t0),
      sensitiveDetected: task.sensitiveDetected || 0, sensitiveSent: 0,
      bytesSent: src === ROUTE.IN_CLOUD ? check.bytes : 0,
      payload: src === ROUTE.IN_CLOUD ? task.prompt : undefined,
    });
    const data = task.schema ? parseJSON(text) : { text };
    if (!data) throw new Error('unparseable model output');
    return { ...data, route: src };
  } catch (err) {
    record({ task: task.name, route: ROUTE.LOCAL_RULES, asked, reason: mode === 'only_on_device' ? 'On-device model unavailable: used local rules (cloud not allowed for this task)' : `Model error (${String(err.message || err).slice(0, 60)}): used local rules`, sensitiveDetected: task.sensitiveDetected });
    return { ...(await task.fallback()), route: ROUTE.LOCAL_RULES };
  }
}
