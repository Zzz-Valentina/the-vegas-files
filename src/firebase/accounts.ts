import {
  collection,
  doc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { firebaseServices } from './client';
import { roleNames, type Role } from '../data/trip';

export const statusNames = {
  pending: 'Pendiente',
  approved: 'Aprobada',
  rejected: 'Rechazada',
  disabled: 'Desactivada',
} as const;
export type Status = keyof typeof statusNames;
export interface Account {
  id: string;
  email: string;
  name: string;
  role: Role;
  status: Status;
}
const ref = (id: string) => doc(firebaseServices().db, 'accounts', id);
function accountFrom(id: string, data: Record<string, unknown>): Account {
  if (
    typeof data.name !== 'string' ||
    typeof data.email !== 'string' ||
    typeof data.role !== 'string' ||
    !Object.hasOwn(roleNames, data.role) ||
    typeof data.status !== 'string' ||
    !Object.hasOwn(statusNames, data.status)
  )
    throw new Error('Perfil no válido.');
  return {
    id,
    name: data.name,
    email: data.email,
    role: data.role as Role,
    status: data.status as Status,
  };
}
// A retry after verification or a second tab must preserve an existing decision.
export async function provision(user: User, name: string) {
  const clean = name.trim();
  if (!clean || clean.length > 70 || !user.email) throw new Error('Revisa el nombre.');
  await runTransaction(firebaseServices().db, async (tx) => {
    const target = ref(user.uid);
    if (!(await tx.get(target)).exists())
      tx.set(target, {
        name: clean,
        email: user.email,
        role: 'invitada',
        status: 'pending',
        createdAt: serverTimestamp(),
      });
  });
}
export function watchOwn(
  id: string,
  receive: (account: Account | null, confirmed: boolean) => void,
  fail: () => void,
) {
  return onSnapshot(
    ref(id),
    { includeMetadataChanges: true },
    (snap) => {
      if (snap.metadata.fromCache) return receive(null, false);
      // Keep the last server-confirmed identity while a name edit is in flight.
      // A speculative write must never grant a role or open a pending account.
      if (snap.metadata.hasPendingWrites) return;
      try {
        receive(snap.exists() ? accountFrom(id, snap.data()) : null, true);
      } catch {
        fail();
      }
    },
    fail,
  );
}
export function watchRoster(
  receive: (people: Account[], confirmed: boolean) => void,
  fail: () => void,
  approvedRole?: Exclude<Role, 'administradora'>,
) {
  const accounts = collection(firebaseServices().db, 'accounts');
  const unavailable = () => {
    receive([], false);
    fail();
  };
  return onSnapshot(
    approvedRole
      ? query(accounts, where('role', '==', approvedRole), where('status', '==', 'approved'))
      : accounts,
    { includeMetadataChanges: true },
    (snap) => {
      if (snap.metadata.fromCache) return receive([], false);
      if (snap.metadata.hasPendingWrites) return;
      try {
        receive(
          snap.docs
            .map((d) => accountFrom(d.id, d.data()))
            .sort((a, b) => a.name.localeCompare(b.name, 'es')),
          true,
        );
      } catch {
        unavailable();
      }
    },
    unavailable,
  );
}
export function decide(
  previous: Account,
  role: Exclude<Role, 'administradora'>,
  status: Exclude<Status, 'pending'>,
) {
  return runTransaction(firebaseServices().db, async (tx) => {
    const target = ref(previous.id);
    const latest = await tx.get(target);
    if (latest.get('role') !== previous.role || latest.get('status') !== previous.status)
      throw new Error('El pase ya ha cambiado.');
    tx.update(target, { role, status });
  });
}
export function rename(id: string, name: string) {
  return updateDoc(ref(id), { name: name.trim() });
}
