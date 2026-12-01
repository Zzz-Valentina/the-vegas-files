import { useEffect, useState, type ReactNode } from 'react';
import { GuestContext, type Hotel, type BrideWelcome } from '../data/GuestContext';
import type { EventView } from '../data/selectors';
import type { Notice } from '../data/trip';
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

export function PrivateGuest({ account, children }: { account: Account; children: ReactNode }) {
  const [events, setEvents] = useState<EventView[]>([]);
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
    const audience = account.role as Audience;
    const stops = [
      watchEvents(audience, setEvents, fail),
      watchNotices(audience, setNotices, fail),
      watchFlights(account.id, setFlights, fail),
      watchPacking(account.id, setChecked, fail),
      watchHotel(setHotel, fail),
      ...(account.role === 'novia' ? [watchWelcome(setWelcome, fail)] : []),
    ];
    return () => stops.forEach((stop) => stop());
  }, [account.id, account.role]);
  const displayed = new Set(checked);
  for (const [id, value] of Object.entries(pending)) {
    if (value) displayed.add(id);
    else displayed.delete(id);
  }
  async function toggleTask(id: string) {
    if (Object.hasOwn(pending, id)) return;
    const desired = !displayed.has(id);
    setPending((previous) => ({ ...previous, [id]: desired }));
    setPackingStatus('Guardando la maleta…');
    try {
      await setPacked(account.id, id, desired);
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
        person: account,
        role: account.role,
        base: '/viaje',
        checked: [...displayed],
        notices,
        hotel,
        welcome: account.role === 'novia' ? welcome : undefined,
        saveFlight: (leg, next, previous) => saveFlight(account.id, leg, next, previous),
        events: events.map((e) => ({ ...e, forBride: account.role === 'novia' })),
        myFlights: Object.fromEntries(flights.map((f) => [f.leg, f.flight])),
        toggleTask,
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
