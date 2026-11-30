import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useDemo } from '../data/DemoProvider';
import { categories, days, flights, roleNames, type Leg } from '../data/trip';
import { daysToTrip, vegasDate, eventView, nextPublic, shortDate } from '../data/selectors';
import { Icon, Spark } from '../components/Icon';
import { DemoPicker, useClock } from '../components/Chrome';
import { Empty, EventCard, FlightDetail, Progress, Title } from '../components/TripUI';

const totalTasks = categories.reduce((total, category) => total + category.items.length, 0);
function BrideLetter() {
  return (
    <details className="letter">
      <summary>
        <span className="circle-icon">
          <Icon name="mail" />
        </span>
        <span>
          <small className="eyebrow">Solo para la novia</small>
          <strong>Una carta para Alma</strong>
        </span>
        <Icon name="down" />
      </summary>
      <div className="letter-body">
        <p>
          Alma, esta vez te toca dejar que nosotras hagamos los planes. Guarda un hueco en la maleta
          para las historias que vas a traer de vuelta.
        </p>
        <em>Con cariño, tus ocho compañeras de viaje.</em>
      </div>
    </details>
  );
}
export function GuestHome() {
  const { person, role, events, checked, notices } = useDemo();
  const base = '/demo/' + role;
  const now = useClock();
  const countdown = daysToTrip(now);
  const next = nextPublic(events, now);
  const flight = flights.llegada[person.group];
  const bride = role === 'novia';
  const firstSurprise = events.find((e) => e.status !== 'visible');
  return (
    <div className="guest-home">
      <div className={'welcome ' + (bride ? 'bride' : '')}>
        <img src={'/art/' + (bride ? 'lounge' : 'desert') + '.webp'} alt="" />
        <div className="welcome-copy">
          <p className="eyebrow">
            <Icon name={bride ? 'heart' : 'ticket'} size={16} />
            {bride ? 'El pase de la novia' : 'Tu pase de invitada'}
          </p>
          <h1>{bride ? 'Vegas es tuya, Alma.' : 'Hola, Luna.'}</h1>
          <p>
            {bride
              ? 'Ocho amigas, una ciudad y un viaje preparado para ti.'
              : 'Tu aventura en Las Vegas empieza aquí.'}
          </p>
          <span className="welcome-date">25 — 29 MARZO 2027</span>
        </div>
        <div className="countdown">
          <strong>{countdown}</strong>
          <span>
            {countdown
              ? 'días para Vegas'
              : vegasDate(now) <= days[4]
                ? '¡Ya en Vegas!'
                : 'viaje finalizado'}
          </span>
        </div>
      </div>
      {bride && <BrideLetter />}
      <div className="section-title">
        <h2>Tu viaje de un vistazo</h2>
        <Spark size={25} />
      </div>
      <div className="summary-grid">
        <Link className="summary-card" to={base + '/vuelos'}>
          <span className="eyebrow">
            <Icon name="plane" />
            Mi vuelo
          </span>
          <strong>
            {flight.from} <span>—</span> {flight.to}
          </strong>
          <p>
            {flight.code} · 25 mar · {flight.time}
          </p>
          <span className="card-link">
            Ver llegada y salida <Icon name="next" size={15} />
          </span>
        </Link>
        <Link className="summary-card lilac" to={base + '/preparativos'}>
          <span className="eyebrow">
            <Icon name="bag" />
            Mi maleta
          </span>
          <h3>Preparativos</h3>
          <Progress done={checked.length} total={totalTasks} />
          <span className="card-link">
            Abrir checklist <Icon name="next" size={15} />
          </span>
        </Link>
      </div>
      <div className="section-title">
        <h2>Próxima actividad</h2>
        <Link to={base + '/itinerario'}>Ver itinerario</Link>
      </div>
      {next ? (
        <div className="next-event">
          <img src={'/art/' + (next.id === 'desert' ? 'desert' : 'lounge') + '.webp'} alt="" />
          <div>
            <span className="eyebrow">
              {shortDate(next.date, true)} · {next.time}
            </span>
            <h3>{next.title}</h3>
            <p>
              <Icon name="pin" size={16} />
              {next.place}
            </p>
          </div>
        </div>
      ) : (
        <Empty>
          El itinerario publicado ha terminado. Puedes volver a consultar los planes del viaje.
        </Empty>
      )}
      <div className="utility-grid">
        <Link className="utility sealed" to={base + '/sorpresas'}>
          <Icon name={bride || !firstSurprise ? 'star' : 'lock'} />
          <span>
            <strong>{bride ? 'Pistas para Alma' : 'Las sorpresas'}</strong>
            <small>
              {bride
                ? 'Abre tu pista personal'
                : firstSurprise
                  ? shortDate(firstSurprise.date) + ' · Archivo por revelar'
                  : 'Todos los archivos están abiertos'}
            </small>
          </span>
          <Icon name="next" size={16} />
        </Link>
        <Link className="utility" to={base + '/informacion'}>
          <Icon name="info" />
          <span>
            <strong>Información importante</strong>
            <small>Hotel, contactos y {notices.length} avisos</small>
          </span>
          <Icon name="next" size={16} />
        </Link>
      </div>
    </div>
  );
}
export function Itinerary() {
  const { events, role } = useDemo();
  const [day, setDay] = useState('');
  const visible = events.map((e) => eventView(e, role)).filter((e) => e !== null);
  return (
    <>
      <Title kicker="Agenda del viaje" title="El itinerario">
        Del 25 al 29 de marzo. Todas las horas corresponden a Las Vegas.
      </Title>
      <div className="filter-bar" aria-label="Filtrar por día">
        {['', ...days].map((d) => (
          <button
            key={d}
            className={day === d ? 'active' : ''}
            aria-pressed={day === d}
            onClick={() => setDay(d)}
          >
            {d ? shortDate(d) : 'Todos'}
          </button>
        ))}
      </div>
      {(day ? [day] : days).map((d) => {
        const matches = visible.filter((e) => e.date === d);
        if (!matches.length && !day) return null;
        return (
          <section className="day-section" key={d}>
            <h2>{shortDate(d, true)}</h2>
            {matches.length ? (
              matches.map((e) => <EventCard key={e.id} event={e} />)
            ) : (
              <Empty>Todavía no hay actividades publicadas para este día.</Empty>
            )}
          </section>
        );
      })}
      {!day && !visible.length && (
        <Empty>La organizadora todavía no ha publicado tu itinerario.</Empty>
      )}
    </>
  );
}
export function Packing() {
  const { checked, toggleTask } = useDemo();
  const [open, setOpen] = useState<string[]>(['Documentación']);
  return (
    <>
      <Title kicker="Antes de despegar" title="Los preparativos">
        Prepara la maleta a tu ritmo. Marca cada artículo cuando esté listo.
      </Title>
      <div className="packing-meter">
        <Icon name="bag" size={30} />
        <Progress done={checked.length} total={totalTasks} />
      </div>
      <div className="category-list">
        {categories.map((category, i) => {
          const expanded = open.includes(category.name);
          return (
            <div className="category" key={category.name}>
              <h2>
                <button
                  className="disclosure"
                  aria-expanded={expanded}
                  aria-controls={'tasks-' + i}
                  onClick={() =>
                    setOpen((previous) =>
                      expanded
                        ? previous.filter((v) => v !== category.name)
                        : [...previous, category.name],
                    )
                  }
                >
                  <Icon name={category.icon} />
                  <span>{category.name}</span>
                  <small>
                    {category.items.filter((_, n) => checked.includes(i + '-' + n)).length}/
                    {category.items.length}
                  </small>
                  <Icon name="down" size={16} />
                </button>
              </h2>
              <div id={'tasks-' + i} hidden={!expanded} className="tasks">
                {category.items.map((item, n) => {
                  const id = i + '-' + n;
                  return (
                    <label className="task" key={id}>
                      <input
                        type="checkbox"
                        checked={checked.includes(id)}
                        onChange={() => toggleTask(id)}
                      />
                      <span>{item}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
export function PersonalFlights() {
  const { person } = useDemo();
  const [leg, setLeg] = useState<Leg>('llegada');
  return (
    <>
      <Title kicker="Tarjeta de embarque" title="Mis vuelos">
        Horarios de llegada y salida en Las Vegas. Datos de demostración.
      </Title>
      <div className="flight-layout">
        <img src="/art/flight.webp" alt="Maleta de viaje ante la pista al anochecer" />
        <section className="panel">
          <div className="segmented">
            {(['llegada', 'salida'] as const).map((l) => (
              <button key={l} aria-pressed={leg === l} onClick={() => setLeg(l)}>
                {l === 'llegada' ? 'Llegada' : 'Salida'}
              </button>
            ))}
          </div>
          <FlightDetail leg={leg} flight={flights[leg][person.group]} />
        </section>
      </div>
    </>
  );
}
export function Surprises() {
  const { events, role } = useDemo();
  const bride = role === 'novia';
  const mysteries = events.filter((e) => e.status !== 'visible');
  const brideReveals = events.filter((e) => e.forBride && e.status === 'visible');
  return (
    <>
      <Title
        kicker={bride ? 'Para la novia' : 'El archivo reservado'}
        title={bride ? 'Tus pistas' : 'Las sorpresas'}
      >
        {bride
          ? 'Pequeños mensajes que tus amigas han dejado para ti.'
          : 'La organizadora decide cuándo se abre cada archivo.'}
      </Title>
      {bride ? (
        <>
          <div className="clue">
            <Spark />
            <span className="eyebrow">Pista de bienvenida</span>
            <h2>Haz sitio para algo rosa.</h2>
            <p>
              Un pañuelo, unos pendientes, tu labial favorito… Elige un pequeño detalle para nuestro
              primer brindis.
            </p>
          </div>
          <BrideLetter />
        </>
      ) : mysteries.length ? (
        mysteries.map((e) => (
          <section key={e.id} className="day-section">
            <h2>{shortDate(e.date, true)}</h2>
            <EventCard event={eventView(e, role)!} />
          </section>
        ))
      ) : (
        <Empty>
          Todos los archivos están abiertos. Encontrarás las actividades en el itinerario.
        </Empty>
      )}
      {bride && (
        <section className="bride-reveals">
          <h2>Revelaciones para Alma</h2>
          {brideReveals.length ? (
            brideReveals.map((e) => (
              <div key={e.id}>
                <p className="eyebrow">{shortDate(e.date, true)}</p>
                <EventCard event={eventView(e, role)!} />
              </div>
            ))
          ) : (
            <Empty>Tus revelaciones aparecerán aquí cuando estén publicadas.</Empty>
          )}
        </section>
      )}
      <Link className="button soft" to={'/demo/' + role + '/itinerario'}>
        Ver itinerario
      </Link>
    </>
  );
}
export function Info() {
  const { notices } = useDemo();
  return (
    <>
      <Title kicker="A mano durante el viaje" title="Información importante">
        Directorio de muestra para coordinar al grupo en Las Vegas.
      </Title>
      <div className="info-columns">
        <section className="panel">
          <p className="eyebrow">
            <Icon name="pin" />
            Alojamiento ficticio
          </p>
          <h2>Hotel Cielo</h2>
          <dl className="facts">
            <div>
              <dt>Ubicación</dt>
              <dd>18 Avenida Solana · Distrito del Strip</dd>
            </div>
            <div>
              <dt>Recepción</dt>
              <dd>Lobby principal · Extensión 100</dd>
            </div>
            <div>
              <dt>Contacto del grupo</dt>
              <dd>Iris Mar · Organiza el viaje</dd>
            </div>
          </dl>
        </section>
        <section className="panel">
          <p className="eyebrow">
            <Icon name="bell" />
            Tablón del viaje
          </p>
          <h2>Avisos</h2>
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
export function Profile() {
  const { person, role } = useDemo();
  return (
    <>
      <Title kicker="Pase personal" title="Mi perfil" />
      <section className="profile-pass">
        <Spark />
        <p className="eyebrow">The Vegas Files</p>
        <h2>{person.name}</h2>
        <span>{roleNames[role]} · Pase de demostración</span>
        <div className="profile-line" />
        <span>LAS VEGAS, NEVADA · MARCH 25–29, 2027</span>
      </section>
      <div className="utility-grid">
        <Link className="utility" to={'/demo/' + role + '/vuelos'}>
          <Icon name="plane" />
          <strong>Mis vuelos</strong>
          <Icon name="next" size={16} />
        </Link>
        <Link className="utility" to={'/demo/' + role + '/informacion'}>
          <Icon name="info" />
          <strong>Hotel y avisos</strong>
          <Icon name="next" size={16} />
        </Link>
      </div>
      <DemoPicker text="Cambiar perfil demo" variant="soft" />
    </>
  );
}
