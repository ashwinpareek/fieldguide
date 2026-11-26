// "Explain my declaration": what you are promising when you tick the box.
// Input is the form's own legal text (no personal data). Still passes the firewall.
import { run } from './ai.js';
import { scrubText } from './pii.js';

export async function explainDeclaration(text, { lang, rawValues } = {}) {
  const t = scrubText(text).text.slice(0, 3000);
  const sentences = t.split(/(?<=[.;])\s+/).map((s) => s.trim()).filter((s) => s.length > 12);
  return run({
    name: 'Explain my declaration',
    lang, rawValues,
    system: `You turn the legal declaration at the end of an official form into plain promises. Use only the text given. Do not soften or add anything. Each promise starts with "You promise" or "You agree" or "You accept". Mark the promises with the most serious consequences.`,
    prompt: `DECLARATION TEXT: ${t}\nReturn {"promises": list of short plain-language promises, "serious": list of the promises that carry penalties or refusal if untrue, "summary": one sentence}.`,
    schema: { promises: 'string[]', serious: 'string[]', summary: 'string' },
    fallback: () => ({
      promises: sentences.map((s) => s.replace(/^I\s+/i, 'You ').replace(/\bmy\b/gi, 'your').replace(/\bI\b/g, 'you')),
      serious: sentences.filter((s) => /refus|ban|penalt|prosecut|cancel|false|mislead/i.test(s)).map((s) => s.replace(/^I\s+/i, 'You ')),
      summary: 'By ticking this box you sign a legal statement. Read each promise below.',
    }),
  });
}
