// Bundled into apple/Fieldguide/Resources/engine.js and run inside JavaScriptCore by the
// iOS/macOS app. Same rules and the same firewall as the web app and the Chrome extension:
// one engine, no Swift re-implementation that could drift.
import { detect, scrubText, maskedFieldContext, assertClean, isSensitiveLabel, maskForDisplay } from '../src/engine/pii.js';
import { contradictions, audit, RULES } from '../src/engine/checks.js';
import { explainPrompt, SYSTEM } from '../src/engine/explain.js';
import { DEFAULT_GUIDES } from '../src/engine/guides.js';

if (typeof globalThis.TextEncoder === 'undefined') {
  globalThis.TextEncoder = class { encode(s) { return { length: unescape(encodeURIComponent(s)).length }; } };
}

const guide = DEFAULT_GUIDES.sites[0];
const J = (x) => JSON.stringify(x);

// Every function takes and returns JSON strings, so the Swift side stays tiny.
globalThis.FG = {
  version: DEFAULT_GUIDES.version,
  guide: () => J(guide),
  isSensitiveLabel: (label) => isSensitiveLabel(label),
  maskForDisplay: (v) => maskForDisplay(v),
  scrub: (text) => J(scrubText(text)),
  detect: (text) => J(detect(text)),
  // field: {key,label,help,type,required,options,value}
  explainRequest: (fieldJSON, lang) => {
    const field = JSON.parse(fieldJSON);
    const { ctx, note, prompt } = explainPrompt(field, field.key in guide.fields ? guide : null);
    const language = lang && lang !== 'English' ? `\nWrite every value in ${lang}.` : '';
    return J({ ctx, note, prompt: `${SYSTEM}${language}\n\n${prompt}\nReply with JSON only.` });
  },
  // Plain mode: rewrite only the printed question text. Values never go in.
  plainRequest: (fieldJSON, lang) => {
    const field = JSON.parse(fieldJSON);
    const ctx = maskedFieldContext(field);
    const L = lang && lang !== 'English' ? lang : 'English';
    return J({ prompt: `Rewrite one question from an official form in plain ${L} that a 12 year old understands.
Rules: exactly ONE short sentence, at most 14 words. Keep the exact meaning. Start with a verb when you can ("Write…", "Tick…").
No explanation, no advice, no quotes, no preamble. Never invent requirements.
QUESTION: ${J({ label: ctx.label, help: ctx.help })}
${L.toUpperCase()} SENTENCE:` });
  },
  assertClean: (payload, rawJSON) => J(assertClean(payload, JSON.parse(rawJSON || '[]'))),
  contradictions: (answersJSON) => J(contradictions(JSON.parse(answersJSON), guide)),
  audit: (argsJSON) => {
    const a = JSON.parse(argsJSON);
    return J(audit({ ...a, guide, host: 'paper form' }));
  },
  rules: () => J(RULES.map((r) => ({ id: r.id, fields: r.fields, severity: r.severity, title: r.title }))),
};
