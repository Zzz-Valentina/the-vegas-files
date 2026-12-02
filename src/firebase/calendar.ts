import { collection, doc, onSnapshot, runTransaction } from 'firebase/firestore';
import { firebaseServices } from './client';
import type { DayPlan, DayPlans } from '../data/calendar';
import { days } from '../data/trip';

export function watchCalendar(
  source: 'calendarDrafts' | 'tripDays',
  receive: (days: DayPlans) => void,
  fail: () => void,
) {
  return onSnapshot(
    collection(firebaseServices().db, source),
    { includeMetadataChanges: true },
    (snap) => {
      if (snap.metadata.fromCache || snap.metadata.hasPendingWrites) return;
      const result: DayPlans = {};
      for (const entry of snap.docs) {
        if (!days.includes(entry.id)) continue;
        const { clue, morePlans } = entry.data();
        if (typeof clue === 'string' && typeof morePlans === 'boolean')
          result[entry.id] = { clue, morePlans };
      }
      receive(result);
    },
    fail,
  );
}

export function samePlan(a?: DayPlan, b?: DayPlan) {
  return a?.clue === b?.clue && a?.morePlans === b?.morePlans;
}

export type PlanVersion = { draft?: DayPlan; published?: DayPlan };

export async function saveCalendarDay(
  date: string,
  value: DayPlan,
  expected: PlanVersion,
  publish: boolean,
) {
  if (!days.includes(date)) throw Error('Elige un día del viaje.');
  const db = firebaseServices().db;
  const draft = doc(db, 'calendarDrafts', date);
  const publication = doc(db, 'tripDays', date);
  const next = { clue: value.clue.trim(), morePlans: value.morePlans };
  await runTransaction(db, async (tx) => {
    const [existing, visible] = await Promise.all([tx.get(draft), tx.get(publication)]);
    if (
      !samePlan(existing.data() as DayPlan | undefined, expected.draft) ||
      !samePlan(visible.data() as DayPlan | undefined, expected.published)
    ) {
      throw Error(
        'El día cambió en otro dispositivo. Descarta tu edición para revisar la versión guardada.',
      );
    }
    tx.set(draft, next);
    if (publish) tx.set(publication, next);
  });
}
