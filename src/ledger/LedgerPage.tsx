import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Empty, Title } from '../components/TripUI';
import { ExpenseForm, MovementForm, type EditMode } from './Forms';
import {
  balance,
  currencies,
  displayDate,
  isCharge,
  money,
  totals,
  type LedgerRecord,
  type Member,
  type LedgerActions,
  type Currency,
} from './model';
import './ledger.css';

type OpenEdit = { owner: string; id: string; mode: EditMode; paymentId?: string };
function Totals({ records, group = false }: { records: LedgerRecord[]; group?: boolean }) {
  const values = totals(records);
  if (!values.size) return <p className="ledger-muted">Aún no hay importes registrados.</p>;
  return (
    <div className="ledger-totals">
      {currencies.flatMap((c) => {
        const v = values.get(c);
        return v
          ? [
              <div key={c}>
                <b>{c}</b>
                <span>
                  {group ? 'Por cobrar' : 'Pendiente'} <strong>{money(v.due, c)}</strong>
                </span>
                <span>
                  {group ? 'Recibido' : 'Pagado'} <strong>{money(v.received, c)}</strong>
                </span>
              </div>,
            ]
          : [];
      })}
    </div>
  );
}
function History({ records }: { records: LedgerRecord[] }) {
  const movements = records
    .flatMap((r) => {
      let currency: Currency = 'USD';
      let concept = '';
      return r.entries.map((e) => {
        if (isCharge(e)) {
          currency = e.currency;
          concept = e.concept;
        }
        return { entry: e, currency, concept, owner: r.owner };
      });
    })
    .sort((a, b) => b.entry.recordedAt.localeCompare(a.entry.recordedAt));
  return (
    <details className="panel ledger-history">
      <summary>
        Historial individual · {movements.length} {movements.length === 1 ? 'movimiento' : 'movimientos'}
      </summary>
      {movements.map(({ entry: e, currency, concept, owner }) => (
        <div key={owner + e.id} className="ledger-line">
          <strong>
            {e.kind === 'charge'
              ? 'Cargo'
              : e.kind === 'payment'
                ? 'Abono'
                : e.kind === 'charge-edit'
                  ? 'Corrección de cargo'
                  : 'Corrección de pago'}{' '}
            · {concept}
          </strong>
          <p>
            {displayDate(e.date)} · {money(e.amount, currency)}
            {!isCharge(e) && ' · ' + e.method}
          </p>
          {e.reason && (
            <small>
              {e.reason} · Registrado el {displayDate(e.recordedAt.slice(0, 10))}
            </small>
          )}
        </div>
      ))}
    </details>
  );
}
function Details({
  records,
  edit,
  notes,
}: {
  records: LedgerRecord[];
  edit?: (v: OpenEdit) => void;
  notes?: Record<string, string>;
}) {
  if (!records.length) return <Empty>Todavía no hay movimientos en esta cuenta.</Empty>;
  return (
    <>
      <div className="ledger-charges">
        {records.map((r) => {
          const { charge, due, received, status, payments } = balance(r);
          const open = (mode: EditMode, paymentId?: string) =>
            edit?.({ owner: r.owner, id: r.id, mode, paymentId });
          return (
            <article className="panel ledger-charge" key={r.id}>
              <div className="ledger-heading">
                <h3>{charge.concept}</h3>
                <span className={'status ' + (status === 'Liquidado' ? 'ok' : 'wait')}>
                  {status}
                </span>
              </div>
              <p className="ledger-muted">
                {displayDate(charge.date)} · {money(charge.amount, charge.currency)}
              </p>
              <div className="ledger-split">
                <p>
                  <span>Pagado</span>
                  <b>{money(received, charge.currency)}</b>
                </p>
                <p>
                  <span>Pendiente</span>
                  <b>{money(due, charge.currency)}</b>
                </p>
              </div>
              {payments.map((p) => (
                <div key={p.paymentId} className="ledger-line">
                  <p>
                    {displayDate(p.date)} · {p.method} ·{' '}
                    {p.amount ? money(p.amount, charge.currency) : 'Abono anulado'}
                  </p>
                  {edit && (
                    <button
                      className="ledger-link"
                      onClick={() => open('edit-payment', p.paymentId)}
                    >
                      Corregir pago
                    </button>
                  )}
                </div>
              ))}
              {notes?.[r.id] && <p className="note">Nota de organización · {notes[r.id]}</p>}
              {edit && (
                <div className="ledger-buttons">
                  {due > 0 && (
                    <>
                      <button className="button soft" onClick={() => open('pay')}>
                        Registrar abono
                      </button>
                      <button className="ledger-link" onClick={() => open('settle')}>
                        Liquidar
                      </button>
                    </>
                  )}
                  <button className="ledger-link" onClick={() => open('edit-charge')}>
                    Corregir cargo
                  </button>
                </div>
              )}
            </article>
          );
        })}
      </div>
      <History records={records} />
    </>
  );
}
export function PersonalLedger({
  records, base, demo = false,
}: {
  records: LedgerRecord[];
  base: string;
  demo?: boolean;
}) {
  return (
    <div className="ledger">
      <Link className="backlink" to={base + '/perfil'}>
        Volver a mi perfil
      </Link>
      <Title kicker="Mi perfil" title="Mis cuentas">
        {demo
          ? 'Gastos y pagos ficticios de este pase. Cualquiera puede explorar los perfiles de la demo.'
          : 'Tus gastos y pagos registrados por la organizadora.'}
      </Title>
      <section className="panel">
        <h2>Saldo con la organizadora</h2>
        <Totals records={records} />
      </section>
      <h2 className="ledger-subtitle">Mis conceptos</h2>
      <Details records={records} />
    </div>
  );
}
export function GroupLedger({
  records,
  notes,
  people,
  actions,
  base,
  demo = false,
}: {
  records: LedgerRecord[];
  notes: Record<string, string>;
  people: Member[];
  actions: LedgerActions;
  base: string;
  demo?: boolean;
}) {
  const [owner, setOwner] = useState(''),
    [form, setForm] = useState<'charge' | 'payment' | null>(null),
    [editing, setEditing] = useState<OpenEdit | null>(null),
    [message, setMessage] = useState('');
  const [payOwner, setPayOwner] = useState(''),
    [payId, setPayId] = useState('');
  const members = people.filter((p) => p.eligible || records.some((r) => r.owner === p.id));
  const overdue = new Set(records.filter((r) => balance(r).due > 0).map((r) => r.owner));
  const active = new Set(records.filter((r) => balance(r).charge.amount > 0).map((r) => r.owner));
  const selected = members.find((p) => p.id === owner);
  const pending = records.filter((r) => balance(r).due > 0 && r.owner === payOwner);
  const target = editing
    ? records.find((r) => r.id === editing.id && r.owner === editing.owner)
    : form === 'payment'
      ? pending.find((r) => r.id === payId)
      : undefined;
  const cancel = () => {
    setForm(null);
    setEditing(null);
  };
  const done = () => {
    cancel();
    setMessage('Movimiento guardado en la cuenta individual.');
  };
  function showForm(type: 'charge' | 'payment') {
    setMessage('');
    setEditing(null);
    setForm(type);
    setPayOwner(owner);
    setPayId('');
  }
  function edit(value: OpenEdit) {
    setMessage('');
    setForm(null);
    setEditing(value);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  return (
    <div className="ledger">
      <Link className="backlink" to={base}>
        Volver al resumen
      </Link>
      <Title kicker="Panel de organización" title="Cuentas del grupo">
        {demo
          ? 'Usa datos ficticios. Los cambios de esta demo se borran al recargar.'
          : 'Registro manual de cargos y pagos del viaje.'}
      </Title>
      {message && (
        <p role="status" className="feedback">
          {message}
        </p>
      )}
      {form === 'charge' ? (
        <ExpenseForm
          people={members}
          create={actions.create}
          done={done}
          cancel={cancel}
          demo={demo}
        />
      ) : form === 'payment' || editing ? (
        <>
          {form === 'payment' && (
            <section className="panel ledger-form">
              <h2>Registrar pago</h2>
              <label>
                Participante
                <select
                  value={payOwner}
                  onChange={(e) => {
                    setPayOwner(e.target.value);
                    setPayId('');
                  }}
                >
                  <option value="">Selecciona un pase</option>
                  {members
                    .filter((p) => overdue.has(p.id))
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Concepto pendiente
                <select value={payId} onChange={(e) => setPayId(e.target.value)}>
                  <option value="">Selecciona un concepto</option>
                  {pending.map((r) => (
                    <option key={r.id} value={r.id}>
                      {balance(r).charge.concept} ·{' '}
                      {money(balance(r).due, balance(r).charge.currency)}
                    </option>
                  ))}
                </select>
              </label>
              {!target && (
                <button className="button soft" onClick={cancel}>
                  Cancelar
                </button>
              )}
            </section>
          )}
          {target && (
            <MovementForm
              key={[target.owner, target.id, editing?.mode, editing?.paymentId].join('/')}
              record={target}
              name={people.find((p) => p.id === target.owner)?.name ?? 'Participante'}
              mode={editing?.mode || 'pay'}
              paymentId={editing?.paymentId}
              append={actions.append}
              done={done}
              cancel={cancel}
            />
          )}
        </>
      ) : (
        <>
          <section className="panel">
            <h2>Resumen por moneda</h2>
            <Totals records={records} group />
            <p className="ledger-counts">
              {overdue.size} con saldo pendiente · {active.size - overdue.size} con cuenta liquidada
            </p>
            <div className="ledger-buttons">
              <button
                className="button dark"
                disabled={!members.some((p) => p.eligible)}
                onClick={() => showForm('charge')}
              >
                Registrar cargo
              </button>
              <button
                className="button soft"
                disabled={!overdue.size}
                onClick={() => showForm('payment')}
              >
                Registrar pago
              </button>
            </div>
          </section>
          <label className="ledger-person">
            Detalle individual
            <select value={owner} onChange={(e) => setOwner(e.target.value)}>
              <option value="">Selecciona una participante</option>
              {members.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          {selected && (
            <>
              <section className="panel">
                <h2>{selected.name}</h2>
                <Totals records={records.filter((r) => r.owner === owner)} />
              </section>
              <Details
                records={records.filter((r) => r.owner === owner)}
                notes={notes}
                edit={edit}
              />
            </>
          )}
        </>
      )}
    </div>
  );
}
