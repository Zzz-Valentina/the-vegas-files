import { art } from '../data/assets';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useGuest } from '../data/GuestContext';
import { demoEnabled } from '../data/environment';
import { FlightEditor } from '../components/TravelEditor';
import { categories, days, roleNames, type Leg } from '../data/trip';
import { daysToTrip, vegasDate, nextPublic, shortDate } from '../data/selectors';
import { Icon, Spark } from '../components/Icon';
import { DemoPicker, useClock } from '../components/Chrome';
import { Empty, EventCard, FlightDetail, Progress, Title } from '../components/TripUI';

const totalTasks = categories.reduce((total, category) => total + category.items.length, 0);
function BrideLetter() {
  const { welcome } = useGuest();
  if (!welcome?.letter) return null;
  return (
    <details className="letter">
      <summary>
        <span className="circle-icon">
          <Icon name="mail" />
        </span>
        <span>
          <small className="eyebrow">Solo para la novia</small>
          <strong>{welcome.letterTitle || 'Una carta para ti'}</strong>
        </span>
        <Icon name="down" />
      </summary>
      <div className="letter-body">
        <p>{welcome.letter}</p>
        {welcome.signature && <em>{welcome.signature}</em>}
      </div>
    </details>
  );
}
export function GuestHome() {
  const { person, role, events, checked, notices, base, myFlights } = useGuest();
  const name = person.name.split(' ')[0];
  const now = useClock();
  const countdown = daysToTrip(now);
  const next = nextPublic(events, now);
  const flight = myFlights.llegada;
  const bride = role === 'novia';
  const firstSurprise = events.find((e) => e.status !== 'visible');
  return (
    <div className="guest-home">
      <div className={'welcome ' + (bride ? 'bride' : '')}>
        <img src={art((bride ? 'lounge' : 'desert') + '.webp')} alt="" />
        <div className="welcome-copy">
          <p className="eyebrow">
            <Icon name={bride ? 'heart' : 'ticket'} size={16} />
            {bride ? 'El pase de la novia' : 'Tu pase de invitada'}
          </p>
          <h1>{bride ? 'Vegas es tuya, ' + name + '.' : 'Hola, ' + name + '.'}</h1>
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
          {flight ? (
            <>
              <strong>
                {flight.from} <span>—</span> {flight.to}
              </strong>
              <p>
                {flight.code} · {shortDate(flight.date)} · {flight.time}
              </p>
            </>
          ) : (
            <strong>Pendiente de asignar</strong>
          )}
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
          <img src={art((next.id === 'desert' ? 'desert' : 'lounge') + '.webp')} alt="" />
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
        <Empty>Todavía no hay una próxima actividad publicada.</Empty>
      )}
      <div className="utility-grid">
        <Link className="utility sealed" to={base + '/sorpresas'}>
          <Icon name={bride || !firstSurprise ? 'star' : 'lock'} />
          <span>
            <strong>{bride ? 'Pistas para ' + name : 'Las sorpresas'}</strong>
            <small>
              {bride
                ? 'Abre tu pista personal'
                : firstSurprise
                  ? shortDate(firstSurprise.date) + ' · Archivo por revelar'
                  : 'Consulta tus revelaciones'}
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
  const { events: visible } = useGuest();
  const [day, setDay] = useState('');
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
  const { checked, toggleTask, packingStatus, savingTasks } = useGuest();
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
        {packingStatus && (
          <span className="sr-only" role="status">
            {packingStatus}
          </span>
        )}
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
                        disabled={savingTasks?.includes(id)}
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
  const { myFlights, saveFlight } = useGuest();
  const [leg, setLeg] = useState<Leg>('llegada');
  return (
    <>
      <Title kicker="Tarjeta de embarque" title="Mis vuelos">
        Horarios de llegada y salida en Las Vegas.{demoEnabled && ' Datos de demostración.'}
      </Title>
      <div className="flight-layout">
        <img src={art('flight.webp')} alt="Maleta de viaje ante la pista al anochecer" />
        <section className="panel">
          <div className="segmented">
            {(['llegada', 'salida'] as const).map((l) => (
              <button key={l} aria-pressed={leg === l} onClick={() => setLeg(l)}>
                {l === 'llegada' ? 'Llegada' : 'Salida'}
              </button>
            ))}
          </div>
          {myFlights[leg] ? (
            <FlightDetail leg={leg} flight={myFlights[leg]} />
          ) : (
            <Empty>Tu vuelo aparecerá aquí cuando esté asignado.</Empty>
          )}
          {saveFlight && (
            <FlightEditor
              key={leg}
              flight={myFlights[leg]}
              onSave={(next, prev) => saveFlight(leg, next, prev)}
            />
          )}
        </section>
      </div>
    </>
  );
}
export function Surprises() {
  const { events, role, base, person, welcome } = useGuest();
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
          {welcome?.clue && (
            <div className="clue">
              <Spark />
              <span className="eyebrow">Pista de bienvenida</span>
              <h2>{welcome.clueTitle || 'Tu pista'}</h2>
              <p>{welcome.clue}</p>
            </div>
          )}
          <BrideLetter />
        </>
      ) : mysteries.length ? (
        mysteries.map((e) => (
          <section key={e.id} className="day-section">
            <h2>{shortDate(e.date, true)}</h2>
            <EventCard event={e} />
          </section>
        ))
      ) : (
        <Empty>Aquí aparecerán las pistas que publique la organizadora.</Empty>
      )}
      {bride && (
        <section className="bride-reveals">
          <h2>Revelaciones para {person.name.split(' ')[0]}</h2>
          {brideReveals.length ? (
            brideReveals.map((e) => (
              <div key={e.id}>
                <p className="eyebrow">{shortDate(e.date, true)}</p>
                <EventCard event={e} />
              </div>
            ))
          ) : (
            <Empty>Tus revelaciones aparecerán aquí cuando estén publicadas.</Empty>
          )}
        </section>
      )}
      <Link className="button soft" to={base + '/itinerario'}>
        Ver itinerario
      </Link>
    </>
  );
}
export function Info() {
  const { notices, hotel } = useGuest();
  return (
    <>
      <Title kicker="A mano durante el viaje" title="Información importante">
        {demoEnabled
          ? 'Directorio de muestra para coordinar al grupo en Las Vegas.'
          : 'Directorio del grupo en Las Vegas.'}
      </Title>
      <div className="info-columns">
        <section className="panel">
          <p className="eyebrow">
            <Icon name="pin" />
            {demoEnabled ? 'Alojamiento ficticio' : 'Alojamiento'}
          </p>
          {hotel ? (
            <>
              <h2>{hotel.name}</h2>
              <dl className="facts">
                <div>
                  <dt>Ubicación</dt>
                  <dd>{hotel.address}</dd>
                </div>
                <div>
                  <dt>Recepción</dt>
                  <dd>{hotel.reception || 'Pendiente'}</dd>
                </div>
                <div>
                  <dt>Contacto del grupo</dt>
                  <dd>{hotel.contact || 'Pendiente'}</dd>
                </div>
              </dl>
            </>
          ) : (
            <Empty>La organizadora aún no ha publicado el alojamiento.</Empty>
          )}
        </section>
        <section className="panel">
          <p className="eyebrow">
            <Icon name="bell" />
            Tablón del viaje
          </p>
          <h2>Avisos</h2>
          {!notices.length && <Empty>Todavía no hay avisos publicados para ti.</Empty>}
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
export function Profile({ children }: { children?: ReactNode } = {}) {
  const { person, role, base, rename } = useGuest();
  const [message, setMessage] = useState('');
  return (
    <>
      <Title kicker="Pase personal" title="Mi perfil" />
      <section className="profile-pass">
        <Spark />
        <p className="eyebrow">The Vegas Files</p>
        <h2>{person.name}</h2>
        <span>
          {roleNames[role]} · {demoEnabled ? 'Pase de demostración' : 'Pase aprobado'}
        </span>
        <div className="profile-line" />
        <span>LAS VEGAS, NEVADA · MARCH 25–29, 2027</span>
      </section>
      <div className="utility-grid">
        <Link className="utility" to={base + '/vuelos'}>
          <Icon name="plane" />
          <strong>Mis vuelos</strong>
          <Icon name="next" size={16} />
        </Link>
        <Link className="utility" to={base + '/informacion'}>
          <Icon name="info" />
          <strong>Hotel y avisos</strong>
          <Icon name="next" size={16} />
        </Link>
      </div>
      <div className="utility-grid">
        <Link className="utility" to={base + '/cuentas'}>
          <Icon name="file" />
          <strong>Mis cuentas</strong>
          <Icon name="next" size={16} />
        </Link>
      </div>
      {demoEnabled && rename && (
        <form
          className="panel"
          onSubmit={(e) => {
            e.preventDefault();
            const name = String(new FormData(e.currentTarget).get('name') ?? '').trim();
            if (!name) {
              setMessage('Escribe un nombre ficticio.');
              return;
            }
            rename(name);
            setMessage('Nombre actualizado en esta demo.');
          }}
        >
          <label>
            Nombre ficticio del pase
            <input name="name" required maxLength={70} defaultValue={person.name} />
          </label>
          <button className="button soft" type="submit">
            Guardar nombre
          </button>
          {message && <p role="status">{message}</p>}
        </form>
      )}
      {children}
      <DemoPicker text="Cambiar perfil demo" variant="soft" />
    </>
  );
}
