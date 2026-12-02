import { days } from './trip.ts';
import { vegasDate, type EventView } from './selectors.ts';

export type DayPlan = { clue: string; morePlans: boolean };
export type DayPlans = Partial<Record<string, DayPlan>>;

export function initialCalendarDay(now = new Date()) {
  const today = vegasDate(now);
  if (days.includes(today)) return today;
  return today < days[0] ? days[0] : days[days.length - 1];
}

export function monthWeeks(firstTripDay: string) {
  const month = firstTripDay.slice(0, 7);
  const first = new Date(month + '-01T12:00:00Z');
  const count = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  const offset = (first.getUTCDay() + 6) % 7;
  return Array.from({ length: Math.ceil((offset + count) / 7) }, (_, week) =>
    Array.from({ length: 7 }, (_, weekday) => {
      const day = week * 7 + weekday - offset + 1;
      return day > 0 && day <= count ? month + '-' + String(day).padStart(2, '0') : null;
    }),
  );
}

export function agendaFor(events: EventView[], date: string) {
  // Items awaiting a time follow confirmed appointments. Only audience projections reach this view.
  return events
    .filter((event) => event.date === date && event.status !== 'hidden')
    .sort(
      (a, b) => (a.time || '24:00').localeCompare(b.time || '24:00') || a.id.localeCompare(b.id),
    );
}
