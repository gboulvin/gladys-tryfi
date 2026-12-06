import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, DEFAULT_CONFIG } from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('normalizeConfig keeps the account and trims the email', () => {
  const config = normalizeConfig({ email: '  me@example.com ', password: 'pw' });
  assert.equal(config.email, 'me@example.com');
  assert.equal(config.password, 'pw');
});

test('normalizeConfig coerces numeric strings coming from a form', () => {
  const config = normalizeConfig({ poll_frequency: '600', low_battery_threshold: '15' });
  assert.equal(config.poll_frequency, 600);
  assert.equal(config.low_battery_threshold, 15);
});

test('normalizeConfig falls back to the default for a missing or invalid number', () => {
  assert.equal(normalizeConfig({ poll_frequency: '' }).poll_frequency, 120);
  assert.equal(normalizeConfig({ poll_frequency: 'abc' }).poll_frequency, 120);
  assert.equal(normalizeConfig({ low_battery_threshold: null }).low_battery_threshold, 20);
});
