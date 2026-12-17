import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseNumericInput,
  parseNumericOr,
  sanitizeNumericInput,
} from './numericInput.ts';

test('sanitizeNumericInput preserves dot or Indonesian comma as typed and keeps empty string clearable', () => {
  assert.equal(sanitizeNumericInput(''), '');
  assert.equal(sanitizeNumericInput('0,25'), '0,25');
  assert.equal(sanitizeNumericInput('3500.75'), '3500.75');
  assert.equal(sanitizeNumericInput('18,5'), '18,5');
  assert.equal(sanitizeNumericInput('2,'), '2,');
  assert.equal(sanitizeNumericInput('2.'), '2.');
  assert.equal(sanitizeNumericInput('1.2.3'), '1.23');
  assert.equal(sanitizeNumericInput('1,2,3'), '1,23');
  assert.equal(sanitizeNumericInput('1,2.3'), '1,23');
  assert.equal(sanitizeNumericInput('abc 12,4 kg'), '12,4');
});

test('sanitizeNumericInput strips separators cleanly for integer-only mode', () => {
  assert.equal(sanitizeNumericInput('4800', { allowDecimal: false }), '4800');
  assert.equal(sanitizeNumericInput('Rp 4.800', { allowDecimal: false }), '4800');
  assert.equal(sanitizeNumericInput('45,500', { allowDecimal: false }), '45500');
  assert.equal(sanitizeNumericInput('', { allowDecimal: false }), '');
});

test('parseNumericInput parses valid numbers including commas and returns NaN for empty/incomplete strings', () => {
  assert.equal(parseNumericInput('4800'), 4800);
  assert.equal(parseNumericInput('0,25'), 0.25);
  assert.equal(parseNumericInput('4800,5'), 4800.5);
  assert.equal(parseNumericInput('22.5'), 22.5);
  assert.ok(Number.isNaN(parseNumericInput('')));
  assert.ok(Number.isNaN(parseNumericInput('.')));
  assert.ok(Number.isNaN(parseNumericInput(',')));
  assert.ok(Number.isNaN(parseNumericInput('-')));
});

test('parseNumericOr returns fallback safely during live editing', () => {
  assert.equal(parseNumericOr('', 0), 0);
  assert.equal(parseNumericOr('0,75', 1), 0.75);
});
