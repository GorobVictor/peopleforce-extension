import assert from 'node:assert/strict';
import { test } from 'node:test';
import { monthsForRange, mergeCalendars, expectedReturnsTomorrow } from '../lib/calendar-view.ts';

test('counts expected returns once per person and avoids guessing about continued absences', () => {
  const event = (from, to) => ({ id: from, from, to, title: 'Leave', type: 'Leave', status: null });
  const people = [
    { id: '1', name: 'A', absences: [event('2026-11-24', '2026-11-26'), event('2026-11-25', '2026-11-26')] },
    { id: '2', name: 'B', absences: [event('2026-11-25', '2026-11-26'), event('2026-11-27', '2026-11-28')] },
    { id: '3', name: 'C', absences: [event('2026-11-25', '2026-11-30')] },
  ];
  assert.equal(expectedReturnsTomorrow(people, '2026-11-26'), 1);
  assert.equal(expectedReturnsTomorrow(people, '2026-11-30'), 0);
});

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

test('week and month shortcuts cross month and year boundaries', async () => {
  const { weekRange, monthRange } = await import('../lib/calendar-view.ts');
  assert.deepEqual(weekRange('2026-01-01'), { from: '2025-12-29', to: '2026-01-04' });
  assert.deepEqual(weekRange('2026-01-04', 1), { from: '2026-01-05', to: '2026-01-11' });
  assert.deepEqual(monthRange('2025-12-31', 1), { from: '2026-01-01', to: '2026-01-31' });
});

test('hints avoid guessing at clipped month boundaries and overlapping absences', async () => {
  const { absenceHint } = await import('../lib/calendar-view.ts');
  assert.equal(absenceHint('2026-11-27', '2026-11-28', '2026-11-26'), 'Починається завтра');
  assert.equal(absenceHint('2026-12-01', '2026-12-02', '2026-11-30'), null);
  assert.equal(absenceHint('2026-11-25', '2026-11-26', '2026-11-26'), 'Очікуване повернення завтра');
  assert.equal(absenceHint('2026-11-25', '2026-11-30', '2026-11-26'), null);
  assert.equal(absenceHint('2026-11-25', '2026-11-26', '2026-11-26', [{ from: '2026-11-27', to: '2026-11-28' }]), null);
});

test('restores only valid saved date ranges', async () => {
  const { readSavedRange } = await import('../lib/calendar-view.ts');
  assert.deepEqual(readSavedRange({ from: '2026-11-20', to: '2026-12-05' }), { from: '2026-11-20', to: '2026-12-05' });
  assert.equal(readSavedRange({ from: '2026-02-30', to: '2026-03-01' }), null);
  assert.equal(readSavedRange({ from: '2026-12-01', to: '2026-11-01' }), null);
  assert.equal(readSavedRange({ from: '2026-01-01', to: '2027-01-01' }), null);
  assert.equal(readSavedRange(null), null);
});

test('generates inclusive days across leap days and year boundaries', async () => {
  const { daysForRange } = await import('../lib/calendar-view.ts');
  assert.deepEqual(daysForRange('2024-02-28', '2024-03-01'), ['2024-02-28', '2024-02-29', '2024-03-01']);
  assert.deepEqual(daysForRange('2025-12-31', '2026-01-02'), ['2025-12-31', '2026-01-01', '2026-01-02']);
  assert.deepEqual(daysForRange('9999-12-31', '9999-12-31'), ['9999-12-31']);
  assert.throws(() => daysForRange('2026-02-02', '2026-02-01'));
});
