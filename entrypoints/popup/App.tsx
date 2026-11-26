import { useEffect, useMemo, useState } from 'react';
import { fetchCalendar } from '@/lib/peopleforce';
import { parseCalendar, type CalendarPerson } from '@/lib/calendar-parser';
import { mergeCalendars, monthsForRange } from '@/lib/calendar-view';
import './App.css';

type Tab = 'today' | 'month' | 'range' | 'settings';
type Selection = { id: string; name: string }[];
const tabs: { id: Tab; label: string }[] = [
  { id: 'today', label: 'Сьогодні' }, { id: 'month', label: 'Цей місяць' },
  { id: 'range', label: 'Вибрати дати' }, { id: 'settings', label: 'Налаштування' },
];
const dateString = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const formatDate = (date: string) => new Intl.DateTimeFormat('uk-UA', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${date}T12:00:00`));

function App() {
  const [today] = useState(() => dateString(new Date()));
  const month = today.slice(0, 7);
  const lastDay = new Date(Number(today.slice(0, 4)), Number(today.slice(5, 7)), 0).getDate();
  const [tab, setTab] = useState<Tab>('today');
  const [from, setFrom] = useState(`${month}-01`);
  const [to, setTo] = useState(`${month}-${lastDay}`);
  const [selection, setSelection] = useState<Selection>([]);
  const [selectionReady, setSelectionReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [storageError, setStorageError] = useState('');
  const [search, setSearch] = useState('');
  const [calendar, setCalendar] = useState<CalendarPerson[] | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [retry, setRetry] = useState(0);
  const rangeFrom = tab === 'range' ? from : tab === 'today' ? today : `${month}-01`;
  const rangeTo = tab === 'range' ? to : tab === 'today' ? today : `${month}-${lastDay}`;
  // Settings needs the current month's complete list regardless of the selected date range.
  const loadFrom = tab === 'settings' ? `${month}-01` : rangeFrom;
  const loadTo = tab === 'settings' ? `${month}-${lastDay}` : rangeTo;
  const monthKey = useMemo(() => {
    try { return monthsForRange(loadFrom, loadTo).join(','); } catch { return ''; }
  }, [loadFrom, loadTo]);

  useEffect(() => {
    browser.storage.local.get('selectedPeople').then((data) => {
      if (Array.isArray(data.selectedPeople)) setSelection(data.selectedPeople.filter((item): item is { id: string; name: string } => typeof item?.id === 'string' && typeof item?.name === 'string'));
    }).catch(() => setStorageError('Не вдалося прочитати збережений фільтр.')).finally(() => setSelectionReady(true));
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setCalendar(null); setError(''); setLoading(true);
    if (!monthKey) {
      try { monthsForRange(loadFrom, loadTo); } catch (reason) { setError(reason instanceof Error ? reason.message : 'Некоректний період.'); }
      setLoading(false);
      return () => controller.abort();
    }
    Promise.all(monthKey.split(',').map(async (value) => parseCalendar(await fetchCalendar(value, controller.signal))))
      .then((results) => { if (!controller.signal.aborted) setCalendar(mergeCalendars(results)); })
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

  const people = calendar ?? [];
  const options = mergeCalendars([people, selection.map((person) => ({ ...person, absences: [] }))])
    .filter((person) => person.name.toLocaleLowerCase('uk').includes(search.toLocaleLowerCase('uk')));
  const visible = people.filter((person) => !selection.length || selection.some((item) => item.id === person.id))
    .map((person) => ({ ...person, absences: person.absences.filter((absence) => absence.from <= rangeTo && absence.to >= rangeFrom) }))
    .filter((person) => person.absences.length);
  const total = visible.reduce((sum, person) => sum + person.absences.length, 0);

  return <main>
    <header className="header">
      <div className="brand-icon" aria-hidden="true">✳</div>
      <div><div className="eyebrow">PEOPLEFORCE</div><h1>Відсутності команди</h1></div>
      <span className="header-badge">КАЛЕНДАР</span>
    </header>
    <nav className="tabs" aria-label="Розділи календаря">
      {tabs.map((item) => <button key={item.id} type="button" aria-current={tab === item.id ? 'page' : undefined} className={tab === item.id ? 'active' : ''} onClick={() => setTab(item.id)}>{item.label}</button>)}
    </nav>
    <section className="content">
      {tab === 'range' && <div className="range-inputs"><label>Від<input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label><label>До<input type="date" value={to} onChange={(event) => setTo(event.target.value)} /></label></div>}
      {(loading || !selectionReady) && <div className="state" role="status"><span className="spinner" />Завантажуємо календар...</div>}
      {error && !loading && <div className="message error" role="alert"><strong>Не вдалося отримати календар</strong><p>{error}</p><button className="secondary" onClick={() => setRetry((value) => value + 1)}>Спробувати знову</button></div>}
      {storageError && <div className="message error" role="alert">{storageError}</div>}
      {!loading && selectionReady && !error && calendar && monthKey && (tab === 'settings' ? <>
        <div className="section-heading"><div><p className="kicker">ФІЛЬТР</p><h2>Люди</h2><p className="description">Оберіть людей, чиї відсутності хочете бачити. Якщо нікого не обрано, показуємо всіх.</p></div></div>
        <div className="filter-bar"><span>{selection.length ? `Обрано: ${selection.length}` : 'Показуємо всіх'}</span>{selection.length > 0 && <button className="text-button" disabled={!selectionReady || saving} onClick={() => void updateSelection([])}>Очистити</button>}</div>
        <label className="search"><span className="sr-only">Пошук людей</span><span aria-hidden="true">⌕</span><input type="search" placeholder="Знайти людину" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
        <div className="people-list">{options.length ? options.map((person) => <label className="person-option" key={person.id}><span className="avatar">{person.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</span><span>{person.name}</span><input type="checkbox" disabled={!selectionReady || saving} checked={selection.some((item) => item.id === person.id)} onChange={(event) => void updateSelection(event.target.checked ? [...selection, { id: person.id, name: person.name }] : selection.filter((item) => item.id !== person.id))} /></label>) : <p className="empty-small">Людей не знайдено.</p>}</div>
      </> : <>
        <div className="section-heading"><div><p className="kicker">ОГЛЯД ВІДСУТНОСТЕЙ</p><h2>{tab === 'today' ? 'Сьогодні' : tab === 'month' ? 'Цей місяць' : 'Обраний період'}</h2><p className="description">{rangeFrom === rangeTo ? formatDate(rangeFrom) : `${formatDate(rangeFrom)} — ${formatDate(rangeTo)}`}</p></div><span className="count">{total}</span></div>
        <div className="filter-note"><span className="filter-dot" />{selection.length ? `Фільтр: ${selection.length} обрано` : 'Усі люди'}<button className="text-button" onClick={() => setTab('settings')}>Змінити</button></div>
        {visible.length ? <div className="absence-list">{visible.map((person) => <article className="person-card" key={person.id}><div className="person-heading"><span className="avatar">{person.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</span><strong>{person.name}</strong></div><div className="events">{person.absences.map((absence) => <div className="event" key={absence.id}><span className="event-mark" /><div><strong>{absence.type}</strong><p>{formatDate(absence.from)}{absence.to !== absence.from && ` — ${formatDate(absence.to)}`}</p></div>{absence.status && <span className="event-status">{absence.status}</span>}</div>)}</div></article>)}</div> : <div className="empty"><div className="empty-icon" aria-hidden="true">✓</div><strong>Відсутностей не знайдено</strong><p>За цей період для обраних людей немає записів.</p></div>}
      </>)}
    </section>
    <footer><span className="footer-dot" /> PEOPLEFORCE · КАЛЕНДАР ВІДСУТНОСТЕЙ</footer>
  </main>;
}
export default App;
