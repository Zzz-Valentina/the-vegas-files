import { useEffect, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { OrganizationSummary, PersonCard } from '../components/Organization';
import { PrivateLedgerPage } from '../ledger/PrivateLedgerPage';
import { Icon } from '../components/Icon';
import CalendarEditor from '../components/CalendarEditor';
import { TravelEditor, FlightEditor, type TextField } from '../components/TravelEditor';
import type { Hotel } from '../data/GuestContext';
import { Empty, Title, FlightDetail } from '../components/TripUI';
import { useClock } from '../components/Chrome';
import { shortDate, type EventView } from '../data/selectors';
import { fieldNames, type EventField, type Notice, type Leg } from '../data/trip';
import { decide, statusNames, watchRoster, type Account, type Status } from '../firebase/accounts';
import {
  watchEvents,
  watchNotices,
  watchFlights,
  saveNotice,
  removeNotice,
  announceGroup,
  watchHotel,
  saveHotel,
  saveFlight,
  saveOriginal,
  archiveOriginal,
  originalDraft,
  type NoticeFields,
  type PublishedNotice,
  type EventDraft,
  type OriginalEvent,
  publish,
  eventFields,
  type Audience,
  type GroupFlight,
} from '../firebase/travel';

const originalFields: TextField<EventDraft>[] = [
  { name: 'title', label: 'Nombre de la actividad', required: true, limit: 120 },
  {
    name: 'date',
    label: 'Día del viaje',
    type: 'date',
    min: '2027-03-25',
    max: '2027-03-29',
    required: true,
  },
  { name: 'time', label: 'Hora', type: 'time' },
  { name: 'place', label: 'Lugar', limit: 160 },
  { name: 'dress', label: 'Vestimenta', limit: 160 },
  { name: 'description', label: 'Descripción', type: 'textarea', limit: 1200 },
  { name: 'ticketUrl', label: 'Enlace a los boletos', type: 'url', limit: 2048 },
  { name: 'internalNotes', label: 'Notas de organización', type: 'textarea', limit: 1200 },
];
const hotelFields: TextField<Hotel>[] = [
  { name: 'name', label: 'Nombre del hotel', required: true, limit: 120 },
  { name: 'address', label: 'Dirección', required: true, limit: 240 },
  { name: 'reception', label: 'Recepción', limit: 240 },
  { name: 'contact', label: 'Contacto del grupo', limit: 240 },
];
const noticeFields: TextField<NoticeFields>[] = [
  { name: 'title', label: 'Título', required: true, limit: 90 },
  { name: 'body', label: 'Mensaje', type: 'textarea', required: true, limit: 600 },
];
function RemoveButton({ action, label }: { action: () => Promise<void>; label: string }) {
  const [confirm, setConfirm] = useState(false);
  const { busy, save, feedback } = useSave();
  return (
    <div className="access-links">
      {confirm ? (
        <>
          <button
            className="button soft"
            disabled={busy}
            onClick={() =>
              void save(async () => {
                await action();
                setConfirm(false);
              }, 'Cambio guardado.')
            }
          >
            {'Confirmar · ' + label}
          </button>
          <button className="button soft" disabled={busy} onClick={() => setConfirm(false)}>
            Cancelar
          </button>
        </>
      ) : (
        <button className="button soft" onClick={() => setConfirm(true)}>
          {label}
        </button>
      )}
      {feedback}
    </div>
  );
}

function AudienceSelect({ value, change }: { value: Audience; change: (v: Audience) => void }) {
  return (
    <label>
      Destinatarias
      <select value={value} onChange={(e) => change(e.target.value as Audience)}>
        <option value="invitada">Invitadas</option>
        <option value="novia">Novia</option>
      </select>
    </label>
  );
}
function useSave() {
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState('');
  async function save(change: () => Promise<unknown>, success: string) {
    setBusy(true);
    setMessage('');
    try {
      await change();
      setMessage(success);
    } catch (e) {
      setMessage(
        e instanceof Error && !('code' in e)
          ? e.message
          : 'No se pudo guardar el cambio. Revisa la conexión y tu permiso de organización.',
      );
    } finally {
      setBusy(false);
    }
  }
  return {
    busy,
    save,
    feedback: message && (
      <p className="feedback" role="status">
        {message}
      </p>
    ),
  };
}
function AccountCard({ person, flights }: { person: Account; flights: GroupFlight[] }) {
  const [role, setRole] = useState<Audience>(person.role === 'novia' ? 'novia' : 'invitada');
  const { busy, save, feedback } = useSave();
  const change = (status: Exclude<Status, 'pending'>) =>
    void save(() => decide(person, role, status), 'Cambio guardado.');
  return (
    <PersonCard
      name={person.name}
      role={person.role}
      status={statusNames[person.status]}
      detail={person.email}
    >
      <details className="person-flight">
        <summary>
          <Icon name="plane" size={16} />
          Datos de vuelo <Icon name="down" size={15} />
        </summary>
        {flights.length ? (
          flights.map((f) => <FlightDetail key={f.leg} flight={f.flight} leg={f.leg} />)
        ) : (
          <Empty>Todavía no tiene vuelos asignados.</Empty>
        )}
      </details>
      {person.role !== 'administradora' && (
        <>
          <label>
            Rol del pase
            <select value={role} onChange={(e) => setRole(e.target.value as Audience)}>
              <option value="invitada">Invitada</option>
              <option value="novia">Novia</option>
            </select>
          </label>
          <div className="access-links">
            <button
              className="button soft"
              disabled={busy || (person.status === 'approved' && role === person.role)}
              onClick={() => change('approved')}
            >
              <Icon name="check" size={16} />
              {person.status === 'approved'
                ? 'Guardar rol'
                : person.status === 'pending'
                  ? 'Aprobar pase'
                  : 'Reactivar pase'}
            </button>
            {person.status === 'pending' && (
              <button className="button soft" disabled={busy} onClick={() => change('rejected')}>
                Rechazar
              </button>
            )}
            {person.status === 'approved' && (
              <button className="button soft" disabled={busy} onClick={() => change('disabled')}>
                Desactivar
              </button>
            )}
          </div>
        </>
      )}
      {feedback}
    </PersonCard>
  );
}
function Publication({
  event,
  current,
  audience,
}: {
  event: OriginalEvent;
  current?: EventView;
  audience: Audience;
}) {
  const [mode, setMode] = useState<'hidden' | 'partial' | 'visible'>(current?.status ?? 'hidden');
  const [fields, setFields] = useState<EventField[]>(
    eventFields.filter((f) => current?.[f] !== undefined),
  );
  const { save, busy, feedback } = useSave();
  return (
    <article className="panel">
      <p className="eyebrow">{shortDate(event.date, true)} · Original privado</p>
      <h2>{event.title}</h2>
      <p>{current?.status === 'visible' ? 'Publicada' : current?.status === 'partial' ? 'Publicación parcial' : 'Oculta'} para {audience === 'novia' ? 'la novia' : 'las invitadas'}.</p>
      {event.time && <p>{event.time} · hora de Las Vegas</p>}
      {event.description && <p>{event.description}</p>}
      {event.internalNotes && <p className="note">Notas de organización · {event.internalNotes}</p>}
      <TravelEditor
        title="Editar original"
        fields={originalFields}
        value={originalDraft(event)}
        onSave={(next) => saveOriginal(next, event)}
        note="Los cambios en el original se publican al guardar la visibilidad para cada público."
      />
      <label className="select-label">
        Visibilidad
        <select
          aria-label={'Visibilidad de ' + event.title}
          value={mode}
          onChange={(e) => setMode(e.target.value as typeof mode)}
        >
          <option value="hidden">Oculta</option>
          {audience === 'invitada' && <option value="partial">Parcial</option>}
          <option value="visible">Publicada</option>
        </select>
      </label>
      {mode === 'partial' && (
        <fieldset className="reveal-fields">
          <legend>Campos que se publicarán junto al día</legend>
          {eventFields.map((f) => (
            <label key={f}>
              <input
                type="checkbox"
                checked={fields.includes(f)}
                onChange={() =>
                  setFields((old) => (old.includes(f) ? old.filter((v) => v !== f) : [...old, f]))
                }
              />
              {fieldNames[f]}
            </label>
          ))}
        </fieldset>
      )}
      <div className="access-links">
        <button
          disabled={busy}
          className="button soft"
          onClick={() =>
            void save(
              () => publish(audience, event, mode, fields, current),
              'Visibilidad guardada para este público.',
            )
          }
        >
          Guardar visibilidad
        </button>
      </div>
      {feedback}
      <RemoveButton
        label="Retirar actividad y publicaciones"
        action={() => archiveOriginal(event)}
      />
    </article>
  );
}
function NoticeEditor({
  audience,
  change,
  notices,
}: {
  audience: Audience;
  change: (v: Audience) => void;
  notices: Notice[];
}) {
  const { save, busy, feedback } = useSave();
  const [group, setGroup] = useState(false);
  return (
    <>
      <Title kicker="Tablón del viaje" title="Avisos">
        Elige quién recibirá el aviso.
      </Title>
      <div className="info-columns">
        <form
          className="panel"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget,
              values = new FormData(form);
            const title = String(values.get('title')).trim(),
              body = String(values.get('body')).trim();
            if (!title || !body) {
              form.reportValidity();
              return;
            }
            void save(async () => {
              if (group) await announceGroup({ title, body });
              else await saveNotice(audience, { title, body });
              form.reset();
            }, 'Aviso publicado.');
          }}
        >
          <h2>Nuevo aviso</h2>
          <AudienceSelect value={audience} change={change} />
          <label>
            <input type="checkbox" checked={group} onChange={(e) => setGroup(e.target.checked)} />
            Enviar también al otro público
          </label>
          <label>
            Título
            <input required maxLength={90} name="title" pattern=".*\S.*" />
          </label>
          <label>
            Mensaje
            <textarea
              required
              rows={4}
              maxLength={600}
              name="body"
              onChange={(e) =>
                e.currentTarget.setCustomValidity(e.target.value.trim() ? '' : 'Escribe el aviso.')
              }
            />
          </label>
          <button className="button dark" disabled={busy}>
            Publicar aviso
          </button>
          {feedback}
        </form>
        <section className="panel">
          <p className="eyebrow">{audience === 'novia' ? 'Para la novia' : 'Para las invitadas'}</p>
          <h2>Avisos del viaje</h2>
          {notices.length ? (
            notices.map((n) => (
              <article className="notice" key={n.id}>
                <h3>{n.title}</h3>
                <p>{n.body}</p>
                <TravelEditor
                  title="Editar aviso"
                  fields={noticeFields}
                  value={{ title: n.title, body: n.body }}
                  onSave={(next) => saveNotice(audience, next, n)}
                />
                <RemoveButton label="Retirar aviso" action={() => removeNotice(audience, n)} />
              </article>
            ))
          ) : (
            <Empty>Todavía no hay avisos para este público.</Empty>
          )}
        </section>
      </div>
    </>
  );
}
export function PrivateAdmin({ account, section }: { account: Account; section?: string }) {
  const [people, setPeople] = useState<Account[]>([]),
    [originals, setOriginals] = useState<EventView[]>([]);
  const [guestEvents, setGuestEvents] = useState<EventView[]>([]),
    [brideEvents, setBrideEvents] = useState<EventView[]>([]);
  const [guestNotes, setGuestNotes] = useState<PublishedNotice[]>([]),
    [brideNotes, setBrideNotes] = useState<PublishedNotice[]>([]);
  const [flights, setFlights] = useState<GroupFlight[]>([]),
    [error, setError] = useState('');
  const [params, setParams] = useSearchParams();
  const [hotel, setHotel] = useState<Hotel>();
  const [selectedUid, setSelectedUid] = useState('');
  const pending = params.get('estado') === 'pendientes';
  const [audience, setAudience] = useState<Audience>('invitada'),
    [leg, setLeg] = useState<Leg>('llegada');
  const now = useClock();
  useEffect(() => {
    const fail = () =>
      setError('No se ha podido actualizar el panel. Comprueba tu conexión y tus permisos.');
    const stops = [
      watchRoster(setPeople, fail),
      watchFlights(null, setFlights, fail),
      watchEvents('originals', setOriginals, fail),
      watchEvents('invitada', setGuestEvents, fail),
      watchEvents('novia', setBrideEvents, fail),
      watchNotices('invitada', setGuestNotes, fail),
      watchNotices('novia', setBrideNotes, fail),
      watchHotel(setHotel, fail),
    ];
    return () => stops.forEach((stop) => stop());
  }, []);
  const notices = audience === 'invitada' ? guestNotes : brideNotes;
  const publications = audience === 'invitada' ? guestEvents : brideEvents;
  const schedule = flights
    .filter((f) => f.leg === leg)
    .sort((a, b) => (a.flight.date + a.flight.time).localeCompare(b.flight.date + b.flight.time));
  let content: ReactNode;
  switch (section) {
    case 'cuentas':
      content = <PrivateLedgerPage account={account} people={people} />;
      break;
    case 'invitadas': {
      const shown = people.filter((p) => !pending || p.status === 'pending');
      content = (
        <>
          <Title kicker="Panel de organización" title="Invitadas">
            Gestiona las solicitudes y los pases del grupo.
          </Title>
          <div className="filter-bar">
            {['Todas', 'Pendientes'].map((l, i) => (
              <button
                key={l}
                className={pending === !!i ? 'active' : ''}
                aria-pressed={pending === !!i}
                onClick={() => setParams(i ? { estado: 'pendientes' } : {})}
              >
                {l}
              </button>
            ))}
          </div>
          <div className="people-list">
            {shown.length ? (
              shown.map((p) => (
                <AccountCard
                  key={p.id + p.role + p.status}
                  person={p}
                  flights={flights.filter((f) => f.uid === p.id)}
                />
              ))
            ) : (
              <Empty>No hay solicitudes pendientes.</Empty>
            )}
          </div>
        </>
      );
      break;
    }
    case 'itinerario':
      content = (
        <>
          <Title kicker="Control de revelaciones" title="El itinerario">
            La publicación crea una copia con los campos que elijas para cada público.
          </Title>
          <CalendarEditor />
          <AudienceSelect value={audience} change={setAudience} />
          <TravelEditor
            title="Crear actividad"
            fields={originalFields}
            onSave={(next) => saveOriginal(next)}
            note="La actividad empieza en el archivo de organización. Después podrás elegir qué publicar."
          />
          <div className="admin-events">
            {originals.length ? (
              originals.map((event) => (
                <Publication
                  key={
                    audience +
                    event.id +
                    JSON.stringify(publications.find((e) => e.id === event.id))
                  }
                  event={event}
                  current={publications.find((e) => e.id === event.id)}
                  audience={audience}
                />
              ))
            ) : (
              <Empty>Todavía no hay actividades en el archivo de organización.</Empty>
            )}
          </div>
        </>
      );
      break;
    case 'anuncios':
      content = <NoticeEditor notices={notices} audience={audience} change={setAudience} />;
      break;
    case 'informacion':
      content = (
        <>
          <Title kicker="Panel de organización" title="Información del viaje">Alojamiento y contactos del grupo.</Title>
          <section className="panel">
            <h2>{hotel?.name || 'Alojamiento'}</h2>
            {hotel?.address && <p>{hotel.address}</p>}
            {hotel?.reception && <p>Recepción · {hotel.reception}</p>}
            {hotel?.contact && <p>Contacto del grupo · {hotel.contact}</p>}
            <TravelEditor
              title="Editar alojamiento y contacto"
              fields={hotelFields}
              value={hotel}
              onSave={saveHotel}
            />
          </section>
        </>
      );
      break;
    case 'vuelos':
      content = (
        <>
          <Title kicker="Coordinación de traslados" title="Los vuelos">
            Horarios locales de Las Vegas.
          </Title>
          <div className="segmented">
            {(['llegada', 'salida'] as const).map((l) => (
              <button key={l} aria-pressed={l === leg} onClick={() => setLeg(l)}>
                {l === 'llegada' ? 'Llegadas' : 'Salidas'}
              </button>
            ))}
          </div>
          <div className="admin-flights">
            <section className="panel">
              <label>
                Pase para gestionar vuelo
                <select value={selectedUid} onChange={(e) => setSelectedUid(e.target.value)}>
                  <option value="">Selecciona un pase</option>
                  {people
                    .filter((p) => p.status === 'approved')
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                </select>
              </label>
              {people.some((p) => p.id === selectedUid && p.status === 'approved') && (
                <FlightEditor
                  key={selectedUid + leg}
                  leg={leg}
                  flight={flights.find((f) => f.uid === selectedUid && f.leg === leg)?.flight}
                  onSave={(next, prev) => saveFlight(selectedUid, leg, next, prev)}
                />
              )}
            </section>
            {schedule.length ? (
              schedule.map((f) => (
                <section className="panel" key={f.uid}>
                  <h2>{people.find((p) => p.id === f.uid)?.name}</h2>
                  <FlightDetail flight={f.flight} leg={leg} />
                </section>
              ))
            ) : (
              <Empty>Todavía no hay vuelos asignados.</Empty>
            )}
          </div>
        </>
      );
      break;
    default: {
      const arrivals = flights
        .filter(
          (f) =>
            f.leg === 'llegada' &&
            Date.parse(f.flight.date + 'T' + f.flight.time + ':00-07:00') >= now.getTime(),
        )
        .map(({ uid, flight }) => ({
          ...flight,
          arrivalId: flight.code ? flight.date + '/' + flight.code : uid,
          travelerName: flight.code ? undefined : people.find((person) => person.id === uid)?.name,
        }))
        .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
      const unique = [...new Map(arrivals.map((f) => [f.arrivalId, f])).values()];
      content = (
        <OrganizationSummary
          base="/viaje"
          name={account.name}
          total={people.length}
          approvedCount={people.filter((p) => p.status === 'approved').length}
          pendingCount={people.filter((p) => p.status === 'pending').length}
          eventCount={originals.length}
          arrivals={unique}
          notices={[...new Map([...guestNotes, ...brideNotes].map((n) => [n.id, n])).values()].sort(
            (a, b) => b.publishedAt - a.publishedAt,
          )}
        />
      );
    }
  }
  return (
    <>
      {error && (
        <p className="feedback" role="alert">
          {error}
        </p>
      )}
      {content}
    </>
  );
}
