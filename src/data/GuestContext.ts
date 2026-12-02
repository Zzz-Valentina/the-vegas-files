import { createContext, useContext } from 'react';
import type { Flight, Leg, Notice, Role } from './trip';
import type { EventView } from './selectors';
import type { DayPlans } from './calendar';
export interface Hotel {
  name: string;
  address: string;
  reception: string;
  contact: string;
}
export interface BrideWelcome {
  clueTitle: string;
  clue: string;
  letterTitle: string;
  letter: string;
  signature: string;
}
export interface GuestData {
  role: Role;
  person: { id: string; name: string };
  base: string;
  preview?: boolean;
  events: (EventView & { forBride?: boolean })[];
  dayPlans?: DayPlans;
  notices: Notice[];
  myFlights: Partial<Record<Leg, Flight>>;
  hotel?: Hotel;
  welcome?: BrideWelcome;
  rename?: (name: string) => void;
  saveFlight?: (leg: Leg, next: Flight, previous?: Flight) => Promise<void>;
  checked: string[];
  toggleTask?: (id: string) => void;
  packingStatus?: string;
  savingTasks?: string[];
}
export const GuestContext = createContext<GuestData | null>(null);
export function useGuest() {
  const data = useContext(GuestContext);
  if (!data) throw new Error('Falta el pase del viaje.');
  return data;
}
