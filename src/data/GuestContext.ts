import { createContext, useContext } from 'react';
import type { Flight, Leg, Notice, Role } from './trip';
import type { EventView } from './selectors';
export interface GuestData {
  role: Role;
  person: { id: string; name: string };
  base: string;
  events: (EventView & { forBride?: boolean })[];
  notices: Notice[];
  myFlights: Partial<Record<Leg, Flight>>;
  checked: string[];
  toggleTask: (id: string) => void;
  packingStatus?: string;
  savingTasks?: string[];
}
export const GuestContext = createContext<GuestData | null>(null);
export function useGuest() {
  const data = useContext(GuestContext);
  if (!data) throw new Error('Falta el pase del viaje.');
  return data;
}
