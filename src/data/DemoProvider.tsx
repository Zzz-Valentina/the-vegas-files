import { createContext, useContext, useState } from 'react';
import type { ReactNode } from 'react';
import { useMatch } from 'react-router-dom';
import {
  initialPeople,
  initialEvents,
  initialNotices,
  seedChecks,
  type Role,
  type TripEvent,
} from './trip';

export const demoEnabled =
  import.meta.env.VITE_DEMO_MODE === 'true' ||
  (import.meta.env.DEV && import.meta.env.VITE_DEMO_MODE !== 'false');
function useDemoState() {
  const match = useMatch('/demo/:role/*');
  const role: Role =
    match?.params.role === 'administradora' || match?.params.role === 'novia'
      ? match.params.role
      : 'invitada';
  const [people, setPeople] = useState(initialPeople);
  const [events, setEvents] = useState(initialEvents);
  const [notices, setNotices] = useState(initialNotices);
  const [byPerson, setByPerson] = useState<Record<string, string[]>>({});
  const person = people.find((p) => p.role === role)!;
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
  function updateEvent(id: string, change: Partial<Pick<TripEvent, 'fields' | 'status'>>) {
    setEvents((previous) =>
      previous.map((event) => (event.id === id ? { ...event, ...change } : event)),
    );
  }
  function approve(id: string) {
    setPeople((previous) => previous.map((p) => (p.id === id ? { ...p, approved: true } : p)));
  }
  function announce(title: string, body: string) {
    setNotices((previous) => [{ id: String(Date.now()), title, body }, ...previous]);
  }
  return {
    role,
    person,
    people,
    events,
    notices,
    checked,
    toggleTask,
    updateEvent,
    approve,
    announce,
  };
}
const Context = createContext<ReturnType<typeof useDemoState> | null>(null);
export function DemoProvider({ children }: { children: ReactNode }) {
  const state = useDemoState();
  return <Context.Provider value={state}>{children}</Context.Provider>;
}
export function useDemo() {
  const context = useContext(Context);
  if (!context) throw new Error('Falta DemoProvider');
  return context;
}
