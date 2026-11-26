import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calendarCacheKey, readCachedCalendar } from '../lib/calendar-cache.ts';

const cache = { updatedAt: 1700000000000, people: [{ id: '1', name: 'Person', absences: [{ id: '2', from: '2026-11-01', to: '2026-11-02', type: 'Leave', title: 'Leave', status: null }] }] };

test('keeps each month separate and accepts a complete saved calendar', () => {
  assert.notEqual(calendarCacheKey('2026-11'), calendarCacheKey('2026-12')); 
  assert.deepEqual(readCachedCalendar(cache), cache);
  assert.deepEqual(readCachedCalendar({ updatedAt: 0, people: [] }), { updatedAt: 0, people: [] });
});

test('ignores invalid cache instead of rendering incorrect dates', () => {
  assert.equal(readCachedCalendar(null), null);
  assert.equal(readCachedCalendar({ updatedAt: Infinity, people: [] }), null);
  assert.equal(readCachedCalendar({ ...cache, people: [{ ...cache.people[0], absences: [{ ...cache.people[0].absences[0], from: '2026-02-30' }] }] }), null);
  assert.equal(readCachedCalendar({ ...cache, people: [{ id: '1', name: 'Person' }] }), null);
});
