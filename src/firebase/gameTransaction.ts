import {
  getDocFromServer,
  runTransaction,
  snapshotEqual,
  type DocumentReference,
  type DocumentSnapshot,
  type Transaction,
} from 'firebase/firestore';

// A competing commit can change the rule's expected balance before the SDK gets an ABORTED response.
// Reconcile only confirmed changes. Every attempt rechecks the full operation and the server rules.
export async function gameTransaction(
  ref: DocumentReference,
  apply: (tx: Transaction, current: DocumentSnapshot) => void | Promise<void>,
) {
  for (let attempt = 0; ; attempt++) {
    let seen: DocumentSnapshot | undefined;
    try {
      await runTransaction(ref.firestore, async (tx) => {
        seen = await tx.get(ref);
        await apply(tx, seen);
      });
      return;
    } catch (error) {
      if (
        attempt >= 3 ||
        !seen ||
        !error ||
        typeof error !== 'object' ||
        !('code' in error) ||
        error.code !== 'permission-denied'
      )
        throw error;
      const current = await getDocFromServer(ref);
      if (snapshotEqual(seen, current)) throw error;
    }
  }
}
