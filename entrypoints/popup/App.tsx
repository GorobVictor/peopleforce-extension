import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { fetchCalendar } from '@/lib/peopleforce';
import { parseCalendar, type CalendarPerson } from '@/lib/calendar-parser';
import { absenceHint, expectedReturnsTomorrow, mergeCalendars, monthRange, monthsForRange, readSavedRange, weekRange } from '@/lib/calendar-view';
import { calendarCacheKey, readCachedCalendar } from '@/lib/calendar-cache';
import { TimelineView } from './Views';
import { readTheme, resolvedTheme, type Theme } from '@/lib/theme';
import { absenceKind } from '@/lib/absence-kind';
import './App.css';

type Tab = 'today' | 'week' | 'nextWeek' | 'month' | 'range' | 'settings';
type View = 'list' | 'timeline';
type Selection = { id: string; name: string }[];
const tabs: { id: Tab; label: string }[] = [
  { id: 'today', label: 'Сьогодні' }, { id: 'week', label: 'Цей тиждень' },
  { id: 'nextWeek', label: 'Наступний тиждень' }, { id: 'month', label: 'Цей місяць' },
  { id: 'range', label: 'Вибрати дати' }, { id: 'settings', label: 'Налаштування' },
];
const dateString = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const formatDate = (date: string) => new Intl.DateTimeFormat('uk-UA', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${date}T12:00:00`));

function Icon({ name, className }: { name: 'calendar' | 'search' | 'filter' | 'check'; className?: string }) {
  const paths = {
    calendar: <><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M7 3v4M17 3v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01" /></>,
    search: <><circle cx="11" cy="11" r="7" /><path d="m16 16 4 4" /></>,
    filter: <><path d="M4 7h16M7 12h10M10 17h4" /></>,
    check: <path d="m5 12 4 4L19 6" />,
  };
  return <svg className={className} aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}

function App() {
  const [today] = useState(() => dateString(new Date()));
  const month = today.slice(0, 7);
  const lastDay = new Date(Number(today.slice(0, 4)), Number(today.slice(5, 7)), 0).getDate();
  const [tab, setTab] = useState<Tab>('today');
  const [view, setView] = useState<View>('list');
  const [viewReady, setViewReady] = useState(false);
  const [viewError, setViewError] = useState('');
  const [theme, setTheme] = useState<Theme>('system');
  const [themeReady, setThemeReady] = useState(false);
  const [themeError, setThemeError] = useState('');
  const themeWrites = useRef<Promise<void>>(Promise.resolve());
  const viewWrites = useRef<Promise<void>>(Promise.resolve());
  const [from, setFrom] = useState(`${month}-01`);
  const [to, setTo] = useState(`${month}-${lastDay}`);
  const [rangeReady, setRangeReady] = useState(false);
  const [rangeStorageError, setRangeStorageError] = useState('');
  const rangeWrites = useRef<Promise<void>>(Promise.resolve());
  const [selection, setSelection] = useState<Selection>([]);
  const [selectionReady, setSelectionReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [storageError, setStorageError] = useState('');
  const [search, setSearch] = useState('');
  const [calendarData, setCalendarData] = useState<{ key: string; people: CalendarPerson[]; updatedAt: number } | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [retry, setRetry] = useState(0);
  const activeRange = tab === 'range' ? { from, to } : tab === 'today' ? { from: today, to: today } : tab === 'week' ? weekRange(today) : tab === 'nextWeek' ? weekRange(today, 1) : monthRange(today);
  const rangeFrom = activeRange.from;
  const rangeTo = activeRange.to;
  // Settings needs the current month's complete list regardless of the selected date range.
  const loadFrom = tab === 'settings' ? `${month}-01` : rangeFrom;
  const loadTo = tab === 'settings' ? `${month}-${lastDay}` : rangeTo;
  const monthKey = useMemo(() => {
    try { return monthsForRange(loadFrom, loadTo).join(','); } catch { return ''; }
  }, [loadFrom, loadTo]);
  const calendar = calendarData?.key === monthKey ? calendarData.people : null;

  useEffect(() => {
    browser.storage.local.get('theme').then((data) => {
      setTheme(readTheme(data.theme));
    }).catch(() => setThemeError('Не вдалося прочитати збережену тему.')).finally(() => setThemeReady(true));
  }, []);

  useLayoutEffect(() => {
    const preference = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => { document.documentElement.dataset.theme = resolvedTheme(theme, preference.matches); };
    apply();
    preference.addEventListener('change', apply);
    return () => preference.removeEventListener('change', apply);
  }, [theme]);

  useEffect(() => {
    browser.storage.local.get('selectedPeople').then((data) => {
      if (Array.isArray(data.selectedPeople)) setSelection(data.selectedPeople.filter((item): item is { id: string; name: string } => typeof item?.id === 'string' && typeof item?.name === 'string'));
    }).catch(() => setStorageError('Не вдалося прочитати збережений фільтр.')).finally(() => setSelectionReady(true));
  }, []);

  useEffect(() => {
    browser.storage.local.get('calendarView').then((data) => {
      if (data.calendarView === 'list' || data.calendarView === 'timeline') setView(data.calendarView);
    }).catch(() => setViewError('Не вдалося прочитати збережений вигляд.')).finally(() => setViewReady(true));
  }, []);

  useEffect(() => {
    browser.storage.local.get('selectedDateRange').then((data) => {
      const saved = readSavedRange(data.selectedDateRange);
      if (saved) { setFrom(saved.from); setTo(saved.to); }
    }).catch(() => setRangeStorageError('Не вдалося прочитати збережений період.'))
      .finally(() => setRangeReady(true));
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setError(''); setLoading(true);
    if (!monthKey) {
      try { monthsForRange(loadFrom, loadTo); } catch (reason) { setError(reason instanceof Error ? reason.message : 'Некоректний період.'); }
      setLoading(false);
      return () => controller.abort();
    }
    const months = monthKey.split(',');
    const records = new Map<string, { people: CalendarPerson[]; updatedAt: number }>();
    const refreshed = new Set<string>();
    const publish = () => {
      if (controller.signal.aborted || !months.every((value) => records.has(value))) return;
      const entries = months.map((value) => records.get(value)!);
      setCalendarData({ key: monthKey, people: mergeCalendars(entries.map((entry) => entry.people)), updatedAt: Math.min(...entries.map((entry) => entry.updatedAt)) });
    };
    browser.storage.local.get(months.map(calendarCacheKey)).then((stored) => {
      for (const value of months) {
        const cached = readCachedCalendar(stored[calendarCacheKey(value)]);
        if (cached && !refreshed.has(value)) records.set(value, cached);
      }
      publish();
    }).catch(() => { /* Cache is optional; the request can still succeed. */ });
    (async () => {
      for (const value of months) {
        const people = parseCalendar(await fetchCalendar(value, controller.signal));
        if (controller.signal.aborted) return;
        const cached = { people, updatedAt: Date.now() };
        refreshed.add(value);
        records.set(value, cached);
        publish();
        void browser.storage.local.set({ [calendarCacheKey(value)]: cached }).catch(() => { /* Keep the fresh data in memory. */ });
      }
    })()
      .catch((reason: unknown) => { if (!controller.signal.aborted) setError(reason instanceof TypeError ? 'Не вдалося з’єднатися з PeopleForce. Перевірте мережу та спробуйте ще раз.' : reason instanceof Error ? reason.message : 'Не вдалося завантажити календар.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [monthKey, retry]);

  async function updateSelection(next: Selection) {
    setStorageError('');
    setSaving(true);
    try { await browser.storage.local.set({ selectedPeople: next }); setSelection(next); }
    catch { setStorageError('Не вдалося зберегти фільтр. Спробуйте ще раз.'); }
    finally { setSaving(false); }
  }

  function updateView(next: View) {
    setView(next);
    setViewError('');
    viewWrites.current = viewWrites.current.then(() => browser.storage.local.set({ calendarView: next }))
      .catch(() => setViewError('Не вдалося зберегти вигляд. Спробуйте ще раз.'));
  }

  function updateTheme(next: Theme) {
    setTheme(next);
    setThemeError('');
    themeWrites.current = themeWrites.current.then(() => browser.storage.local.set({ theme: next }))
      .catch(() => setThemeError('Не вдалося зберегти тему. Спробуйте ще раз.'));
  }

  function updateRange(next: { from: string; to: string }, reset = false) {
    setFrom(next.from); setTo(next.to);
    if (!reset && !readSavedRange(next)) return;
    setRangeStorageError('');
    rangeWrites.current = rangeWrites.current.then(async () => {
      if (reset) await browser.storage.local.remove('selectedDateRange');
      else await browser.storage.local.set({ selectedDateRange: next });
    }).catch(() => setRangeStorageError('Не вдалося зберегти період. Спробуйте ще раз.'));
  }

  const people = calendar ?? [];
  const options = mergeCalendars([people, selection.map((person) => ({ ...person, absences: [] }))])
    .filter((person) => person.name.toLocaleLowerCase('uk').includes(search.toLocaleLowerCase('uk')));
  const selectedPeople = people.filter((person) => !selection.length || selection.some((item) => item.id === person.id));
  const visible = selectedPeople
    .map((person) => ({ ...person, absences: person.absences.filter((absence) => absence.from <= rangeTo && absence.to >= rangeFrom) }))
    .filter((person) => person.absences.length);
  const total = visible.reduce((sum, person) => sum + person.absences.length, 0);
  const returnsTomorrow = tab === 'today' ? expectedReturnsTomorrow(selectedPeople, today) : 0;

  if (!themeReady) return null;

  return <main>
    <header className="header">
      <div className="brand-icon"><Icon name="calendar" /></div>
      <div><div className="eyebrow">PEOPLEFORCE</div><h1>Відсутності команди</h1></div>
      <div className="refresh-indicator" role="status" aria-live="polite">{loading && calendar && <><span className="spinner" aria-hidden="true" /><span className="sr-only">Оновлюємо збережені дані</span></>}</div>
    </header>
    <nav className="tabs" aria-label="Розділи календаря">
      {tabs.map((item) => <button key={item.id} type="button" disabled={item.id === 'range' && !rangeReady} aria-current={tab === item.id ? 'page' : undefined} className={tab === item.id ? 'active' : ''} onClick={() => setTab(item.id)}>{item.label}</button>)}
    </nav>
    <section className="content">
      {tab === 'settings' && <section className="theme-settings" aria-labelledby="theme-heading"><div><h2 id="theme-heading">Тема</h2><p className="description">Оберіть вигляд розширення.</p></div><div className="theme-switch" role="group" aria-label="Тема оформлення">{([{ id: 'system', label: 'Як у системі' }, { id: 'light', label: 'Світла' }, { id: 'dark', label: 'Темна' }] as const).map((option) => <button key={option.id} type="button" aria-pressed={theme === option.id} onClick={() => updateTheme(option.id)}>{option.label}</button>)}</div></section>}
      {tab === 'range' && <><div className="range-presets" aria-label="Швидкий вибір періоду">{[{ label: 'Цей тиждень', range: weekRange(today) }, { label: 'Наступний тиждень', range: weekRange(today, 1) }, { label: 'Цей місяць', range: monthRange(today) }, { label: 'Наступний місяць', range: monthRange(today, 1) }].map(({ label, range }) => <button key={label} type="button" aria-pressed={from === range.from && to === range.to} onClick={() => updateRange(range)}>{label}</button>)}</div><div className="range-inputs"><label>Від<input type="date" value={from} onChange={(event) => updateRange({ from: event.target.value, to })} /></label><label>До<input type="date" value={to} onChange={(event) => updateRange({ from, to: event.target.value })} /></label><button type="button" className="range-reset text-button" aria-label="Скинути до поточного місяця" title="Скинути до поточного місяця" onClick={() => updateRange(monthRange(today), true)}>Скинути</button></div></>}
      {((loading && !calendar) || !selectionReady) && <div className="state" role="status"><span className="spinner" />Завантажуємо календар...</div>}
      {error && !loading && <div className="message error" role="alert"><strong>{calendar ? 'Не вдалося оновити календар' : 'Не вдалося отримати календар'}</strong><p>{error}</p>{calendar && <p>Показуємо збережені дані від {new Intl.DateTimeFormat('uk-UA', { dateStyle: 'short', timeStyle: 'short' }).format(calendarData!.updatedAt)}.</p>}<div className="error-actions">{error.includes('Увійдіть у PeopleForce') && <a className="secondary" href="https://wtt-solutions.peopleforce.io/" target="_blank" rel="noreferrer">Відкрити PeopleForce</a>}<button className="secondary" onClick={() => setRetry((value) => value + 1)}>Спробувати знову</button></div></div>}
      {storageError && <div className="message error" role="alert">{storageError}</div>}
      {rangeStorageError && <div className="message error" role="alert">{rangeStorageError}</div>}
      {viewError && <div className="message error" role="alert">{viewError}</div>}
      {themeError && <div className="message error" role="alert">{themeError}</div>}
      {selectionReady && calendar && monthKey && (tab === 'settings' ? <>
        <div className="section-heading"><div><p className="kicker">ФІЛЬТР</p><h2>Люди</h2><p className="description">Оберіть людей, чиї відсутності хочете бачити. Якщо нікого не обрано, показуємо всіх.</p></div></div>
        <div className="filter-bar"><span>{selection.length ? `Обрано: ${selection.length}` : 'Показуємо всіх'}</span>{selection.length > 0 && <button className="text-button" disabled={!selectionReady || saving} onClick={() => void updateSelection([])}>Очистити</button>}</div>
        <label className="search"><span className="sr-only">Пошук людей</span><Icon name="search" /><input type="search" placeholder="Знайти людину" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
        <div className="people-list">{options.length ? options.map((person) => <label className="person-option" key={person.id}><span className="avatar">{person.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</span><span>{person.name}</span><input type="checkbox" disabled={!selectionReady || saving} checked={selection.some((item) => item.id === person.id)} onChange={(event) => void updateSelection(event.target.checked ? [...selection, { id: person.id, name: person.name }] : selection.filter((item) => item.id !== person.id))} /></label>) : <p className="empty-small">Людей не знайдено.</p>}</div>
      </> : <>
        <div className="section-heading"><div><p className="kicker">ОГЛЯД ВІДСУТНОСТЕЙ</p><h2>{tab === 'today' ? 'Сьогодні' : tab === 'week' ? 'Цей тиждень' : tab === 'nextWeek' ? 'Наступний тиждень' : tab === 'month' ? 'Цей місяць' : 'Обраний період'}</h2><p className="description">{rangeFrom === rangeTo ? formatDate(rangeFrom) : `${formatDate(rangeFrom)} — ${formatDate(rangeTo)}`}</p></div><span className="count"><strong>{total}</strong><span>записів</span></span></div>
        <div className="results-controls"><div className="filter-note"><Icon name="filter" />{selection.length ? `Обрано людей: ${selection.length}` : 'Показуємо всіх людей'}<button className="text-button" onClick={() => setTab('settings')}>Змінити</button></div>
        {viewReady && <div className="view-switch" role="group" aria-label="Вигляд відсутностей">{([{ id: 'list', label: 'Список' }, { id: 'timeline', label: 'Графік' }] as const).map((option) => <button type="button" key={option.id} aria-pressed={view === option.id} onClick={() => updateView(option.id)}>{option.label}</button>)}</div>}</div>
        <div className="overview-summary" aria-label="Підсумок відсутностей"><span><strong>{visible.length}</strong> {tab === 'today' ? 'людей відсутні сьогодні' : 'людей мають відсутності за період'}</span>{returnsTomorrow > 0 && <span><strong>{returnsTomorrow}</strong> очікувано повернуться завтра</span>}</div>
        {viewReady && (visible.length ? view === 'timeline' ? <TimelineView people={visible} from={rangeFrom} to={rangeTo} today={today} /> : <div className="absence-list">{visible.map((person) => <article className="person-card" key={person.id}><div className="person-heading"><span className="avatar">{person.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</span><strong>{person.name}</strong></div><div className="events">{person.absences.map((absence) => <div className={`event event--${absenceKind(absence.type)}`} key={absence.id}><span className="event-mark" /><div><strong>{absence.type}</strong><p>{formatDate(absence.from)}{absence.to !== absence.from && ` — ${formatDate(absence.to)}`}</p>{absenceHint(absence.from, absence.to, today, (people.find((item) => item.id === person.id)?.absences ?? []).filter((item) => item.id !== absence.id)) && <p className="event-hint">{absenceHint(absence.from, absence.to, today, (people.find((item) => item.id === person.id)?.absences ?? []).filter((item) => item.id !== absence.id))}</p>}</div>{absence.status && <span className="event-status">{absence.status}</span>}</div>)}</div></article>)}</div> : <div className="empty"><div className="empty-icon"><Icon name="check" /></div><strong>Відсутностей не знайдено</strong><p>За цей період для обраних людей немає записів.</p>{selection.length > 0 && <button className="empty-action" onClick={() => setTab('settings')}>Перевірити фільтр людей</button>}</div>)}
      </>)}
    </section>
    <footer><span className="footer-dot" /> {calendarData && calendar ? `Оновлено: ${new Intl.DateTimeFormat('uk-UA', { dateStyle: 'short', timeStyle: 'short' }).format(calendarData.updatedAt)}` : 'PEOPLEFORCE · КАЛЕНДАР ВІДСУТНОСТЕЙ'}</footer>
  </main>;
}
export default App;
