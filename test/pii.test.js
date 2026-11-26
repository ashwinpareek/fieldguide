// node --test test/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detect, scrubText, assertClean, maskedFieldContext, isSensitiveLabel } from '../src/engine/pii.js';

test('finds passport, card (Luhn), IBAN (mod-97), SSN, email', () => {
  const types = (s) => detect(s).map((h) => h.type);
  assert.ok(types('my passport A12345678').includes('passport_like'));
  assert.ok(types('card 4111 1111 1111 1111').includes('card_number'));
  assert.ok(!types('ref 4111 1111 1111 1112').includes('card_number'));
  assert.ok(types('IBAN GB82 WEST 1234 5698 7654 32').includes('iban'));
  assert.ok(types('ssn 123-45-6789').includes('us_ssn'));
  assert.ok(types('mail a.b@example.com').includes('email'));
});

test('scrubText replaces values with tags', () => {
  assert.equal(scrubText('passport A12345678 ok').text, 'passport [PASSPORT_LIKE] ok');
});

test('masked field context never contains the raw value', () => {
  const f = { key: 'passport_number', label: 'Passport number', type: 'text', value: 'A12345678', help: 'Number of travel document.' };
  const ctx = maskedFieldContext(f);
  assert.equal(ctx.answer, '[PROTECTED]');
  assert.ok(assertClean(ctx, [f.value]).clean);
  const g = { key: 'refusal_details', label: 'Details', type: 'textarea', value: 'Refused by Ruritania 2019' };
  assert.equal(maskedFieldContext(g).answer, 'text');
});

test('assertClean blocks a prompt that contains a raw answer', () => {
  const r = assertClean({ prompt: 'explain Okonkwo-Reyes please' }, ['Okonkwo-Reyes']);
  assert.equal(r.clean, false);
});

test('sensitive labels', () => {
  for (const l of ['Passport number', 'Date of birth', 'Social Security Number', 'IBAN', 'E-mail']) assert.ok(isSensitiveLabel(l), l);
  assert.ok(!isSensitiveLabel('Main purpose of journey'));
});
