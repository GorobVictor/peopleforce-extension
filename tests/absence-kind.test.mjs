import assert from 'node:assert/strict';
import { test } from 'node:test';
import { absenceKind } from '../lib/absence-kind.ts';

test('classifies recognizable leave types and leaves other types neutral', () => {
  assert.equal(absenceKind('Лікарняні'), 'sick');
  assert.equal(absenceKind('лікарняний'), 'sick');
  assert.equal(absenceKind('Sick leave'), 'sick');
  assert.equal(absenceKind('Відпустка'), 'vacation');
  assert.equal(absenceKind('Щорічна відпустка'), 'vacation');
  assert.equal(absenceKind('Annual leave'), 'vacation');
  assert.equal(absenceKind('Інша відсутність'), 'other');
});
