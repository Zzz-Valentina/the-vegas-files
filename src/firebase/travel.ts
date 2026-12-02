import {
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  setDoc,
  writeBatch,
  type DocumentReference,
  type Query,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import type { EventField, Flight, Leg, Notice } from '../data/trip';
import type { EventView } from '../data/selectors';
import { ticketLink, zone } from '../data/selectors';
import type { BrideWelcome, Hotel } from '../data/GuestContext';
import { firebaseServices } from './client';
export type Audience = 'invitada' | 'novia';
export type GroupFlight = { uid: string; leg: Leg; flight: Flight };
export const eventFields: EventField[] = ['time', 'title', 'place', 'dress', 'description', 'ticketUrl'];
export type EventDraft = Record<'date' | EventField | 'internalNotes', string>;
export type OriginalEvent = EventView & { internalNotes?: string };
export type PublishedNotice = Notice & { publishedAt: number };
const stale =
  'El contenido ha cambiado. Cierra el formulario y vuelve a abrirlo para revisar la última versión.';

function listen<T>(
  query: Query,
  convert: (snap: QueryDocumentSnapshot) => T,
  receive: (data: T[]) => void,
  fail: () => void,
) {
  return onSnapshot(
    query,
    { includeMetadataChanges: true },
    (snap) => {
      if (snap.metadata.fromCache) {
        receive([]);
        return;
      }
      if (snap.metadata.hasPendingWrites) return;
      try {
        receive(snap.docs.map(convert));
      } catch {
        receive([]);
        fail();
      }
    },
    () => {
      receive([]);
      fail();
    },
  );
}
function eventFrom(snap: QueryDocumentSnapshot): EventView {
  const d = snap.data();
  if (typeof d.date !== 'string' || !/^2027-03-2[5-9]$/.test(d.date))
    throw new Error('Fecha inválida.');
  const result: EventView = {
    id: snap.id,
    date: d.date,
    status: d.status === 'partial' ? 'partial' : 'visible',
  };
  for (const field of eventFields) if (typeof d[field] === 'string') result[field] = d[field];
  if (d.kind === 'arrival') result.kind = 'arrival';
  if (d.timeZone === zone) result.timeZone = zone;
  return result;
}
function flightFrom(snap: QueryDocumentSnapshot): GroupFlight {
  const d = snap.data();
  for (const field of ['code', 'airline', 'from', 'to', 'terminal', 'transfer']) {
    if (field in d && typeof d[field] !== 'string') throw new Error('Campo de vuelo inválido.');
  }
  if (
    !['llegada', 'salida'].includes(snap.id) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(d.date) ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(d.time) ||
    !Number.isFinite(Date.parse(d.date))
  )
    throw new Error('Vuelo inválido.');
  return { uid: snap.ref.parent.parent!.id, leg: snap.id as Leg, flight: d as Flight };
}
export function watchEvents(
  audience: Audience | 'originals',
  receive: (v: EventView[]) => void,
  fail: () => void,
) {
  const db = firebaseServices().db;
  return listen(
    audience === 'originals'
      ? collection(db, 'secretEvents')
      : collection(db, 'published', audience, 'events'),
    (s) =>
      audience === 'originals'
        ? { ...eventFrom(s), internalNotes: s.get('internalNotes') ?? '' }
        : eventFrom(s),
    (events) =>
      receive(
        events.sort((a, b) => (a.date + (a.time ?? '')).localeCompare(b.date + (b.time ?? ''))),
      ),
    fail,
  );
}
export function watchNotices(
  audience: Audience,
  receive: (v: PublishedNotice[]) => void,
  fail: () => void,
) {
  return listen(
    collection(firebaseServices().db, 'published', audience, 'notices'),
    (s) => ({
      id: s.id,
      title: String(s.get('title')),
      body: String(s.get('body')),
      publishedAt: s.get('createdAt')?.toMillis() ?? 0,
    }),
    (notices) => receive(notices.sort((a, b) => b.publishedAt - a.publishedAt)),
    fail,
  );
}
export function watchFlights(
  uid: string | null,
  receive: (v: GroupFlight[]) => void,
  fail: () => void,
) {
  const db = firebaseServices().db;
  return listen(
    uid ? collection(db, 'travelers', uid, 'flights') : collectionGroup(db, 'flights'),
    flightFrom,
    receive,
    fail,
  );
}
export function watchPacking(uid: string, receive: (v: string[]) => void, fail: () => void) {
  return listen(
    collection(firebaseServices().db, 'packing', uid, 'items'),
    (s) => s.id,
    receive,
    fail,
  );
}
export function setPacked(uid: string, id: string, value: boolean) {
  const target = doc(firebaseServices().db, 'packing', uid, 'items', id);
  return value ? setDoc(target, { checked: true }) : deleteDoc(target);
}
function hotelRef() {
  return doc(firebaseServices().db, 'tripInfo', 'hotel');
}
function welcomeRef() {
  return doc(firebaseServices().db, 'published', 'novia', 'welcome', 'message');
}
function singleton<T>(
  ref: DocumentReference,
  receive: (v: T | undefined) => void,
  fail: () => void,
) {
  return onSnapshot(
    ref,
    { includeMetadataChanges: true },
    (snap) => {
      if (snap.metadata.fromCache) {
        receive(undefined);
        return;
      }
      if (!snap.metadata.hasPendingWrites) receive(snap.exists() ? (snap.data() as T) : undefined);
    },
    () => {
      receive(undefined);
      fail();
    },
  );
}
export const watchHotel = (receive: (v: Hotel | undefined) => void, fail: () => void) =>
  singleton(hotelRef(), receive, fail);
export const watchWelcome = (receive: (v: BrideWelcome | undefined) => void, fail: () => void) =>
  singleton(welcomeRef(), receive, fail);

// Keep an open editor from silently replacing a change saved on another device.
async function saveVersion<T extends object>(
  ref: DocumentReference,
  next: T,
  previous: T | undefined,
) {
  await runTransaction(firebaseServices().db, async (tx) => {
    const snapshot = await tx.get(ref);
    if (
      snapshot.exists() !== !!previous ||
      (previous && Object.entries(previous).some(([k, v]) => (snapshot.get(k) ?? '') !== v))
    )
      throw Error(stale);
    tx.set(ref, { ...next }, { merge: true });
  });
}
export const saveHotel = (next: Hotel, prev?: Hotel) => saveVersion(hotelRef(), next, prev);
export const saveFlight = (uid: string, leg: Leg, next: Flight, prev?: Flight) =>
  saveVersion(
    doc(firebaseServices().db, 'travelers', uid, 'flights', leg),
    { date: next.date, time: next.time, code: next.code ?? '' },
    prev && { date: prev.date, time: prev.time, code: prev.code ?? '' },
  );
export function originalDraft(event: OriginalEvent): EventDraft {
  return {
    date: event.date,
    time: event.time ?? '',
    title: event.title ?? '',
    place: event.place ?? '',
    dress: event.dress ?? '',
    description: event.description ?? '',
    ticketUrl: event.ticketUrl ?? '',
    internalNotes: event.internalNotes ?? '',
  };
}
export function saveOriginal(next: EventDraft, original?: OriginalEvent) {
  if (next.ticketUrl && !ticketLink(next.ticketUrl)) throw Error('Usa un enlace HTTPS válido para los boletos.');
  const originals = collection(firebaseServices().db, 'secretEvents');
  const updated = { ...next, timeZone: zone };
  return saveVersion(
    original ? doc(originals, original.id) : doc(originals),
    updated,
    original ? originalDraft(original) : undefined,
  );
}
export function archiveOriginal(event: OriginalEvent) {
  const db = firebaseServices().db,
    ref = doc(db, 'secretEvents', event.id);
  return runTransaction(db, async (tx) => {
    const snapshot = await tx.get(ref);
    if (!snapshot.exists()) return;
    if (Object.entries(originalDraft(event)).some(([k, v]) => (snapshot.get(k) ?? '') !== v))
      throw Error(stale);
    for (const audience of ['invitada', 'novia'])
      tx.delete(doc(db, 'published', audience, 'events', event.id));
    tx.delete(ref);
  });
}
export type NoticeFields = Pick<Notice, 'title' | 'body'>;
export function announceGroup(next: NoticeFields) {
  const db = firebaseServices().db;
  const first = doc(collection(db, 'published', 'invitada', 'notices'));
  const batch = writeBatch(db);
  const contents = { ...next, createdAt: serverTimestamp() };
  batch.set(first, contents);
  batch.set(doc(db, 'published', 'novia', 'notices', first.id), contents);
  return batch.commit();
}
export function saveNotice(audience: Audience, next: NoticeFields, previous?: Notice) {
  const notices = collection(firebaseServices().db, 'published', audience, 'notices');
  if (!previous) return setDoc(doc(notices), { ...next, createdAt: serverTimestamp() });
  return saveVersion(doc(notices, previous.id), next, {
    title: previous.title,
    body: previous.body,
  });
}
export function removeNotice(audience: Audience, previous: Notice) {
  const ref = doc(firebaseServices().db, 'published', audience, 'notices', previous.id);
  return runTransaction(firebaseServices().db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    if (snap.get('title') !== previous.title || snap.get('body') !== previous.body)
      throw Error(stale);
    tx.delete(ref);
  });
}
// Replace each publication as a whole so deselected fields disappear from the document.
export function publish(
  audience: Audience,
  event: OriginalEvent,
  mode: EventView['status'],
  fields: EventField[],
  current?: EventView,
) {
  const db = firebaseServices().db;
  const target = doc(db, 'published', audience, 'events', event.id);
  return runTransaction(db, async (tx) => {
    const original = await tx.get(doc(db, 'secretEvents', event.id));
    const published = await tx.get(target);
    if (
      !original.exists() ||
      Object.entries(originalDraft(event)).some(([k, v]) => (original.get(k) ?? '') !== v)
    )
      throw Error(stale);
    if (
      published.exists() !== !!current ||
      (current &&
        ['date', 'status', 'kind', 'timeZone', ...eventFields].some(
          (k) => published.get(k) !== current[k as keyof EventView],
        ))
    )
      throw Error(stale);
    if (mode === 'hidden') {
      if (published.exists()) tx.delete(target);
      return;
    }
    const selected: Record<string, string> = {
      date: event.date,
      status: mode,
    };
    for (const field of mode === 'visible' ? eventFields : fields) {
      const value = original.get(field) ?? '';
      if (value || (field !== 'time' && field !== 'ticketUrl')) selected[field] = value;
    }
    if (selected.time && original.get('timeZone') === zone) selected.timeZone = zone;
    if (selected.status === 'visible' && original.get('kind') === 'arrival') selected.kind = 'arrival';
    tx.set(target, selected);
  });
}
