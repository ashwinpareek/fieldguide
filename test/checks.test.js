import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contradictions } from '../src/engine/checks.js';
import { DEFAULT_GUIDES } from '../src/engine/guides.js';

const g = DEFAULT_GUIDES.sites[0];
const plus = (d) => { const x = new Date(); x.setDate(x.getDate() + d); return x.toISOString().slice(0, 10); };
const ids = (a) => contradictions(a, g).map((c) => c.id);

test('passport must be valid 6 months after arrival', () => {
  assert.ok(ids({ arrival_date: plus(30), passport_expiry_date: plus(120) }).includes('passport_validity'));
  assert.ok(!ids({ arrival_date: plus(30), passport_expiry_date: plus(400) }).includes('passport_validity'));
});
test('unemployed with an employer is a possible inconsistency, not a hard block', () => {
  const c = contradictions({ employment_status: 'unemployed', employer_name: 'Acme', monthly_income: '1450' }, g).find((x) => x.id === 'not_employed_but_employer');
  assert.equal(c.severity, 'review'); assert.equal(c.kind, 'Possible inconsistency');
});
test('refusal yes without details blocks', () => {
  assert.ok(ids({ previous_refusal: 'yes', refusal_details: '' }).includes('refusal_without_details'));
  assert.ok(!ids({ previous_refusal: 'yes', refusal_details: 'Ruritania 2019, insufficient funds' }).includes('refusal_without_details'));
});
test('departure before arrival blocks', () => {
  assert.ok(ids({ arrival_date: plus(40), departure_date: plus(10) }).includes('departure_after_arrival'));
});
test('clean answers produce no flags', () => {
  assert.deepEqual(ids({ arrival_date: plus(30), departure_date: plus(40), passport_issue_date: '2020-01-01', passport_expiry_date: plus(900), dob: '1990-01-01', employment_status: 'employed', employer_name: 'Acme', previous_refusal: 'no', visa_type: 'tourist_single', who_pays: 'self', funds_available: '5000' }), []);
});
