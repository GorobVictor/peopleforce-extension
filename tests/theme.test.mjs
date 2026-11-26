import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readTheme, resolvedTheme } from '../lib/theme.ts';

test('theme defaults to system and follows system changes', () => {
  assert.equal(readTheme(undefined), 'system');
  assert.equal(readTheme('unknown'), 'system');
  assert.equal(resolvedTheme(readTheme(undefined), true), 'dark');
  assert.equal(resolvedTheme(readTheme(undefined), false), 'light');
});

test('explicit theme overrides the system preference', () => {
  assert.equal(resolvedTheme(readTheme('light'), true), 'light');
  assert.equal(resolvedTheme(readTheme('dark'), false), 'dark');
});
