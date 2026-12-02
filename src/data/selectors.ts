import type { EventField, Role, TripEvent } from './trip.ts';
import { days } from './trip.ts';

export const zone = 'America/Los_Angeles';
const dayMs = 86_400_000;
export function vegasDate(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const part = (key: string) => parts.find((p) => p.type === key)?.value;
  return [part('year'), part('month'), part('day')].join('-');
}
export function daysToTrip(now = new Date()) {
  return Math.max(0, Math.round((Date.parse(days[0]) - Date.parse(vegasDate(now))) / dayMs));
}
export function shortDate(date: string, weekday = false) {
  return new Intl.DateTimeFormat('es-ES', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
    ...(weekday ? ({ weekday: 'short' } as const) : {}),
  }).format(new Date(date + 'T12:00:00Z'));
}
export function fullDate(date: string) {
  return new Intl.DateTimeFormat('es-ES', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(date + 'T12:00:00Z'));
}
export function ticketLink(value?: string) {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && !url.username && !url.password) return url.href;
  } catch {
    /* An incomplete link cannot be opened. */
  }
  return undefined;
}
export function nextPublic<T extends EventView>(events: T[], now = new Date()) {
  const published = events.filter((event) => event.status === 'visible');
  const today = vegasDate(now);
  if (today < days[0]) return published.find((event) => event.kind === 'arrival');
  const localTime = new Intl.DateTimeFormat('en-GB', {
    timeZone: zone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(now);
  // An event without a confirmed time is still current throughout its local day.
  return published
    .filter((e) => e.date > today || (e.date === today && (!e.time || e.time >= localTime)))
    .sort((a, b) => (a.date + (a.time || '24:00')).localeCompare(b.date + (b.time || '24:00')))[0];
}
export type EventView = {
  id: string;
  date: string;
  status: TripEvent['status'];
  kind?: 'arrival';
  timeZone?: typeof zone;
} & Partial<Record<EventField, string>>;
export function eventView(event: TripEvent, role: Role): EventView | null {
  if (role === 'novia' && event.status !== 'visible') return null;
  const result: EventView = { id: event.id, date: event.date, status: event.status };
  if (event.status === 'visible' && event.kind) result.kind = event.kind;
  const keys: EventField[] = ['time', 'title', 'dress', 'description', 'place', 'ticketUrl'];
  keys.forEach((key) => {
    if (
      event[key] !== undefined &&
      (event.status === 'visible' || (event.status === 'partial' && event.fields.includes(key)))
    )
      result[key] = event[key];
  });
  return result;
}
