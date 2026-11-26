import type { CalendarPerson } from './calendar-parser.ts';

export function monthsForRange(from: string, to: string): string[] {
  const valid = (date: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
    const year = Number(date.slice(0, 4));
    const month = Number(date.slice(5, 7));
    const day = Number(date.slice(8, 10));
    const value = new Date(0);
    value.setFullYear(year, month - 1, day);
    return year >= 1 && value.getFullYear() === year && value.getMonth() === month - 1 && value.getDate() === day;
  };
  if (!valid(from) || !valid(to) || from > to) throw new Error('Оберіть коректний період: дата початку має бути не пізніше дати завершення.');
  const start = Number(from.slice(0, 4)) * 12 + Number(from.slice(5, 7)) - 1;
  const end = Number(to.slice(0, 4)) * 12 + Number(to.slice(5, 7)) - 1;
  if (end - start >= 12) throw new Error('Оберіть період не довший за 12 календарних місяців.');
  return Array.from({ length: end - start + 1 }, (_, i) => {
    const value = start + i;
    return `${String(Math.floor(value / 12)).padStart(4, '0')}-${String(value % 12 + 1).padStart(2, '0')}`;
  });
}

export function mergeCalendars(calendars: CalendarPerson[][]): CalendarPerson[] {
  const people = new Map<string, CalendarPerson>();
  for (const calendar of calendars) for (const person of calendar) {
    let current = people.get(person.id);
    if (!current) {
      current = { id: person.id, name: person.name, absences: [] };
      people.set(person.id, current);
    }
    for (const absence of person.absences) {
      const existing = current.absences.find((item) => item.id === absence.id);
      if (existing) {
        existing.from = existing.from < absence.from ? existing.from : absence.from;
        existing.to = existing.to > absence.to ? existing.to : absence.to;
      } else current.absences.push({ ...absence });
    }
  }
  return Array.from(people.values()).sort((a, b) => a.name.localeCompare(b.name, 'uk'));
}
