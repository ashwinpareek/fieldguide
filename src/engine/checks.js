// Contradiction Radar + Submission check. Deterministic rules decide; nothing here calls a model.
// severity: 'block' = must fix before submitting, 'review' = could be valid, please confirm.
import { hostIsOfficial } from './guides.js';

const d = (s) => (s ? new Date(s + 'T00:00:00') : null);
const months = (a, b) => (b - a) / (1000 * 60 * 60 * 24 * 30.44);
const days = (a, b) => Math.round((b - a) / 86400000);
const num = (v) => (v === '' || v == null ? null : +String(v).replace(/[^\d.]/g, ''));

export const RULES = [
  {
    id: 'departure_after_arrival', fields: ['arrival_date', 'departure_date'],
    test: (a) => d(a.arrival_date) && d(a.departure_date) && d(a.departure_date) <= d(a.arrival_date),
    severity: 'block', title: 'Leaving before you arrive',
    say: () => 'Your departure date is on or before your arrival date.',
  },
  {
    id: 'passport_validity', fields: ['passport_expiry_date', 'arrival_date'],
    test: (a, g) => d(a.passport_expiry_date) && d(a.arrival_date) && months(d(a.arrival_date), d(a.passport_expiry_date)) < (g?.passportValidityMonths || 6),
    severity: 'block', title: 'Passport expires too soon',
    say: (a, g) => `Your passport must be valid for ${g?.passportValidityMonths || 6} months after arrival. Yours has about ${Math.max(0, Math.floor(months(d(a.arrival_date), d(a.passport_expiry_date))))}.`,
  },
  {
    id: 'issue_after_expiry', fields: ['passport_issue_date', 'passport_expiry_date'],
    test: (a) => d(a.passport_issue_date) && d(a.passport_expiry_date) && d(a.passport_issue_date) >= d(a.passport_expiry_date),
    severity: 'block', title: 'Passport dates swapped?',
    say: () => 'The issue date is after the expiry date. Check if they are swapped.',
  },
  {
    id: 'born_after_issue', fields: ['dob', 'passport_issue_date'],
    test: (a) => d(a.dob) && d(a.passport_issue_date) && d(a.dob) >= d(a.passport_issue_date),
    severity: 'block', title: 'Birth date after passport issue',
    say: () => 'Your date of birth is after your passport was issued. One of the dates is wrong.',
  },
  {
    id: 'not_employed_but_employer', fields: ['employment_status', 'employer_name', 'monthly_income'],
    test: (a) => ['unemployed', 'student', 'retired'].includes(a.employment_status) && (a.employer_name?.trim() || num(a.monthly_income) > 0),
    severity: 'review', title: 'Work answers don\'t match',
    say: (a) => `You chose “${a.employment_status}” but also gave ${a.employer_name?.trim() ? 'an employer' : ''}${a.employer_name?.trim() && num(a.monthly_income) > 0 ? ' and ' : ''}${num(a.monthly_income) > 0 ? 'a monthly salary' : ''}. If the income is from rent, a pension or freelancing, the form may expect it somewhere else.`,
  },
  {
    id: 'employed_no_employer', fields: ['employment_status', 'employer_name'],
    test: (a) => a.employment_status === 'employed' && !a.employer_name?.trim(),
    severity: 'block', title: 'Employer missing',
    say: () => 'You said you are employed but left the employer name empty.',
  },
  {
    id: 'refusal_without_details', fields: ['previous_refusal', 'refusal_details'],
    test: (a) => a.previous_refusal === 'yes' && !a.refusal_details?.trim(),
    severity: 'block', title: 'Refusal details missing',
    say: () => 'You said you were refused a visa before. The form requires details (country, year, reason).',
  },
  {
    id: 'details_but_no_refusal', fields: ['previous_refusal', 'refusal_details'],
    test: (a) => a.previous_refusal === 'no' && a.refusal_details?.trim(),
    severity: 'review', title: '“No refusal”, but details written',
    say: () => 'You answered “No” to previous refusals but wrote refusal details. Which one is true?',
  },
  {
    id: 'tourist_with_business_host', fields: ['visa_type', 'host_employer'],
    test: (a) => /^tourist/.test(a.visa_type || '') && a.host_employer?.trim(),
    severity: 'review', title: 'Tourist visa, business host',
    say: () => 'You chose a tourist visa but named a company that invited you. Business visits usually need a business visa.',
  },
  {
    id: 'funds_too_low', fields: ['funds_available', 'arrival_date', 'departure_date', 'who_pays'],
    test: (a, g) => {
      const n = num(a.funds_available), A = d(a.arrival_date), D = d(a.departure_date);
      return a.who_pays === 'self' && n != null && A && D && D > A && n < days(A, D) * (g?.minFundsPerDay || 80);
    },
    severity: 'review', title: 'Funds look low for the trip',
    say: (a, g) => `For ${days(d(a.arrival_date), d(a.departure_date))} days the guide expects about ${g?.currency || 'USD'} ${days(d(a.arrival_date), d(a.departure_date)) * (g?.minFundsPerDay || 80)}. You declared ${a.funds_available}.`,
  },
];

