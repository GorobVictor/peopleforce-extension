import assert from 'node:assert/strict';
import { test } from 'node:test';
import { monthsForRange, mergeCalendars } from '../lib/calendar-view.ts';

test('builds ranges across years and validates dates', () => {
  assert.deepEqual(monthsForRange('2025-12-30', '2026-02-01'), ['2025-12', '2026-01', '2026-02']);
  assert.throws(() => monthsForRange('2025-02-29', '2025-03-01'));
  assert.throws(() => monthsForRange('2026-02-01', '2026-01-01'));
  assert.throws(() => monthsForRange('2026-01-01', '2027-01-01'));
});

test('merges the same absence across months without merging different people or events', () => {
  const event = (id, from, to) => ({ id, from, to, title: 'Leave', type: 'Leave', status: null });
  const data = [[{ id: '1', name: 'Alex', absences: [event('7', '2025-12-30', '2025-12-31')] }],
    [{ id: '1', name: 'Alex', absences: [event('7', '2026-01-01', '2026-01-02'), event('8', '2026-01-10', '2026-01-10')] }, { id: '2', name: 'Sam', absences: [] }]];
  const merged = mergeCalendars(data);
  assert.equal(merged.length, 2);
  assert.deepEqual(merged[0].absences.map(({ id, from, to }) => ({ id, from, to })), [
    { id: '7', from: '2025-12-30', to: '2026-01-02' }, { id: '8', from: '2026-01-10', to: '2026-01-10' },
  ]);
  assert.equal(data[0][0].absences[0].to, '2025-12-31');
});
