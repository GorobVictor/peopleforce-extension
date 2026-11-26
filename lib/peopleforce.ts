const CALENDAR_URL = 'https://wtt-solutions.peopleforce.io/company/calendars';

export interface CalendarResponse {
  from: string;
  to: string;
  /** Original Turbo Stream response; do not render it as HTML. */
  turboStream: string;
}

/** Build a calendar request for a month in YYYY-MM format. */
export function calendarUrl(month: string): URL {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(month);
  if (!match || Number(match[1]) < 1) {
    throw new Error('Вкажіть місяць у форматі YYYY-MM.');
  }

  const year = Number(match[1]);
  const monthNumber = Number(match[2]);
  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const url = new URL(CALENDAR_URL);
  url.search = new URLSearchParams({
    from: `${month}-01`,
    to: `${month}-${days[monthNumber - 1]}`,
    'settings[empty_rows]': 'true',
    'settings[public_holidays]': 'true',
    'settings[leave_requests]': 'true',
    persist: 'true',
  }).toString();
  return url;
}

export async function fetchCalendar(month: string, signal?: AbortSignal): Promise<CalendarResponse> {
  const url = calendarUrl(month);
  const response = await fetch(url, {
    credentials: 'include',
    cache: 'no-store',
    headers: { Accept: 'text/vnd.turbo-stream.html, text/html, application/xhtml+xml', 'X-Requested-With': 'XMLHttpRequest' },
    signal,
  });

  if (response.redirected || response.status === 401 || response.status === 403) {
    throw new Error('Увійдіть у PeopleForce в цьому браузері та спробуйте ще раз.');
  }
  if (!response.ok) {
    throw new Error(`Не вдалося завантажити календар (HTTP ${response.status}).`);
  }

  const turboStream = await response.text();
  if (!/<turbo-stream\b[^>]*\btarget=["']index-results["']/i.test(turboStream)) {
    throw new Error('PeopleForce повернув неочікувану відповідь. Перевірте, чи ви увійшли в акаунт.');
  }

  return { from: url.searchParams.get('from')!, to: url.searchParams.get('to')!, turboStream };
}
