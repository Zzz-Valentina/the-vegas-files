import { useLayoutEffect, useRef, useState } from 'react';
import StripArtwork from './StripArtwork';
import { agendaFor, initialCalendarDay, monthWeeks, type DayPlans } from '../data/calendar';
import { days } from '../data/trip';
import { fullDate, ticketLink, type EventView } from '../data/selectors';
import { Icon } from './Icon';
import { EventCard } from './TripUI';
import '../styles/calendar.css';

function useColorReveal(key: string) {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const card = ref.current;
    if (
      !card ||
      !('IntersectionObserver' in window) ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return;
    card.dataset.reveal = 'waiting';
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      card.dataset.reveal = 'shown';
      observer.disconnect();
    });
    observer.observe(card);
    return () => {
      observer.disconnect();
      delete card.dataset.reveal;
    };
  }, [key]);
  return ref;
}

function EventTime({ time }: { time: string }) {
  const [hours, minutes] = time.split(':');
  const hour = Number(hours);
  const twelveHour = (hour % 12 || 12) + ':' + minutes + (hour < 12 ? ' a. m.' : ' p. m.');
  return (
    <p className="agenda-time">
      <Icon name="clock" size={16} />
      <time dateTime={time}>{time}</time>
      <span>· {twelveHour} en Las Vegas</span>
    </p>
  );
}

export function PublishedEvent({ event, surface }: { event: EventView; surface: string }) {
  const card = useColorReveal(surface + '/' + event.id);
  const tickets = ticketLink(event.ticketUrl);
  const arrival = event.kind === 'arrival';
  return (
    <article
      ref={card}
      className={
        'agenda-event ' +
        (arrival ? 'agenda-arrival' : tickets ? 'agenda-ticket' : 'agenda-activity')
      }
    >
      <div className="agenda-art" aria-hidden="true">
        {arrival && <StripArtwork decorative className="arrival-art" />}
        <span className="agenda-reveal-mask" />
      </div>
      <div className="agenda-copy">
        <p className="eyebrow">
          <Icon name={arrival ? 'plane' : tickets ? 'ticket' : 'calendar'} size={17} />
          {arrival ? 'Bienvenida al viaje' : tickets ? 'Pase de entrada' : 'Actividad publicada'}
        </p>
        <h3>{event.title}</h3>
        <time className="agenda-event-date" dateTime={event.date}>
          {fullDate(event.date)}
        </time>
        {event.time ? (
          <EventTime time={event.time} />
        ) : (
          <p className="agenda-time">
            <Icon name="clock" size={16} />
            Hora por confirmar
          </p>
        )}
        {event.place && (
          <p className="agenda-detail">
            <Icon name="pin" size={16} />
            {event.place}
          </p>
        )}
        {event.dress && (
          <p className="agenda-detail">
            <Icon name="hanger" size={16} />
            {event.dress}
          </p>
        )}
        {event.description && <p className="agenda-description">{event.description}</p>}
      </div>
      {tickets && (
        <div className="agenda-admission">
          <Icon name="ticket" size={35} />
          <a className="button dark" href={tickets} target="_blank" rel="noopener noreferrer">
            Ver boletos <span className="sr-only">(se abre en otra pestaña)</span>
            <span aria-hidden="true">↗</span>
          </a>
        </div>
      )}
    </article>
  );
}

const weekdays = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const weeks = monthWeeks(days[0]);
const dayHeading = new Intl.DateTimeFormat('es-ES', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});
function headingFor(date: string) {
  return dayHeading.format(new Date(date + 'T12:00:00Z'));
}

export function CalendarDays({ events, plans = {} }: { events: EventView[]; plans?: DayPlans }) {
  const [selected, setSelected] = useState(initialCalendarDay);
  const entries = agendaFor(events, selected);
  const plan = plans[selected];
  return (
    <div className="calendar-layout">
      <table className="month-grid">
        <caption>
          Marzo <span>2027</span>
        </caption>
        <thead>
          <tr>
            {weekdays.map((name) => (
              <th scope="col" key={name}>
                <abbr title={name}>{name.slice(0, 3)}</abbr>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week, n) => (
            <tr key={n}>
              {week.map((date, index) => (
                <td key={date ?? index}>
                  {date &&
                    (days.includes(date) ? (
                      <button
                        className="travel-day"
                        type="button"
                        aria-label={headingFor(date)}
                        aria-pressed={selected === date}
                        aria-controls="selected-agenda"
                        onClick={() => setSelected(date)}
                      >
                        {Number(date.slice(-2))}
                      </button>
                    ) : (
                      <span>{Number(date.slice(-2))}</span>
                    ))}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <section className="selected-agenda" id="selected-agenda" aria-labelledby="selected-day-name">
        <h2 id="selected-day-name" aria-live="polite">
          <time dateTime={selected}>{headingFor(selected)}</time>
        </h2>
        {plan?.clue && (
          <aside className="day-clue">
            <Icon name="star" size={22} />
            <div>
              <h3>Pista del día</h3>
              <p>{plan.clue}</p>
            </div>
          </aside>
        )}
        <div className="agenda-entries" key={selected}>
          {entries.map((event) =>
            event.status === 'visible' ? (
              <PublishedEvent key={event.id} event={event} surface="calendar" />
            ) : (
              <EventCard key={event.id} event={event} />
            ),
          )}
          {(plan?.morePlans || !entries.length) && (
            <div className="agenda-sealed">
              <span className="agenda-lock">
                <Icon name="lock" size={20} />
              </span>
              <p>
                {plan?.morePlans
                  ? 'Hay más planes para este día. Los iremos revelando.'
                  : 'Aún por revelar'}
              </p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
