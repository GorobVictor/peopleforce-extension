import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import { parseCalendar } from '../lib/calendar-parser.ts';

globalThis.document = new JSDOM('').window.document;
const event = (id, title, width) => `<div id="calendar_item_leave_request_${id}"><div title="${title}" style="width: calc(${width}% - 5px)"></div></div>`;
const row = (id, name, events = {}) => `<tr id="calendar_row_employee_${id}"><th><a href="/people/${id}">${name}</a></th>${Array.from({ length: 28 }, (_, i) => `<td>${events[i + 1] ?? ''}</td>`).join('')}</tr>`;
const response = (body) => ({ from: '2025-02-01', to: '2025-02-28', turboStream: `<turbo-stream action="update" target="index-results"><template><table><tbody id="timeline">${body}</tbody></table></template></turbo-stream>` });

test('extracts people, overlapping absences, title and visible dates', () => {
  const html = row('1', 'Test Person', {
    1: event('11', 'Leave - Approved', 200) + event('12', 'Sick leave - Pending', 100),
    27: event('13', 'Leave - Approved', 500),
  }) + row('2', 'Another Person');
  assert.deepEqual(parseCalendar(response(html)), [
    { id: '1', name: 'Test Person', absences: [
      { id: '11', from: '2025-02-01', to: '2025-02-02', type: 'Leave', status: 'Approved', title: 'Leave - Approved' },
      { id: '12', from: '2025-02-01', to: '2025-02-01', type: 'Sick leave', status: 'Pending', title: 'Sick leave - Pending' },
      { id: '13', from: '2025-02-27', to: '2025-02-28', type: 'Leave', status: 'Approved', title: 'Leave - Approved' },
    ] },
    { id: '2', name: 'Another Person', absences: [] },
  ]);
});

test('rejects missing tables, malformed dates and unrecognized event widths', () => {
  assert.throws(() => parseCalendar({ ...response(''), turboStream: '<html></html>' }), /таблицю/);
  assert.throws(() => parseCalendar({ ...response(''), to: '2025-02-27' }), /діапазон/);
  assert.throws(() => parseCalendar(response(row('1', 'Test', { 1: event('1', 'Leave', 150) }))), /формат відсутності/);
  assert.throws(() => parseCalendar(response('<tr id="calendar_row_employee_1"><th><a href="/people/1">Name</a></th><td></td></tr>')), /очікується днів — 28, отримано клітинок — 1, об’єднаних клітинок — 0/);
  assert.throws(() => parseCalendar(response('<tr id="calendar_row_employee_1"><th><a href="/people/1">Name</a></th><td colspan="2"></td></tr>')), /об’єднаних клітинок — 1 \(colspan: 2\)/);
});


test('rejects a recognizable calendar for another month with the same number of days', () => {
  const headers = Array.from({ length: 28 }, (_, i) => {
    const weekdays = ['Сб', 'Нд', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт'];
    return `<th>${i + 1} ${weekdays[i % 7]}</th>`;
  }).join('');
  const sample = response(row('1', 'Test')).turboStream.replace('<tbody', `<thead><tr><th></th>${headers}</tr></thead><tbody`);
  assert.equal(parseCalendar({ ...response(''), turboStream: sample }).length, 1);
  const wrong = sample.replace('1 Сб', '1 Пт');
  assert.throws(() => parseCalendar({ ...response(''), turboStream: wrong }), /інший місяць/);
});