export function contradictions(answers, guide, vaultConflicts = []) {
  const out = [];
  for (const r of RULES) {
    try { if (r.test(answers, guide)) out.push({ id: r.id, severity: r.severity, kind: r.severity === 'block' ? 'Contradiction' : 'Possible inconsistency', title: r.title, detail: r.say(answers, guide), fields: r.fields, why: `Rule “${r.id}” compares: ${r.fields.join(', ')}` }); } catch {}
  }
  for (const c of vaultConflicts) out.push({ id: 'vault_' + c.key, severity: 'review', kind: 'Possible inconsistency', title: 'Different from what you said before', detail: c.detail, fields: [c.key], why: 'Compared with your encrypted vault on this device' });
  return out;
}

// Submission check: required fields, contradictions, privacy, fees, site authenticity.
export function audit({ fields, answers, guide, fees, vaultConflicts, privacyTotals, host }) {
  const items = [];
  const missing = fields.filter((f) => f.required && f.type !== 'checkbox' && !String(f.value || '').trim());
  items.push({ id: 'required', label: 'Required answers', status: missing.length ? 'block' : 'ok', detail: missing.length ? `${missing.length} empty: ${missing.slice(0, 4).map((f) => f.label).join(', ')}` : 'All required questions answered' });

  const cs = contradictions(answers, guide, vaultConflicts);
  const worst = cs.some((c) => c.severity === 'block') ? 'block' : cs.length ? 'review' : 'ok';
  items.push({ id: 'consistency', label: 'Answers agree with each other', status: worst, detail: cs.length ? `${cs.length} to look at` : 'No conflicts found', list: cs });

  items.push({ id: 'privacy', label: 'Your private data', status: privacyTotals.sensitiveSent ? 'block' : 'ok', detail: `${privacyTotals.sensitiveSent} sensitive values sent · ${privacyTotals.requests} AI requests · ${privacyTotals.on_device || 0} on this device` });

  if (guide) {
    const official = Object.values(guide.officialFees);
    const selected = fees.filter((f) => f.checked && f.amount > 0);
    const unknown = selected.filter((f) => !official.includes(f.amount));
    items.push({ id: 'fees', label: 'Fees match the official schedule', status: unknown.length ? 'review' : 'ok', detail: unknown.length ? `${unknown.map((f) => `${guide.currency} ${f.amount} “${f.label.slice(0, 48)}”`).join('; ')} is not in the ${guide.feeSource} (last checked ${guide.feesCheckedOn}). Optional extras are usually not required.` : `Matches ${guide.feeSource} (last checked ${guide.feesCheckedOn})`, list: unknown });
    const off = hostIsOfficial(guide, host);
    items.push({ id: 'site', label: 'This is the official site', status: off ? 'ok' : 'block', detail: off ? `${host} is listed as the official portal` : `${host} is NOT on the official list for ${guide.name}. Look-alike sites charge extra fees.` });
  }
  if (!answers.declaration) items.push({ id: 'declaration', label: 'Declaration understood', status: 'review', detail: 'Read “Explain my declaration” before ticking it.' });

  items.forEach((i) => { i.basis = { required: 'The form marks these questions with *', consistency: 'Deterministic rules in checks.js, no AI', privacy: 'Live count from the privacy log', fees: guide ? `${guide.feeSource}, checked ${guide.feesCheckedOn}` : '', site: guide ? `Official host list for ${guide.name}` : '', declaration: 'Declaration box not ticked yet' }[i.id]; });
  const verdict = items.some((i) => i.status === 'block') ? 'block' : items.some((i) => i.status === 'review') ? 'review' : 'clear';
  return { verdict, items, contradictions: cs };
}
