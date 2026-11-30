import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useDemo } from '../data/DemoProvider';
import {
  fieldNames,
  flights,
  roleNames,
  type EventField,
  type Leg,
  type Reveal,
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
    <>
      <Title kicker="Pase de organizadora" title="Hola, Iris.">
        El viaje de tu grupo, desde un solo lugar.
      </Title>
      <div className="admin-stats">
        {[
          [people.length, 'Invitadas', 'users', '/invitadas'],
          [
            people.filter((p) => !p.approved).length,
            'Pendientes',
            'clock',
            '/invitadas?estado=pendientes',
          ],
          [arrivals.length, 'Próximos vuelos de llegada', 'plane', '/vuelos'],
          [events.length, 'Actividades', 'calendar', '/itinerario'],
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
          <Empty>Han terminado las llegadas programadas.</Empty>
        )}
      </div>
      <div className="section-title">
        <h2>Avisos importantes</h2>
        <Link to={base + '/anuncios'}>Gestionar avisos</Link>
      </div>
      <div className="panel">
        {notices.slice(0, 3).map((n) => (
          <article className="notice" key={n.id}>
            <h3>{n.title}</h3>
            <p>{n.body}</p>
          </article>
        ))}
      </div>
    </>
  );
}
export function AdminPeople({ pendingOnly }: { pendingOnly: boolean }) {
  const { people, approve } = useDemo();
  const [pending, setPending] = useState(pendingOnly);
  const [feedback, setFeedback] = useState('');
  const list = people.filter((p) => !pending || !p.approved);
  return (
    <>
      <Title kicker="Panel de organización" title="Invitadas">
        Gestiona los pases de las nueve participantes ficticias.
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
            <article className="person" key={p.id}>
              <div className="person-line">
                <span className="avatar">
                  {p.name
                    .split(' ')
                    .map((s) => s[0])
                    .join('')}
                </span>
                <div>
                  <h2>{p.name}</h2>
                  <small>{roleNames[p.role]}</small>
                </div>
                <span className={'status ' + (p.approved ? 'ok' : 'wait')}>
                  {p.approved ? 'Aprobada' : 'Pendiente'}
                </span>
              </div>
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
              {!p.approved && (
                <button
                  className="button soft"
                  onClick={() => {
                    approve(p.id);
                    setFeedback('Pase aprobado en la demo para ' + p.name);
                  }}
                >
                  <Icon name="check" size={16} />
                  Aprobar pase
                </button>
              )}
            </article>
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
  const { events, updateEvent } = useDemo();
  return (
    <>
      <Title kicker="Control de revelaciones" title="El itinerario">
        Edita lo que aparece en cada pase. Cambia de perfil para comprobar el resultado.
      </Title>
      <div className="admin-events">
        {events.map((e) => (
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
                value={e.status}
                aria-label={'Visibilidad de ' + e.title}
                onChange={(ev) => updateEvent(e.id, { status: ev.target.value as Reveal })}
              >
                {Object.entries(modes).map(([v, name]) => (
                  <option value={v} key={v}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            {e.status === 'partial' && (
              <fieldset className="reveal-fields">
                <legend>Pistas visibles para invitadas</legend>
                <p>El día del plan siempre aparece en el pase de invitada.</p>
                {(Object.keys(fieldNames) as EventField[]).map((field) => (
                  <label key={field}>
                    <input
                      type="checkbox"
                      checked={e.fields.includes(field)}
                      onChange={() =>
                        updateEvent(e.id, {
                          fields: e.fields.includes(field)
                            ? e.fields.filter((f) => f !== field)
                            : [...e.fields, field],
                        })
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
            announce(title.trim(), body.trim());
            setTitle('');
            setBody('');
            setMessage('Aviso añadido al tablón de la demo.');
          }}
        >
          <h2>Nuevo aviso</h2>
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
