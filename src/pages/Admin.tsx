import { useState } from 'react';
import { OrganizationSummary, PersonCard } from '../components/Organization';
import { useDemo } from '../data/DemoProvider';
import {
  fieldNames,
  plannedParticipants,
  flights,
  type EventField,
  type Leg,
  type Reveal,
  type Audience,
  type PassStatus,
} from '../data/trip';
import { shortDate } from '../data/selectors';
import { Icon } from '../components/Icon';
import { useClock } from '../components/Chrome';
import { Empty, FlightDetail, Title } from '../components/TripUI';

const base = '/demo/administradora';
const modes: Record<Reveal, string> = {
  visible: 'Publicada',
  partial: 'Parcial',
  hidden: 'Oculta',
};
export function AdminHome() {
  const { people, events, notices } = useDemo();
  const now = useClock();
  const arrivals = flights.llegada.filter(
    (f) => Date.parse(f.date + 'T' + f.time + ':00-07:00') >= now.getTime(),
  );
  return (
    <OrganizationSummary
      base={base}
      name="Iris"
      total={people.length}
      approvedCount={people.filter((p) => p.status === 'approved').length}
      pendingCount={people.filter((p) => p.status === 'pending').length}
      eventCount={events.length}
      arrivals={arrivals}
      notices={notices}
    />
  );
}
export function AdminPeople({ pendingOnly }: { pendingOnly: boolean }) {
  const { people, updatePass } = useDemo();
  const [pending, setPending] = useState(pendingOnly);
  const [feedback, setFeedback] = useState('');
  const list = people.filter((p) => !pending || p.status === 'pending');
  const labels: Record<PassStatus, string> = {
    pending: 'Pendiente',
    approved: 'Aprobada',
    rejected: 'Rechazada',
    disabled: 'Desactivada',
  };
  return (
    <>
      <Title kicker="Panel de organización" title="Invitadas">
        Gestiona los pases de las {plannedParticipants} participantes ficticias.
      </Title>
      <div className="filter-bar">
        {['Todas', 'Pendientes'].map((l, i) => (
          <button
            key={l}
            aria-pressed={i === Number(pending)}
            className={i === Number(pending) ? 'active' : ''}
            onClick={() => setPending(!!i)}
          >
            {l}
          </button>
        ))}
      </div>
      <p className="sr-only" role="status">
        {feedback}
      </p>
      <div className="people-list">
        {list.length ? (
          list.map((p) => (
            <PersonCard key={p.id} name={p.name} role={p.role} status={labels[p.status]}>
              <details className="person-flight">
                <summary>
                  <Icon name="plane" size={16} />
                  Datos de vuelo <Icon name="down" size={15} />
                </summary>
                <div className="person-legs">
                  {(['llegada', 'salida'] as const).map((leg) => (
                    <div key={leg}>
                      <h3>{leg === 'llegada' ? 'Llegada' : 'Salida'}</h3>
                      <FlightDetail leg={leg} flight={flights[leg][p.group]} />
                    </div>
                  ))}
                </div>
              </details>
              {p.status === 'pending' && (
                <button
                  className="button soft"
                  onClick={() => {
                    if (p.role !== 'administradora') updatePass(p.id, 'approved', p.role);
                    setFeedback('Pase aprobado en la demo para ' + p.name);
                  }}
                >
                  <Icon name="check" size={16} />
                  Aprobar pase
                </button>
              )}
              {p.role !== 'administradora' && (
                <details className="person-flight">
                  <summary>Gestionar pase de muestra</summary>
                  <label>
                    Rol del pase
                    <select
                      value={p.role}
                      onChange={(e) => updatePass(p.id, p.status, e.target.value as Audience)}
                    >
                      <option value="invitada">Invitada</option>
                      <option value="novia">Novia</option>
                    </select>
                  </label>
                  <div className="access-links">
                    <button
                      className="button soft"
                      onClick={() => {
                        if (p.role !== 'administradora')
                          updatePass(
                            p.id,
                            p.status === 'approved'
                              ? 'disabled'
                              : p.status === 'pending'
                                ? 'rejected'
                                : 'approved',
                            p.role,
                          );
                      }}
                    >
                      {p.status === 'approved'
                        ? 'Desactivar'
                        : p.status === 'pending'
                          ? 'Rechazar'
                          : 'Reactivar pase'}
                    </button>
                  </div>
                </details>
              )}
            </PersonCard>
          ))
        ) : (
          <Empty>Todas las invitadas tienen su pase aprobado.</Empty>
        )}
      </div>
    </>
  );
}
export function AdminFlights() {
  const { people } = useDemo();
  const [leg, setLeg] = useState<Leg>('llegada');
  const schedule = flights[leg]
    .map((flight, group) => ({ flight, group }))
    .sort((a, b) => (a.flight.date + a.flight.time).localeCompare(b.flight.date + b.flight.time));
  return (
    <>
      <Title kicker="Coordinación de traslados" title="Los vuelos">
        Horarios locales de Las Vegas, agrupados por vuelo.
      </Title>
      <div className="segmented">
        {(['llegada', 'salida'] as const).map((l) => (
          <button key={l} aria-pressed={leg === l} onClick={() => setLeg(l)}>
            {l === 'llegada' ? 'Llegadas' : 'Salidas'}
          </button>
        ))}
      </div>
      <div className="admin-flights">
        {schedule.map(({ flight: f, group }) => (
          <section key={f.code} className="panel">
            <div className="eyebrow">
              <Icon name="plane" />
              {shortDate(f.date, true)} · {f.time}
            </div>
            <h2>
              {f.from} — {f.to}
            </h2>
            <p>
              {f.airline} · {f.code} · Terminal {f.terminal} en LAS
            </p>
            <p>
              <strong>Traslado</strong>
              <br />
              {f.transfer}
            </p>
            <div className="passengers">
              <Icon name="users" size={17} />
              <span>
                {people
                  .filter((p) => p.group === group)
                  .map((p) => p.name)
                  .join(' · ')}
              </span>
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
export function AdminEvents() {
  const { events, brideEvents, updateEvent } = useDemo();
  const [audience, setAudience] = useState<Audience>('invitada');
  return (
    <>
      <Title kicker="Control de revelaciones" title="El itinerario">
        Edita lo que aparece en cada pase. Cambia de perfil para comprobar el resultado.
      </Title>
      <label className="select-label">
        Destinatarias
        <select value={audience} onChange={(e) => setAudience(e.target.value as Audience)}>
          <option value="invitada">Invitadas</option>
          <option value="novia">Novia</option>
        </select>
      </label>
      <div className="admin-events">
        {(audience === 'novia' ? brideEvents : events).map((e) => (
          <article key={e.id} className="panel">
            <p className="eyebrow">
              {shortDate(e.date, true)} · {e.time}
            </p>
            <h2>{e.title}</h2>
            <p>{e.description}</p>
            <p className="meta-row">
              <span>
                <Icon name="pin" size={15} />
                {e.place}
              </span>
              <span>
                <Icon name="hanger" size={15} />
                {e.dress}
              </span>
            </p>
            <label className="select-label">
              Visibilidad
              <select
                value={audience === 'novia' && e.status === 'partial' ? 'hidden' : e.status}
                aria-label={'Visibilidad de ' + e.title}
                onChange={(ev) =>
                  updateEvent(e.id, { status: ev.target.value as Reveal }, audience)
                }
              >
                {Object.entries(modes)
                  .filter(([v]) => audience === 'invitada' || v !== 'partial')
                  .map(([v, name]) => (
                    <option value={v} key={v}>
                      {name}
                    </option>
                  ))}
              </select>
            </label>
            {audience === 'invitada' && e.status === 'partial' && (
              <fieldset className="reveal-fields">
                <legend>Pistas visibles para invitadas</legend>
                <p>El día del plan siempre aparece en el pase de invitada.</p>
                {(Object.keys(fieldNames) as EventField[]).map((field) => (
                  <label key={field}>
                    <input
                      type="checkbox"
                      checked={e.fields.includes(field)}
                      onChange={() =>
                        updateEvent(
                          e.id,
                          {
                            fields: e.fields.includes(field)
                              ? e.fields.filter((f) => f !== field)
                              : [...e.fields, field],
                          },
                          audience,
                        )
                      }
                    />
                    {fieldNames[field]}
                  </label>
                ))}
              </fieldset>
            )}
          </article>
        ))}
      </div>
    </>
  );
}
export function AdminNotices() {
  const { notices, announce } = useDemo();
  const [audience, setAudience] = useState<Audience | 'todas'>('todas');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [message, setMessage] = useState('');
  return (
    <>
      <Title kicker="Tablón del viaje" title="Anuncios">
        Los avisos de prueba aparecen en Información importante de cada perfil.
      </Title>
      <div className="info-columns">
        <form
          className="panel"
          onSubmit={(e) => {
            e.preventDefault();
            if (!title.trim() || !body.trim()) {
              setMessage('Escribe un título y un mensaje antes de añadir el aviso.');
              return;
            }
            announce(title.trim(), body.trim(), audience === 'todas' ? undefined : audience);
            setTitle('');
            setBody('');
            setMessage('Aviso añadido al tablón de la demo.');
          }}
        >
          <h2>Nuevo aviso</h2>
          <label>
            Destinatarias
            <select
              value={audience}
              onChange={(e) => setAudience(e.target.value as typeof audience)}
            >
              <option value="todas">Todo el grupo</option>
              <option value="invitada">Invitadas</option>
              <option value="novia">Novia</option>
            </select>
          </label>
          <label>
            Título
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={90}
              placeholder="Punto de encuentro"
            />
          </label>
          <label>
            Mensaje
            <textarea
              required
              rows={4}
              maxLength={600}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="¿Qué necesita saber el grupo?"
            />
          </label>
          <button className="button dark" type="submit">
            <Icon name="bell" size={17} />
            Añadir aviso local
          </button>
          <div role="status">{message && <p className="feedback">{message}</p>}</div>
        </form>
        <section className="panel">
          <p className="eyebrow">Visibles para el grupo</p>
          <h2>Avisos del viaje</h2>
          {notices.map((n) => (
            <article className="notice" key={n.id}>
              <h3>{n.title}</h3>
              <p>{n.body}</p>
            </article>
          ))}
        </section>
      </div>
    </>
  );
}
