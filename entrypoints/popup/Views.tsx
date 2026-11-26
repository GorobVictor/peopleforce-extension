import { useMemo } from 'react';
import type { CalendarPerson } from '@/lib/calendar-parser';
import { daysForRange } from '@/lib/calendar-view';
import { absenceKind } from '@/lib/absence-kind';

const dateLabel = (date: string) => new Intl.DateTimeFormat('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${date}T12:00:00`));
const eventLabel = (person: CalendarPerson, event: CalendarPerson['absences'][number]) => `${person.name}: ${event.type}, ${dateLabel(event.from)} — ${dateLabel(event.to)}${event.status ? `, ${event.status}` : ''}`;

export function TimelineView({ people, from, to, today }: { people: CalendarPerson[]; from: string; to: string; today: string }) {
  const dates = useMemo(() => daysForRange(from, to), [from, to]);
  const indices = new Map(dates.map((date, index) => [date, index + 1]));
  return <><p id="timeline-help" className="sr-only">Прокручуйте графік горизонтально, щоб побачити весь період.</p><div className="timeline-scroll" tabIndex={0} role="region" aria-label="Графік відсутностей за датами" aria-describedby="timeline-help">
    <div className="timeline" style={{ gridTemplateColumns: `140px repeat(${dates.length}, 38px)` }}>
      <div className="timeline-name timeline-corner">Людина</div>{dates.map((date) => <div className={`timeline-date${date === today ? ' is-today' : ''}`} key={date} title={dateLabel(date)}><span>{new Intl.DateTimeFormat('uk-UA', { weekday: 'short' }).format(new Date(`${date}T12:00:00`))}</span><strong>{date.slice(8)}.{date.slice(5, 7)}</strong></div>)}
      {people.map((person) => <div className="timeline-row" key={person.id} style={{ gridColumn: `1 / span ${dates.length + 1}`, gridTemplateColumns: `140px repeat(${dates.length}, 38px)` }}><div className="timeline-name" title={person.name}>{person.name}</div><div className="timeline-track" style={{ gridColumn: `2 / span ${dates.length}`, gridTemplateColumns: `repeat(${dates.length}, 38px)` }}>{person.absences.map((event, index) => {
        const start = indices.get(event.from < from ? from : event.from)!;
        const end = indices.get(event.to > to ? to : event.to)!;
        return <div key={event.id} className={`timeline-event event--${absenceKind(event.type)}`} role="img" tabIndex={0} style={{ gridColumn: `${start} / ${end + 1}`, gridRow: index + 1 }} title={eventLabel(person, event)} aria-label={eventLabel(person, event)}>{event.type}</div>;
      })}</div></div>)}
    </div>
  </div></>;
}
