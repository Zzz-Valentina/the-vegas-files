import { useEffect, useState } from 'react';
import { watchCharges, watchLedgerNotes, createExpense, appendMovement } from '../firebase/ledger';
import type { Account } from '../firebase/accounts';
import type { LedgerRecord } from './model';
import { GroupLedger, PersonalLedger } from './LedgerPage';
interface LedgerProps {
  account: Account;
  people?: Account[];
  base?: string;
}
export function PrivateLedgerPage(props: LedgerProps) {
  if (props.account.status !== 'approved') return null;
  // A role or identity change must discard every snapshot from the previous view.
  return <AccountLedger key={props.account.id + '/' + props.account.role} {...props} />;
}
function AccountLedger({
  account,
  people = [],
  base = '/viaje',
}: LedgerProps) {
  const [records, setRecords] = useState<LedgerRecord[] | null>(null),
    [notes, setNotes] = useState<Record<string, string>>({}),
    [error, setError] = useState(false);
  const admin = account.role === 'administradora';
  useEffect(() => {
    const fail = () => setError(true);
    const stop = watchCharges(admin ? null : account.id, setRecords, fail);
    const stopNotes = admin ? watchLedgerNotes(setNotes, fail) : undefined;
    return () => {
      stop();
      stopNotes?.();
    };
  }, [account.id, admin]);
  if (error)
    return (
      <p className="feedback" role="alert">
        No se pudo consultar la cuenta. Comprueba la conexión y vuelve a abrir esta sección.
      </p>
    );
  if (!records) return <p role="status">Consultando los movimientos…</p>;
  if (!admin) return <PersonalLedger base={base} records={records} />;
  return (
    <GroupLedger
      base="/viaje"
      records={records}
      notes={notes}
      actions={{ create: createExpense, append: appendMovement }}
      people={people
        .filter((p) => p.role !== 'administradora')
        .map((p) => ({ ...p, eligible: p.status === 'approved' }))}
    />
  );
}
