import type { ReactNode } from 'react';
import { Icon } from './Icon';
import { type EventView, shortDate, ticketLink } from '../data/selectors';
import { type Flight } from '../data/trip';

export function Title({
  kicker,
  title,
  children,
}: {
  kicker: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="page-title">
      <p className="eyebrow">
        <span className="tiny-rule" />
        {kicker}
      </p>
      <h1>{title}</h1>
      {children && <p>{children}</p>}
    </div>
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="empty">
      <Icon name="compass" size={27} />
      <p>{children}</p>
    </div>
  );
}
export function Progress({ done, total }: { done: number; total: number }) {
  return (
    <div className="progress">
      <div>
        <strong>
          {done} de {total} listos
        </strong>
        <span>{Math.round((done / total) * 100)} %</span>
      </div>
      <progress value={done} max={total} aria-label="Progreso de preparativos" />
    </div>
  );
}
export function EventCard({ event }: { event: EventView }) {
  const locked = event.status !== 'visible';
  const tickets = ticketLink(event.ticketUrl);
  return (
    <article className={'event-card ' + (locked ? 'mystery' : '')}>
      <span className={'event-icon ' + (locked ? 'violet' : 'pink')}>
        <Icon name={locked ? 'lock' : 'calendar'} size={22} />
      </span>
      <div className="event-content">
        <span className="eyebrow">
          {locked
            ? event.status === 'partial'
              ? 'Pista disponible'
              : 'Archivo cerrado'
            : 'Actividad publicada'}
        </span>
        <h3>{event.title ?? 'Una sorpresa por descubrir'}</h3>
        {event.status === 'partial' && !event.time && <p>Horario por revelar</p>}
        {(event.time || event.place) && (
          <div className="meta-row">
            {event.time && (
              <span>
                <Icon name="clock" size={15} />
                {event.time} · hora de Las Vegas
              </span>
            )}
            {event.place && (
              <span>
                <Icon name="pin" size={15} />
                {event.place}
              </span>
            )}
          </div>
        )}
        {event.description && <p>{event.description}</p>}
        {tickets && <a className="button dark" href={tickets} target="_blank" rel="noopener noreferrer">Ver boletos</a>}
        {event.dress && (
          <p className="dress">
            <Icon name="hanger" size={17} />
            {event.dress}
          </p>
        )}
        {event.status === 'hidden' && <p>La organizadora abrirá este archivo durante el viaje.</p>}
      </div>
    </article>
  );
}
export function FlightDetail({ flight, leg }: { flight: Flight; leg: 'llegada' | 'salida' }) {
  return (
    <div className="flight-detail">
      {flight.from && flight.to && <div className="flight-route">
        <strong>{flight.from}</strong>
        <span>
          <Icon name="plane" size={21} />
        </span>
        <strong>{flight.to}</strong>
      </div>}
      {(flight.airline || flight.code) && <p>{[flight.airline, flight.code].filter(Boolean).join(' · ')}</p>}
      <dl className="facts">
        <div>
          <dt>{leg === 'llegada' ? 'Aterrizaje en LAS' : 'Despegue de LAS'}</dt>
          <dd>
            {shortDate(flight.date)} · {flight.time} (hora local de Las Vegas)
          </dd>
        </div>
        {flight.terminal && <div>
          <dt>Terminal en LAS</dt>
          <dd>{flight.terminal}</dd>
        </div>}
        {flight.transfer && <div>
          <dt>Traslado</dt>
          <dd>{flight.transfer}</dd>
        </div>}
      </dl>
    </div>
  );
}
