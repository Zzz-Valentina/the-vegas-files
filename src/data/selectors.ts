import type { EventField, Role, TripEvent } from './trip.ts';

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
  return Math.max(0, Math.round((Date.parse('2027-03-25') - Date.parse(vegasDate(now))) / dayMs));
}
export function shortDate(date: string, weekday = false) {
  return new Intl.DateTimeFormat('es-ES', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
    ...(weekday ? ({ weekday: 'short' } as const) : {}),
  }).format(new Date(date + 'T12:00:00Z'));
}
// The trip takes place entirely during Pacific daylight time (UTC−07:00).
export function nextPublic<T extends EventView>(events: T[], now = new Date()) {
  return events
    .filter(
      (e) =>
        e.status === 'visible' && Date.parse(e.date + 'T' + e.time + ':00-07:00') >= now.getTime(),
    )
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))[0];
}
export type EventView = { id: string; date: string; status: TripEvent['status'] } & Partial<
  Record<EventField, string>
>;
export function eventView(event: TripEvent, role: Role): EventView | null {
  if (role === 'novia' && event.status !== 'visible') return null;
  const result: EventView = { id: event.id, date: event.date, status: event.status };
  const keys: EventField[] = ['time', 'title', 'dress', 'description', 'place'];
  keys.forEach((key) => {
    if (event.status === 'visible' || (event.status === 'partial' && event.fields.includes(key)))
      result[key] = event[key];
  });
  return result;
}
