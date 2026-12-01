import {
  collection,
  collectionGroup,
  doc,
  onSnapshot,
  runTransaction,
  type QuerySnapshot,
} from 'firebase/firestore';
import { firebaseServices } from './client';
import {
  applyEntry,
  makeRecords,
  type Entry,
  type Expense,
  type LedgerRecord,
} from '../ledger/model';
const recordRef = (owner: string, id: string) =>
  doc(firebaseServices().db, 'ledgers', owner, 'tripCharges', id);
export function watchCharges(
  owner: string | null,
  receive: (records: LedgerRecord[] | null) => void,
  fail: () => void,
) {
  const db = firebaseServices().db;
  return onSnapshot(
    owner ? collection(db, 'ledgers', owner, 'tripCharges') : collectionGroup(db, 'tripCharges'),
    { includeMetadataChanges: true },
    (snap) => {
      if (snap.metadata.fromCache) {
        receive(null);
        return;
      }
      if (snap.metadata.hasPendingWrites) return;
      try {
        receive(
          snap.docs.map((d) => {
            const entries = d.get('entries') as Entry[];
            if (!Array.isArray(entries) || entries[0]?.kind !== 'charge')
              throw Error('Cargo inválido.');
            return { id: d.id, owner: d.ref.parent.parent!.id, entries };
          }),
        );
      } catch {
        receive(null);
        fail();
      }
    },
    () => {
      receive(null);
      fail();
    },
  );
}
export function watchLedgerNotes(
  receive: (notes: Record<string, string>) => void,
  fail: () => void,
) {
  return onSnapshot(
    collection(firebaseServices().db, 'ledgerNotes'),
    { includeMetadataChanges: true },
    (snap: QuerySnapshot) => {
      receive(
        snap.metadata.fromCache || snap.metadata.hasPendingWrites
          ? {}
          : Object.fromEntries(snap.docs.map((d) => [d.id, d.get('note')])),
      );
    },
    () => {
      receive({});
      fail();
    },
  );
}
export async function createExpense(expense: Expense) {
  const records = makeRecords(expense);
  const db = firebaseServices().db;
  const receipt = doc(db, 'ledgerNotes', expense.id);
  await runTransaction(db, async (tx) => {
    const existing = await tx.get(receipt);
    if (existing.exists()) {
      if (existing.get('request') !== JSON.stringify(expense))
        throw Error('Este cargo ya se guardó con otros datos.');
      return;
    }
    // A mobile form may still list a participant whose pass was just deactivated.
    const accounts = await Promise.all(
      records.map((record) => tx.get(doc(db, 'accounts', record.owner))),
    );
    if (
      accounts.some(
        (account) =>
          !account.exists() ||
          account.get('status') !== 'approved' ||
          !['invitada', 'novia'].includes(account.get('role')),
      )
    ) {
      throw new Error('Algún pase ya no está aprobado. Revisa las participantes del cargo.');
    }
    for (const record of records)
      tx.set(recordRef(record.owner, record.id), { entries: record.entries });
    tx.set(receipt, { note: expense.note, request: JSON.stringify(expense) });
  });
}
export async function appendMovement(record: LedgerRecord, entry: Entry) {
  const target = recordRef(record.owner, record.id);
  await runTransaction(firebaseServices().db, async (tx) => {
    const snap = await tx.get(target);
    if (!snap.exists()) throw Error('No se encuentra el cargo.');
    const current = { ...record, entries: snap.get('entries') as Entry[] };
    const updated = applyEntry(current, record.entries.length, entry);
    if (current !== updated) tx.update(target, { entries: updated.entries });
  });
}
