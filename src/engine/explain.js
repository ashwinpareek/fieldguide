// Field explainer and question answering. Grounded: the model only rephrases what the
// form itself and the site guide say. It is told not to add legal advice.
import { run } from './ai.js';
import { maskedFieldContext, scrubText, isSensitiveLabel } from './pii.js';

export const SYSTEM = `You are Fieldguide, a calm guide that helps people understand ONE question on an official form.
Rules: Use only the FORM TEXT and GUIDE NOTE given. Do not invent requirements, deadlines or fees.
Never give legal advice or tell the user what to answer. Explain what the question means, why it matters, and one common mistake.
Plain words, short sentences, reading level of a 12 year old. Never ask for or repeat personal data.`;

// Shared with the Apple app (apple/engine-entry.js), so web, extension and iOS/macOS send the same masked prompt.
export function explainPrompt(field, guide) {
  const ctx = maskedFieldContext(field);
  const note = guide?.fields?.[field.key] || {};
  return { ctx, note, prompt: `FORM TEXT: ${JSON.stringify(ctx)}\nGUIDE NOTE: ${JSON.stringify(note)}\nReturn {"plain": one or two sentences explaining the question, "why": why it matters, "mistake": one common mistake, "check": what to look at before answering}.` };
}

export function explainField(field, guide, { lang, rawValues } = {}) {
  const { ctx, note, prompt } = explainPrompt(field, guide);
  return run({
    name: `Explain “${ctx.label.slice(0, 40)}”`,
    lang, rawValues,
    system: SYSTEM,
    prompt,
    schema: { plain: 'string', why: 'string', mistake: 'string', check: 'string' },
    sensitiveDetected: isSensitiveLabel(field.label) && field.value ? 1 : 0,
    fallback: () => ({
      plain: note.note || ctx.help || `This asks for: ${ctx.label}.`,
      why: field.required ? 'This field is required. Applications with missing or wrong answers can be delayed or refused.' : 'This field is optional.',
      mistake: note.mistake || 'Answering from memory instead of checking your documents.',
      check: /passport/i.test(ctx.label) ? 'Your passport photo page.' : 'The documents this question refers to.',
    }),
  });
}

export async function answerQuestion(question, field, guide, { lang, rawValues } = {}) {
  const q = scrubText(question);
  const ctx = field ? maskedFieldContext(field) : null;
  const note = field ? guide?.fields?.[field.key] || {} : {};
  return run({
    name: 'Answer your question',
    lang, rawValues,
    system: SYSTEM + '\nIf the answer is not in the form text or guide note, say you are not sure and suggest checking the official instructions.',
    prompt: `QUESTION: ${q.text}\nCURRENT QUESTION ON FORM: ${JSON.stringify(ctx)}\nGUIDE NOTE: ${JSON.stringify(note)}\nReturn {"answer": short answer}.`,
    schema: { answer: 'string' },
    sensitiveDetected: q.hits.length,
    fallback: () => ({ answer: note.note ? `${note.note}${note.mistake ? ' Watch out: ' + note.mistake : ''}` : 'I can only answer from this form\'s own instructions. Please check the official guidance for this question.' }),
  });
}
