import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { calendarUrl, fetchCalendar } from '../lib/peopleforce.ts';

const originalFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = originalFetch; });

test('builds the requested month range, including leap years', () => {
  assert.equal(calendarUrl('2024-02').searchParams.get('to'), '2024-02-29');
  assert.equal(calendarUrl('2100-02').searchParams.get('to'), '2100-02-28');
  assert.equal(calendarUrl('2026-11').searchParams.get('from'), '2026-11-01');
  assert.equal(calendarUrl('2026-11').searchParams.get('to'), '2026-11-30');
  assert.equal(calendarUrl('2026-11').searchParams.get('persist'), 'false');
  assert.throws(() => calendarUrl('2026-13'));
});

test('requests Turbo Stream with the existing session and returns it', async () => {
  const html = '<turbo-stream action="update" target="index-results"><template></template></turbo-stream>';
  globalThis.fetch = async (url, options) => {
    assert.equal(url.searchParams.get('settings[leave_requests]'), 'true');
    assert.equal(options.credentials, 'include');
    assert.equal(options.headers.Accept, 'text/vnd.turbo-stream.html, text/html, application/xhtml+xml');
    assert.equal(options.headers['X-Requested-With'], 'XMLHttpRequest');
    assert.equal(options.cache, 'no-store');
    return new Response(html);
  };
  assert.deepEqual(await fetchCalendar('2026-11'), { from: '2026-11-01', to: '2026-11-30', turboStream: html });
});

test('rejects a login page or a failed request', async () => {
  globalThis.fetch = async () => new Response('<html>Sign in</html>');
  await assert.rejects(fetchCalendar('2026-11'), /неочікувану відповідь/);
  globalThis.fetch = async () => new Response('', { status: 403 });
  await assert.rejects(fetchCalendar('2026-11'), /Увійдіть/);
  globalThis.fetch = async () => new Response('', { status: 500 });
  await assert.rejects(fetchCalendar('2026-11'), /HTTP 500/);
});
