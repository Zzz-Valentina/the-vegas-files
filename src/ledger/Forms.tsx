import { useRef, useState, type FormEvent } from 'react';
import {
  allocate,
  applyEntry,
  balance,
  currencies,
  decimal,
  localDay,
  methods,
  money,
  newId,
  parseMoney,
  type Currency,
  type Entry,
  type Expense,
  type LedgerActions,
  type LedgerRecord,
  type Member,
  type Method,
} from './model';

function useSave(onSaved: () => void) {
  const lock = useRef(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  async function save(action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await action();
      onSaved();
    } catch (e) {
      setError(
        e instanceof Error && !('code' in e)
          ? e.message
          : 'No se pudo guardar. Comprueba tu conexión y tus permisos.',
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return { save, busy, error };
}
function FormEnd({ busy, error, cancel }: { busy: boolean; error: string; cancel: () => void }) {
  return (
    <>
      {error && (
        <p className="feedback" role="alert">
          {error}
        </p>
      )}
      <div className="ledger-buttons">
        <button className="button dark" disabled={busy}>
          {busy ? 'Guardando…' : 'Guardar movimiento'}
        </button>
        <button type="button" className="button soft" disabled={busy} onClick={cancel}>
          Cancelar
        </button>
      </div>
    </>
  );
}
export function ExpenseForm({
  people,
  create,
  done,
  cancel,
  demo,
}: {
  people: Member[];
  create: LedgerActions['create'];
  demo: boolean;
  done: () => void;
  cancel: () => void;
}) {
  const [selected, setSelected] = useState<string[]>([]),
    [custom, setCustom] = useState(false),
    [amount, setAmount] = useState(''),
    [currency, setCurrency] = useState<Currency>('USD');
  const [individual, setIndividual] = useState<Record<string, string>>({});
  const intent = useRef<{ input: string; expense: Expense } | null>(null);
  const { save, busy, error } = useSave(done);
  const eligible = people.filter((p) => p.eligible);
  const owners = selected.filter((id) => eligible.some((p) => p.id === id));
  const split = () =>
    allocate(
      parseMoney(amount),
      owners,
      custom
        ? Object.fromEntries(owners.map((id) => [id, parseMoney(individual[id] || '')]))
        : undefined,
    );
  let preview: ReturnType<typeof split> = [];
  try {
    preview = split();
  } catch {
    /* The form reports incomplete allocations on submit. */
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    void save(async () => {
      const value = {
        concept: String(form.get('concept')).trim(),
        currency,
        date: String(form.get('date')),
        total: parseMoney(amount),
        shares: split(),
        note: String(form.get('note')).trim(),
      };
      const input = JSON.stringify(value);
      if (intent.current?.input !== input)
        intent.current = {
          input,
          expense: { ...value, id: newId(), recordedAt: new Date().toISOString() },
        };
      await create(intent.current.expense);
    });
  }
  return (
    <form className="panel ledger-form" onSubmit={submit}>
      <h2>Registrar cargo</h2>
      <label>
        Concepto
        <input name="concept" required maxLength={100} placeholder="Por ejemplo, transporte" />
      </label>
      <div className="ledger-pair">
        <label>
          Importe total
          <input
            autoComplete="off"
            inputMode="decimal"
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0,00"
          />
        </label>
        <label>
          Moneda
          <select value={currency} onChange={(e) => setCurrency(e.target.value as Currency)}>
            {currencies.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
      </div>
      <label>
        Fecha del cargo
        <input type="date" name="date" required defaultValue={localDay()} />
      </label>
      <fieldset>
        <legend>Asignar a</legend>
        <div className="ledger-choices">
          {eligible.map((p) => (
            <label key={p.id}>
              <input
                type="checkbox"
                checked={owners.includes(p.id)}
                onChange={() =>
                  setSelected((old) =>
                    old.includes(p.id) ? old.filter((x) => x !== p.id) : [...old, p.id],
                  )
                }
              />
              {p.name}
            </label>
          ))}
        </div>
      </fieldset>
      <label>
        Reparto
        <select
          value={custom ? 'custom' : 'equal'}
          onChange={(e) => setCustom(e.target.value === 'custom')}
        >
          <option value="equal">A partes iguales</option>
          <option value="custom">Importes individuales</option>
        </select>
      </label>
      {custom &&
        owners.map((id) => (
          <label key={id}>
            Importe de {people.find((p) => p.id === id)?.name}
            <input
              required
              inputMode="decimal"
              value={individual[id] ?? ''}
              onChange={(e) => setIndividual((old) => ({ ...old, [id]: e.target.value }))}
            />
          </label>
        ))}
      {preview.length > 0 && (
        <div className="ledger-split">
          {preview.map((s) => (
            <p key={s.owner}>
              <span>{people.find((p) => p.id === s.owner)?.name}</span>
              <b>{money(s.amount, currency)}</b>
            </p>
          ))}
        </div>
      )}
      <label>
        {demo ? 'Nota de organización' : 'Nota privada de organización'}{' '}
        <small>
          {demo ? '(opcional, solo datos ficticios)' : '(opcional, solo para la organizadora)'}
        </small>
        <textarea name="note" maxLength={500} rows={2} />
      </label>
      <FormEnd busy={busy} error={error} cancel={cancel} />
    </form>
  );
}
export type EditMode = 'pay' | 'settle' | 'edit-charge' | 'edit-payment';
export function MovementForm({
  record,
  name,
  mode,
  paymentId,
  append,
  done,
  cancel,
}: {
  record: LedgerRecord;
  name: string;
  mode: EditMode;
  paymentId?: string;
  append: LedgerActions['append'];
  done: () => void;
  cancel: () => void;
}) {
  const [opened] = useState(record),
    { charge, payments, due } = balance(opened);
  const editCharge = mode === 'edit-charge',
    editPayment = mode === 'edit-payment',
    editing = editCharge || editPayment;
  const previous = payments.find((p) => p.paymentId === paymentId);
  const { save, busy, error } = useSave(done);
  const intent = useRef<{ input: string; entry: Entry } | null>(null);
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    void save(async () => {
      const common = {
        date: String(f.get('date')),
        amount: parseMoney(String(f.get('amount'))),
        reason: String(f.get('reason') || '').trim(),
      };
      const props = editCharge
        ? {
            ...common,
            kind: 'charge-edit' as const,
            concept: String(f.get('concept')).trim(),
            currency: (f.get('currency') || charge.currency) as Currency,
          }
        : {
            ...common,
            kind: editPayment ? ('payment-edit' as const) : ('payment' as const),
            method: String(f.get('method')) as Method,
            paymentId: previous?.paymentId ?? '',
          };
      const input = JSON.stringify(props);
      if (intent.current?.input !== input) {
        const id = newId(),
          entry: Entry = { ...props, id, recordedAt: new Date().toISOString() };
        if (entry.kind === 'payment') entry.paymentId = id;
        intent.current = { input, entry };
      }
      applyEntry(opened, opened.entries.length, intent.current.entry);
      await append(opened, intent.current.entry);
    });
  }
  return (
    <form className="panel ledger-form" onSubmit={submit}>
      <h2>
        {editCharge
          ? 'Corregir cargo'
          : editPayment
            ? 'Corregir pago'
            : mode === 'settle'
              ? 'Liquidar concepto'
              : 'Registrar abono'}
      </h2>
      <p>
        {name} · {charge.concept}
        <br />
        Pendiente {money(due, charge.currency)}
      </p>
      {editCharge && (
        <label>
          Concepto
          <input required name="concept" maxLength={100} defaultValue={charge.concept} />
        </label>
      )}
      <div className="ledger-pair">
        <label>
          Importe
          <input
            required
            name="amount"
            inputMode="decimal"
            defaultValue={
              editCharge
                ? decimal(charge.amount)
                : editPayment && previous
                  ? decimal(previous.amount)
                  : mode === 'settle'
                    ? decimal(due)
                    : ''
            }
          />
        </label>
        {editCharge ? (
          <label>
            Moneda
            <select name="currency" defaultValue={charge.currency} disabled={payments.length > 0}>
              {currencies.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
        ) : (
          <label>
            Método de pago
            <select name="method" defaultValue={previous?.method || methods[0]}>
              {methods.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </label>
        )}
      </div>
      <label>
        Fecha del movimiento
        <input
          name="date"
          type="date"
          required
          defaultValue={editCharge ? charge.date : previous?.date || localDay()}
        />
      </label>
      {editing && (
        <>
          <label>
            Motivo de la corrección
            <input required maxLength={160} name="reason" />
          </label>
          <small>
            La corrección queda en el historial individual. Un importe de cero anula el movimiento.
          </small>
        </>
      )}
      <FormEnd busy={busy} error={error} cancel={cancel} />
    </form>
  );
}
