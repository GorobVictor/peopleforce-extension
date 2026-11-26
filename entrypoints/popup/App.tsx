import { useEffect, useState } from 'react';
import { fetchCalendar } from '@/lib/peopleforce';
import { parseCalendar, type CalendarPerson } from '@/lib/calendar-parser';
import './App.css';

function currentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function App() {
  const [month, setMonth] = useState(currentMonth);
  const [calendar, setCalendar] = useState<CalendarPerson[] | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    setCalendar(null);
    setError('');
    setLoading(true);

    fetchCalendar(month, controller.signal)
      .then((response) => setCalendar(parseCalendar(response)))
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) {
          setError(reason instanceof Error ? reason.message : 'Не вдалося завантажити календар.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [month]);

  return (
    <main>
      <h1>PeopleForce</h1>
      <p>Календар відсутностей</p>
      <label className="month">
        Місяць
        <input type="month" value={month} onChange={(event) => {
          if (event.target.value) setMonth(event.target.value);
        }} />
      </label>
      <p className="status" role="status">
        {loading ? 'Завантаження календаря…' : error || (calendar && `Дані календаря отримано: ${calendar.length} людей.`)}
      </p>
    </main>
  );
}

export default App;
