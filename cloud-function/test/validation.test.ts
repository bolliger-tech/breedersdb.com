import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateEmail } from '../dist/lib/validation.js';

test('validateEmail: accepts a long domain ending', () => {
  assert.doesNotThrow(() => validateEmail('jane@example.photography'));
});

test('validateEmail: rejects a domain without a dot', () => {
  for (const email of ['jane@example', 'admin@localhost']) {
    assert.throws(() => validateEmail(email), { status: 400 }, email);
  }
});
