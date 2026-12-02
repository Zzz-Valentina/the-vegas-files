import { doc, getDocFromServer, onSnapshot, runTransaction } from 'firebase/firestore';
import { firebaseServices } from './client';

const luckyPass = (uid: string) => doc(firebaseServices().db, 'luckyPasses', uid);

export function watchLuckyNumber(uid: string, receive: (value: number | null) => void, fail: () => void) {
  return onSnapshot(luckyPass(uid), { includeMetadataChanges: true }, (snap) => {
    if (!snap.metadata.fromCache && !snap.metadata.hasPendingWrites) receive(snap.data()?.number ?? null);
  }, fail);
}

export async function discoverLuckyNumber(uid: string) {
  const proposal = 1 + Math.floor(Math.random() * 36);
  const ref = luckyPass(uid);
  try {
    return await runTransaction(firebaseServices().db, async (transaction) => {
      const existing = await transaction.get(ref);
      if (existing.exists()) return existing.get('number') as number;
      transaction.set(ref, { number: proposal });
      return proposal;
    });
  } catch (error) {
    // Two simultaneous creates can be classified as an immutable-document update.
    const confirmed = await getDocFromServer(ref);
    if (confirmed.exists()) return confirmed.get('number') as number;
    throw error;
  }
}
