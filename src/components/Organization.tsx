import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from './Icon';
import { Title, Empty } from './TripUI';
import { shortDate } from '../data/selectors';
import { type Flight, type Notice, type Role, roleNames } from '../data/trip';
export function OrganizationSummary({
  name,
  base,
  total,
  pendingCount,
  eventCount,
  arrivals,
  notices,
}: {
  name: string;
  base: string;
  total: number;
  pendingCount: number;
  eventCount: number;
  arrivals: Flight[];
  notices: Notice[];
}) {
  return (
    <>
      <Title kicker="Pase de organizadora" title={'Hola, ' + name + '.'}>
        El viaje de tu grupo, desde un solo lugar.
      </Title>
      <div className="admin-stats">
        {[
          [total, 'Invitadas', 'users', '/invitadas'],
          [pendingCount, 'Pendientes', 'clock', '/invitadas?estado=pendientes'],
          [arrivals.length, 'Próximos vuelos de llegada', 'plane', '/vuelos'],
          [eventCount, 'Actividades', 'calendar', '/itinerario'],
        ].map(([value, label, icon, path]) => (
          <Link key={label} to={base + path}>
            <Icon name={String(icon)} />
            <strong>{value}</strong>
            <span>{label}</span>
          </Link>
        ))}
      </div>
      <div className="section-title">
        <h2>Próximas llegadas</h2>
        <Link to={base + '/vuelos'}>Ver vuelos</Link>
      </div>
      <div className="panel">
        {arrivals.length ? (
          arrivals.map((f) => (
            <div className="admin-arrival" key={f.code}>
              <strong>{f.time}</strong>
              <span>
                {f.from} — {f.to}
                <small>
                  {shortDate(f.date)} · {f.code}
                </small>
              </span>
              <span>T{f.terminal}</span>
            </div>
          ))
        ) : (
          <Empty>No hay próximas llegadas programadas.</Empty>
        )}
      </div>
      <div className="section-title">
        <h2>Avisos importantes</h2>
        <Link to={base + '/anuncios'}>Gestionar avisos</Link>
      </div>
      <div className="panel">
        {!notices.length && <Empty>Todavía no hay avisos publicados.</Empty>}
        {notices.slice(0, 3).map((n) => (
          <article className="notice" key={n.id}>
            <h3>{n.title}</h3>
            <p>{n.body}</p>
          </article>
        ))}
      </div>
      <div className="utility-grid">
        <Link className="utility" to={base + '/cuentas'}>
          <Icon name="file" />
          <strong>Cuentas del grupo</strong>
          <Icon name="next" size={16} />
        </Link>
      </div>
    </>
  );
}

export function PersonCard({
  name,
  role,
  status,
  detail,
  children,
}: {
  name: string;
  role: Role;
  status: string;
  detail?: string;
  children: ReactNode;
}) {
  return (
    <article className="person">
      <div className="person-line">
        <span className="avatar">
          {name
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map((s) => s[0])
            .join('')}
        </span>
        <div>
          <h2>{name}</h2>
          <small>{roleNames[role]}</small>
        </div>
        <span className={'status ' + (status === 'Aprobada' ? 'ok' : 'wait')}>{status}</span>
      </div>
      {detail && <p className="account-email">{detail}</p>}
      {children}
    </article>
  );
}
