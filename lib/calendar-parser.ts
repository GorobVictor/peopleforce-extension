import { calendarUrl, type CalendarResponse } from './peopleforce.ts';

export interface Absence {
  id: string;
  /** Dates visible within the requested month, inclusive. */
  from: string;
  to: string;
  type: string;
  status: string | null;
  title: string;
}

export interface CalendarPerson {
  id: string;
  name: string;
  absences: Absence[];
}

/** Parse the returned calendar without inserting PeopleForce HTML into the page. */
export function parseCalendar({ from, to, turboStream }: CalendarResponse): CalendarPerson[] {
  const month = from.slice(0, 7);
  const expected = calendarUrl(month);
  if (from !== expected.searchParams.get('from') || to !== expected.searchParams.get('to')) {
    throw new Error('Некоректний діапазон календаря.');
  }
  const daysInMonth = Number(to.slice(-2));
  // A template is inert: the response is never attached to the extension document.
  const container = document.createElement('template');
  container.innerHTML = turboStream;
  const stream = container.content.querySelector('turbo-stream[target="index-results"]');
  const template = stream?.querySelector('template');
  const timeline = template?.content.querySelector('tbody#timeline');
  if (!timeline) throw new Error('У відповіді PeopleForce не знайдено таблицю календаря.');

  // Recognizable Ukrainian headers let us reject a response for a different month,
  // including one with the same number of days as the requested month.
  const headers = Array.from(timeline.closest('table')?.querySelectorAll('thead th') ?? []).slice(1);
  const weekdays = ['нд', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
  const parsedHeaders = headers.map((header) => /^(\d{1,2})\s*(нд|пн|вт|ср|чт|пт|сб)\.?$/iu.exec(header.textContent?.trim() ?? ''));
  if (parsedHeaders.length && parsedHeaders.every(Boolean)) {
    const year = Number(from.slice(0, 4));
    const monthIndex = Number(from.slice(5, 7)) - 1;
    if (parsedHeaders.length !== daysInMonth || parsedHeaders.some((match, index) => {
      const date = new Date(0);
      date.setUTCFullYear(year, monthIndex, index + 1);
      return Number(match![1]) !== index + 1 || match![2]!.toLocaleLowerCase('uk') !== weekdays[date.getUTCDay()];
    })) throw new Error('PeopleForce повернув календар за інший місяць, ніж запитано.');
  }

  const dateFor = (day: number) => `${month}-${String(day).padStart(2, '0')}`;
  return Array.from(timeline.children).map((row): CalendarPerson => {
    const id = /^calendar_row_employee_(\d+)$/.exec(row.id)?.[1];
    if (!id || row.tagName !== 'TR') throw new Error('Невідомий формат рядка календаря.');
    const links = row.querySelectorAll('th a[href]');
    const name = Array.from(links).find((link) => link.textContent?.trim())?.textContent?.trim();
    if (!name) throw new Error('У рядку календаря не знайдено ім’я працівника.');

    const cells = Array.from(row.children).filter((cell) => cell.tagName === 'TD');
    if (cells.length !== daysInMonth || cells.some((cell) => cell.hasAttribute('colspan'))) {
      const spans = cells.map((cell) => cell.getAttribute('colspan')).filter((value): value is string => value !== null);
      throw new Error(`Невідомий формат дат у календарі PeopleForce: очікується днів — ${daysInMonth}, отримано клітинок — ${cells.length}, об’єднаних клітинок — ${spans.length}${spans.length ? ` (colspan: ${spans.join(', ')})` : ''}.`);
    }
    const absences: Absence[] = [];
    const ids = new Set<string>();
    cells.forEach((cell, index) => {
      cell.querySelectorAll('[id^="calendar_item_leave_request_"]').forEach((item) => {
        const absenceId = /^calendar_item_leave_request_(\d+)$/.exec(item.id)?.[1];
        const details = item.querySelector('[title]');
        const title = details?.getAttribute('title')?.trim();
        const width = details?.getAttribute('style')?.match(/(?:^|;)\s*width\s*:\s*(?:calc\(\s*)?(\d+(?:\.\d+)?)%/i);
        const span = width ? Number(width[1]) / 100 : NaN;
        if (!absenceId || ids.has(absenceId) || !title || !Number.isInteger(span) || span < 1) {
          throw new Error('Невідомий формат відсутності в календарі PeopleForce.');
        }
        ids.add(absenceId);
        const separator = title.lastIndexOf(' - ');
        absences.push({
          id: absenceId,
          from: dateFor(index + 1),
          to: dateFor(Math.min(index + span, daysInMonth)),
          type: separator < 0 ? title : title.slice(0, separator),
          status: separator < 0 ? null : title.slice(separator + 3),
          title,
        });
      });
    });
    return { id, name, absences };
  });
}
