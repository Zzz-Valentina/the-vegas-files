import { useDemo } from '../data/DemoProvider';
import { GroupLedger, PersonalLedger } from './LedgerPage';
export function DemoLedgerPage() {
  const { ledger, people, role, person } = useDemo();
  const base = '/demo/' + role;
  if (role === 'administradora')
    return (
      <GroupLedger
        demo
        base={base}
        records={ledger.records}
        notes={ledger.notes}
        actions={ledger.actions}
        people={people
          .filter((p) => p.role !== 'administradora')
          .map((p) => ({ ...p, eligible: p.status === 'approved' }))}
      />
    );
  return (
    <PersonalLedger demo base={base} records={ledger.records.filter((r) => r.owner === person.id)} />
  );
}
