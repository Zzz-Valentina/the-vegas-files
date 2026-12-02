import { useEffect, useState, type ReactNode } from 'react';
import { GuestContext, type Hotel, type BrideWelcome } from '../data/GuestContext';
import type { EventView } from '../data/selectors';
import type { DayPlans } from '../data/calendar';
import { watchCalendar } from './calendar';
import { roleNames, type Notice } from '../data/trip';
import { rename, type Account } from './accounts';
import {
  watchEvents,
  watchNotices,
  watchFlights,
  watchPacking,
  watchHotel,
  watchWelcome,
  saveFlight,
  setPacked,
  type GroupFlight,
  type Audience,
} from './travel';

type GuestSource =
  | { account: Account; preview?: never }
  | { account?: Account; preview: { audience: Audience; base: string } };

export function PrivateGuest({
  account,
  preview,
  children,
}: GuestSource & { children: ReactNode }) {
  const audience = preview ? preview.audience : (account.role as Audience);
  const uid = account?.id;
  const [events, setEvents] = useState<EventView[]>([]);
  const [dayPlans, setDayPlans] = useState<DayPlans>({});
  const [notices, setNotices] = useState<Notice[]>([]);
  const [flights, setFlights] = useState<GroupFlight[]>([]);
  const [checked, setChecked] = useState<string[]>([]);
  const [pending, setPending] = useState<Record<string, boolean>>({});
  const [packingStatus, setPackingStatus] = useState('');
  const [error, setError] = useState('');
  const [hotel, setHotel] = useState<Hotel>();
  const [welcome, setWelcome] = useState<BrideWelcome>();
  useEffect(() => {
    const fail = () =>
      setError(
        'No se han podido consultar todos los datos del pase. Revisa la conexión y vuelve a abrirlo.',
      );
    const stops = [
      watchEvents(audience, setEvents, fail),
      watchCalendar('tripDays', setDayPlans, fail),
      watchNotices(audience, setNotices, fail),
      ...(uid ? [watchFlights(uid, setFlights, fail), watchPacking(uid, setChecked, fail)] : []),
      watchHotel(setHotel, fail),
      ...(audience === 'novia' ? [watchWelcome(setWelcome, fail)] : []),
    ];
    return () => stops.forEach((stop) => stop());
  }, [uid, audience]);
  const displayed = new Set(checked);
  for (const [id, value] of Object.entries(pending)) {
    if (value) displayed.add(id);
    else displayed.delete(id);
  }
  async function toggleTask(id: string) {
    if (!uid || preview || Object.hasOwn(pending, id)) return;
    const desired = !displayed.has(id);
    setPending((previous) => ({ ...previous, [id]: desired }));
    setPackingStatus('Guardando la maleta…');
    try {
      await setPacked(uid, id, desired);
      setChecked((previous) =>
        desired ? [...new Set([...previous, id])] : previous.filter((v) => v !== id),
      );
      setPackingStatus('Maleta actualizada.');
    } catch {
      setError('No se pudo guardar el cambio en la maleta.');
      setPackingStatus('');
    } finally {
      setPending((previous) => {
        const next = { ...previous };
        delete next[id];
        return next;
      });
    }
  }
  return (
    <GuestContext.Provider
      value={{
        person: account ?? { id: '', name: roleNames[audience] },
        role: audience,
        base: preview?.base ?? '/viaje',
        preview: !!preview,
        checked: [...displayed],
        notices,
        hotel,
        welcome: audience === 'novia' ? welcome : undefined,
        saveFlight:
          !preview && uid
            ? (leg, next, previous) => saveFlight(uid, leg, next, previous)
            : undefined,
        events: events.map((e) => ({ ...e, forBride: audience === 'novia' })),
        dayPlans,
        myFlights: Object.fromEntries(flights.map((f) => [f.leg, f.flight])),
        toggleTask: preview ? undefined : toggleTask,
        packingStatus,
        savingTasks: Object.keys(pending),
      }}
    >
      {error && (
        <p className="feedback" role="alert">
          {error}
        </p>
      )}
      {children}
    </GuestContext.Provider>
  );
}
export function EditName({ account }: { account: Account }) {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="panel"
      onSubmit={async (e) => {
        e.preventDefault();
        const name = String(new FormData(e.currentTarget).get('name')).trim();
        if (!name) {
          setMessage('Escribe tu nombre.');
          return;
        }
        setBusy(true);
        try {
          await rename(account.id, name);
          setMessage('Nombre guardado.');
        } catch {
          setMessage('No se ha podido guardar el nombre.');
        } finally {
          setBusy(false);
        }
      }}
    >
      <label>
        Nombre del pase
        <input name="name" required maxLength={70} defaultValue={account.name} />
      </label>
      <p>{account.email}</p>
      <button className="button dark" disabled={busy}>
        Guardar nombre
      </button>
      {message && <p role="status">{message}</p>}
    </form>
  );
}
