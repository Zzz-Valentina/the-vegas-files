import { useRef, useState } from 'react';
import { makeRecords, applyEntry, type LedgerRecord, type Expense, type Entry } from './model';
const issued = '2026-11-20T12:00:00Z';
function samples() {
  const stay: Expense = {
    id: 'hotel-demo',
    concept: 'Reserva de hotel',
    currency: 'USD',
    date: '2026-11-20',
    total: 24000,
    shares: [
      { owner: 'luna', amount: 12000 },
      { owner: 'alma', amount: 12000 },
    ],
    note: 'Ejemplo de reserva compartida.',
    recordedAt: issued,
  };
  const charges = makeRecords(stay).map((c) =>
    applyEntry(c, 1, {
      id: 'abono-demo',
      kind: 'payment',
      paymentId: 'p1',
      amount: c.owner === 'alma' ? 12000 : 4500,
      method: 'Transferencia',
      date: '2026-11-25',
      recordedAt: '2026-11-25T18:00:00Z',
      reason: '',
    }),
  );
  charges.push(
    ...makeRecords({
      ...stay,
      id: 'traslado-demo',
      concept: 'Traslado de llegada',
      currency: 'EUR',
      total: 1800,
      shares: [{ owner: 'luna', amount: 1800 }],
      note: '',
    }),
  );
  return { records: charges, notes: { [stay.id]: stay.note } as Record<string, string> };
}
export function useDemoLedger() {
  const [data, setData] = useState(samples);
  const latest = useRef(data);
  function commit(value: typeof data) {
    latest.current = value;
    setData(value);
  }
  async function create(expense: Expense) {
    const current = latest.current;
    if (current.records.some((r) => r.id === expense.id)) return;
    commit({
      records: [...current.records, ...makeRecords(expense)],
      notes: { ...current.notes, [expense.id]: expense.note },
    });
  }
  async function append(record: LedgerRecord, entry: Entry) {
    const current = latest.current;
    const index = current.records.findIndex((r) => r.id === record.id && r.owner === record.owner);
    if (index < 0) throw new Error('No se encuentra el cargo.');
    const records = [...current.records];
    records[index] = applyEntry(records[index], record.entries.length, entry);
    commit({ ...current, records });
  }
  return { ...data, actions: { create, append } };
}
