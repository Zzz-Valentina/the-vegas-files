import { createContext, useContext, useState } from 'react';
import type { ReactNode } from 'react';
import { useMatch } from 'react-router-dom';
import { GuestContext } from './GuestContext';
import { useDemoLedger } from '../ledger/demo';
import { eventView } from './selectors';
import {
  initialPeople,
  flights,
  initialEvents,
  initialNotices,
  seedChecks,
  type Role,
  type PassStatus,
  type Audience,
  type TripEvent,
} from './trip';

function useDemoState() {
  const ledger = useDemoLedger();
  const match = useMatch('/demo/:role/*');
  const role: Role =
    match?.params.role === 'administradora' || match?.params.role === 'novia'
      ? match.params.role
      : 'invitada';
  const [people, setPeople] = useState(initialPeople);
  const [events, setEvents] = useState(initialEvents);
  const [brideEvents, setBrideEvents] = useState(initialEvents);
  const [notices, setNotices] = useState(initialNotices);
  const [byPerson, setByPerson] = useState<Record<string, string[]>>({});
  const candidate = people.find((p) => p.role === role && p.status === 'approved');
  const person = candidate ?? initialPeople.find((p) => p.role === role)!;
  function rename(name: string) {
    const value = name.trim();
    if (value && value.length <= 70)
      setPeople((previous) =>
        previous.map((p) => (p.id === person.id ? { ...p, name: value } : p)),
      );
  }
  const checked = byPerson[person.id] ?? seedChecks;
  function toggleTask(id: string) {
    setByPerson((previous) => {
      const current = previous[person.id] ?? seedChecks;
      return {
        ...previous,
        [person.id]: current.includes(id)
          ? current.filter((item) => item !== id)
          : [...current, id],
      };
    });
  }
  function updateEvent(
    id: string,
    change: Partial<Pick<TripEvent, 'fields' | 'status'>>,
    audience: Audience,
  ) {
    const save = audience === 'novia' ? setBrideEvents : setEvents;
    save((previous) =>
      previous.map((event) => (event.id === id ? { ...event, ...change } : event)),
    );
  }
  function updatePass(id: string, status: PassStatus, role: Audience) {
    setPeople((previous) =>
      previous.map((p) =>
        p.id === id && p.role !== 'administradora' ? { ...p, status, role } : p,
      ),
    );
  }
  function announce(title: string, body: string, audience?: Audience) {
    setNotices((previous) => [{ id: crypto.randomUUID(), title, body, audience }, ...previous]);
  }
  return {
    ledger,
    role,
    person,
    people,
    events,
    notices,
    checked,
    toggleTask,
    updateEvent,
    updatePass,
    hasPass: !!candidate,
    rename,
    brideEvents,
    announce,
  };
}
const Context = createContext<ReturnType<typeof useDemoState> | null>(null);
export function DemoProvider({ children }: { children: ReactNode }) {
  const state = useDemoState();
  const views = (state.role === 'novia' ? state.brideEvents : state.events).flatMap((event) => {
    const view = eventView(event, state.role);
    return view ? [{ ...view, forBride: event.forBride }] : [];
  });
  return (
    <Context.Provider value={state}>
      <GuestContext.Provider
        value={{
          ...state,
          base: '/demo/' + state.role,
          hotel: {
            name: 'Hotel Cielo',
            address: '18 Avenida Solana · Distrito del Strip',
            reception: 'Lobby principal · Extensión 100',
            contact: 'Iris Mar · Organiza el viaje',
          },
          welcome:
            state.role === 'novia'
              ? {
                  clueTitle: 'Haz sitio para algo rosa.',
                  clue: 'Un pañuelo, unos pendientes, tu labial favorito… Elige un pequeño detalle para nuestro primer brindis.',
                  letterTitle: 'Una carta para Alma',
                  letter:
                    'Alma, esta vez te toca dejar que nosotras hagamos los planes. Guarda un hueco en la maleta para las historias que vas a traer de vuelta.',
                  signature: 'Con cariño, tus ocho compañeras de viaje.',
                }
              : undefined,
          events: views,
          notices: state.notices.filter((n) => !n.audience || n.audience === state.role),
          myFlights: {
            llegada: flights.llegada[state.person.group],
            salida: flights.salida[state.person.group],
          },
        }}
      >
        {children}
      </GuestContext.Provider>
    </Context.Provider>
  );
}
export function useDemo() {
  const context = useContext(Context);
  if (!context) throw new Error('Falta DemoProvider');
  return context;
}
