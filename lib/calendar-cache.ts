import type { CalendarPerson } from './calendar-parser.ts';

export interface CachedCalendar {
  people: CalendarPerson[];
  updatedAt: number;
}

export const calendarCacheKey = (monthKey: string) => `calendarCache:v1:${monthKey}`;

/** Ignore incomplete or incompatible saved data instead of showing a broken calendar. */
export function readCachedCalendar(value: unknown): CachedCalendar | null {
  if (!value || typeof value !== 'object') return null;
  const cache = value as Record<string, unknown>;
  if (typeof cache.updatedAt !== 'number' || !Number.isFinite(new Date(cache.updatedAt).getTime()) || !Array.isArray(cache.people)) return null;
  const validDate = (value: unknown) => {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(`${value}T00:00:00Z`);
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
  };
  const valid = cache.people.every((person: unknown) => {
    if (!person || typeof person !== 'object') return false;
    const item = person as Record<string, unknown>;
    return typeof item.id === 'string' && typeof item.name === 'string' && Array.isArray(item.absences) && item.absences.every((absence: unknown) => {
      if (!absence || typeof absence !== 'object') return false;
      const event = absence as Record<string, unknown>;
      return ['id', 'from', 'to', 'type', 'title'].every((key) => typeof event[key] === 'string') &&
        (event.status === null || typeof event.status === 'string') &&
        validDate(event.from) && validDate(event.to) && (event.from as string) <= (event.to as string);
    });
  });
  return valid ? value as CachedCalendar : null;
}
