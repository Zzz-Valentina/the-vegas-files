import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from './Icon';
import { Title, Empty } from './TripUI';
import { shortDate } from '../data/selectors';
import { art } from '../data/assets';
import { type Flight, type Notice, type Role, roleNames, plannedParticipants } from '../data/trip';
export function OrganizationSummary({
  name,
  base,
  total,
  approvedCount,
  pendingCount,
  eventCount,
  arrivals,
  notices,
}: {
  name: string;
  base: string;
  total: number;
  approvedCount: number;
  pendingCount: number;
  eventCount: number;
  arrivals: (Flight & { arrivalId?: string; travelerName?: string })[];
  notices: Notice[];
}) {
  return (
    <>
      <div className="org-welcome">
        <img src={art('desert.webp')} alt="" />
        <Title kicker="Pase de organizadora" title={'Hola, ' + name}>
          25–29 de marzo de 2027 · {plannedParticipants} participantes previstas
        </Title>
      </div>
      <div className="admin-stats">
        {[
          [total, 'Pases registrados', 'users', '/invitadas'],
          [pendingCount, 'Solicitudes pendientes', 'clock', '/invitadas?estado=pendientes'],
          [arrivals.length, 'Próximos vuelos de llegada', 'plane', '/vuelos'],
          [eventCount, 'Actividades', 'calendar', '/itinerario'],
        ].map(([value, label, icon, path]) => (
          <Link key={label} to={base + path}>
            <Icon name={String(icon)} />
            <strong>{value}</strong>
            <span>{label}</span>
            {path === '/invitadas' && <small>{approvedCount} con aprobación</small>}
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
            <div className="admin-arrival" key={f.arrivalId ?? f.code}>
              <strong>{f.time}</strong>
              <span>
                {f.travelerName || (f.from && f.to ? f.from + ' — ' + f.to : 'Llegada a Las Vegas')}
                <small>
                  {shortDate(f.date)} · hora local de Las Vegas{f.code && ' · ' + f.code}
                </small>
              </span>
              {f.terminal && <span>T{f.terminal}</span>}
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
