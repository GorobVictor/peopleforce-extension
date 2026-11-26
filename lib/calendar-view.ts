import type { CalendarPerson } from './calendar-parser.ts';

const isoDate = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const localDate = (date: string) => new Date(`${date}T12:00:00`);
export function addDays(date: string, days: number): string {
  const value = localDate(date);
  value.setDate(value.getDate() + days);
  return isoDate(value);
}

export function weekRange(today: string, offset = 0): { from: string; to: string } {
  const day = localDate(today).getDay();
  const from = addDays(today, -((day + 6) % 7) + offset * 7);
  return { from, to: addDays(from, 6) };
}

export function monthRange(today: string, offset = 0): { from: string; to: string } {
  const date = localDate(today);
  const first = new Date(date.getFullYear(), date.getMonth() + offset, 1, 12);
  const last = new Date(date.getFullYear(), date.getMonth() + offset + 1, 0, 12);
  return { from: isoDate(first), to: isoDate(last) };
}

/** Month boundaries may be clipped by PeopleForce, so avoid guessing there. */
export function absenceHint(from: string, to: string, today: string, otherAbsences: { from: string; to: string }[] = []): string | null {
  if (from === addDays(today, 1) && !from.endsWith('-01')) return 'Починається завтра';
  const end = localDate(to);
  const isMonthEnd = end.getMonth() !== localDate(addDays(to, 1)).getMonth();
  const next = addDays(to, 1);
  if (from <= today && to >= today && !isMonthEnd && !otherAbsences.some((item) => item.from <= next && item.to >= next)) {
    if (next === addDays(today, 1)) return 'Очікуване повернення завтра';
    const date = new Intl.DateTimeFormat('uk-UA', { day: 'numeric', month: 'long' }).format(localDate(next));
    return `Очікуване повернення: ${date}`;
  }
  return null;
}

/** Count people once, and only predict a return when the available calendar supports it. */
export function expectedReturnsTomorrow(people: CalendarPerson[], today: string): number {
  return people.filter((person) => person.absences.some((absence, index) =>
    absenceHint(absence.from, absence.to, today, person.absences.filter((_, other) => other !== index)) === 'Очікуване повернення завтра',
  )).length;
}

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

export function readSavedRange(value: unknown): { from: string; to: string } | null {
  if (!value || typeof value !== 'object') return null;
  const range = value as Record<string, unknown>;
  if (typeof range.from !== 'string' || typeof range.to !== 'string') return null;
  try {
    monthsForRange(range.from, range.to);
    return { from: range.from, to: range.to };
  } catch {
    return null;
  }
}

export function daysForRange(from: string, to: string): string[] {
  monthsForRange(from, to);
  const days = [from];
  while (days[days.length - 1] !== to) days.push(addDays(days[days.length - 1]!, 1));
  return days;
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
