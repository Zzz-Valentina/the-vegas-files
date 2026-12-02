import { useEffect, useRef } from 'react';
import { art } from '../data/assets';
import { days } from '../data/trip';
import { fullDate, ticketLink, type EventView } from '../data/selectors';
import { Icon } from './Icon';
import { EventCard } from './TripUI';
import '../styles/calendar.css';

const revealed = new Set<string>();

function useColorReveal(key: string) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const card = ref.current;
    if (
      !card ||
      revealed.has(key) ||
      !('IntersectionObserver' in window) ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return;
    card.dataset.reveal = 'waiting';
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      revealed.add(key);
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
        {arrival && <img src={art('strip-sunset.webp')} alt="" />}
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
        {event.time && <EventTime time={event.time} />}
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

const weekday = new Intl.DateTimeFormat('es-ES', { weekday: 'long', timeZone: 'UTC' });

export function CalendarDays({ events }: { events: EventView[] }) {
  return (
    <div className="agenda-days">
      {days.map((date) => {
        const entries = events.filter((event) => event.date === date && event.status !== 'hidden');
        return (
          <section className="agenda-day" key={date} aria-labelledby={'day-' + date}>
            <h2 className="agenda-day-date" id={'day-' + date}>
              <time dateTime={date}>
                <span>{weekday.format(new Date(date + 'T12:00:00Z'))}</span>
                <strong>{date.slice(-2)}</strong>
                <span>marzo</span>
              </time>
            </h2>
            <div className="agenda-entries">
              {entries.length ? (
                entries.map((event) =>
                  event.status === 'visible' ? (
                    <PublishedEvent key={event.id} event={event} surface="calendar" />
                  ) : (
                    <EventCard key={event.id} event={event} />
                  ),
                )
              ) : (
                <div className="agenda-sealed">
                  <span className="agenda-lock">
                    <Icon name="lock" size={20} />
                  </span>
                  <p>Aún por revelar</p>
                </div>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
