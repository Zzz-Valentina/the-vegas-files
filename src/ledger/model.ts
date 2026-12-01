export const currencies = ['USD', 'EUR', 'MXN'] as const;
export type Currency = (typeof currencies)[number];
export const methods = ['Transferencia', 'Efectivo', 'Otro'] as const;
export type Method = (typeof methods)[number];
interface Stamp {
  id: string;
  date: string;
  recordedAt: string;
}
export type ChargeEntry = Stamp & {
  kind: 'charge' | 'charge-edit';
  concept: string;
  amount: number;
  currency: Currency;
  reason: string;
};
export type PaymentEntry = Stamp & {
  kind: 'payment' | 'payment-edit';
  paymentId: string;
  amount: number;
  method: Method;
  reason: string;
};
export type Entry = ChargeEntry | PaymentEntry;
export interface LedgerRecord {
  id: string;
  owner: string;
  entries: Entry[];
}
export interface Expense {
  id: string;
  concept: string;
  currency: Currency;
  date: string;
  total: number;
  shares: { owner: string; amount: number }[];
  note: string;
  recordedAt: string;
}
export interface Member {
  id: string;
  name: string;
  eligible: boolean;
}
export interface LedgerActions {
  create: (expense: Expense) => Promise<void>;
  append: (record: LedgerRecord, entry: Entry) => Promise<void>;
}
const maxMinor = 99_999_999_999;
function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
export function newId() {
  return [...crypto.getRandomValues(new Uint8Array(16))]
    .map((n) => n.toString(16).padStart(2, '0'))
    .join('');
}
export function localDay() {
  const date = new Date();
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}
export function parseMoney(text: string) {
  const match = /^(\d{1,9})(?:[.,](\d{1,2}))?$/.exec(text.trim());
  check(match, 'Introduce un importe con hasta dos decimales, sin separadores de miles.');
  return Number(match[1]) * 100 + Number((match[2] || '').padEnd(2, '0'));
}
export function money(value: number, currency: Currency) {
  return new Intl.NumberFormat('es-ES', {
    style: 'currency',
    currency,
    currencyDisplay: 'code',
    minimumFractionDigits: 2,
  }).format(value / 100);
}
export function decimal(value: number) {
  return Math.floor(value / 100) + '.' + String(value % 100).padStart(2, '0');
}
export function displayDate(date: string) {
  return new Intl.DateTimeFormat('es-ES', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(date + 'T12:00:00Z'));
}
function validAmount(amount: number, zero = false) {
  check(
    Number.isSafeInteger(amount) && amount >= (zero ? 0 : 1) && amount <= maxMinor,
    'Revisa el importe.',
  );
}
function validDate(date: string) {
  check(
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
      Number.isFinite(Date.parse(date)) &&
      new Date(date).toISOString().slice(0, 10) === date,
    'Selecciona una fecha válida.',
  );
}
export function allocate(total: number, owners: string[], custom?: Record<string, number>) {
  validAmount(total);
  const ids = [...new Set(owners)].sort();
  check(
    ids.length > 0 && ids.length === owners.length && ids.every(Boolean),
    'Selecciona al menos una participante, sin duplicados.',
  );
  const unit = Math.floor(total / ids.length);
  const shares = ids.map((owner, i) => ({
    owner,
    amount: custom ? custom[owner] : unit + (i < total % ids.length ? 1 : 0),
  }));
  for (const share of shares) validAmount(share.amount);
  check(
    shares.reduce((sum, s) => sum + s.amount, 0) === total,
    'El reparto debe sumar exactamente el importe del cargo.',
  );
  return shares;
}
export function makeRecords(e: Expense): LedgerRecord[] {
  check(
    e.concept.trim().length > 0 && e.concept.trim().length <= 100,
    'Escribe un concepto de hasta 100 caracteres.',
  );
  check(
    currencies.includes(e.currency) && e.note.length <= 500,
    'Revisa la moneda o la nota de organización.',
  );
  validDate(e.date);
  const shares = allocate(
    e.total,
    e.shares.map((s) => s.owner),
    Object.fromEntries(e.shares.map((s) => [s.owner, s.amount])),
  );
  return shares.map(({ owner, amount }) => ({
    id: e.id,
    owner,
    entries: [
      {
        kind: 'charge',
        id: e.id,
        recordedAt: e.recordedAt,
        date: e.date,
        concept: e.concept.trim(),
        amount,
        currency: e.currency,
        reason: '',
      },
    ],
  }));
}
export function isCharge(e: Entry): e is ChargeEntry {
  return e.kind === 'charge' || e.kind === 'charge-edit';
}
export function balance(record: LedgerRecord) {
  let charge = record.entries[0] as ChargeEntry;
  const byId = new Map<string, PaymentEntry>();
  for (const e of record.entries) {
    if (isCharge(e)) charge = e;
    else byId.set(e.paymentId, e);
  }
  const payments = [...byId.values()];
  const received = payments.reduce((sum, p) => sum + p.amount, 0);
  const due = charge.amount - received;
  const status =
    charge.amount === 0
      ? 'Anulado'
      : due === 0
        ? 'Liquidado'
        : received > 0
          ? 'Parcialmente pagado'
          : 'Pendiente';
  return { charge, payments, received, due, status };
}
export function applyEntry(current: LedgerRecord, expected: number, e: Entry): LedgerRecord {
  const duplicate = current.entries.find((x) => x.id === e.id);
  if (duplicate) {
    check(
      Object.keys(e).every((k) => duplicate[k as keyof Entry] === e[k as keyof Entry]),
      'El identificador ya corresponde a otro movimiento.',
    );
    return current;
  }
  check(
    current.entries.length === expected,
    'La cuenta ha cambiado. Revisa el saldo antes de guardar.',
  );
  validDate(e.date);
  validAmount(e.amount, e.kind.endsWith('-edit'));
  if (e.kind.endsWith('-edit'))
    check(
      e.reason.trim().length > 0 && e.reason.length <= 160,
      'Indica el motivo de la corrección.',
    );
  const { charge, payments, received, due } = balance(current);
  if (isCharge(e)) {
    check(
      e.kind === 'charge-edit' &&
        e.concept.trim().length > 0 &&
        e.concept.length <= 100 &&
        currencies.includes(e.currency),
      'Revisa el concepto y la moneda.',
    );
    check(e.amount >= received, 'El cargo no puede ser menor que los pagos registrados.');
    check(
      e.currency === charge.currency || payments.length === 0,
      'Para cambiar la moneda de un cargo con pagos, corrige esos movimientos y crea otro cargo.',
    );
  } else {
    check(methods.includes(e.method), 'Selecciona el método de pago.');
    const previous = payments.find((p) => p.paymentId === e.paymentId);
    check(
      e.kind === 'payment-edit' ? !!previous : !previous,
      'El abono seleccionado ya ha cambiado.',
    );
    check(e.amount <= due + (previous?.amount ?? 0), 'El abono supera el saldo pendiente.');
  }
  return { ...current, entries: [...current.entries, e] };
}
export function totals(records: LedgerRecord[]) {
  const result = new Map<Currency, { due: number; received: number }>();
  for (const record of records) {
    const { charge, due, received } = balance(record);
    if (charge.amount === 0) continue;
    const sum = result.get(charge.currency) ?? { due: 0, received: 0 };
    sum.due += due;
    sum.received += received;
    check(
      Number.isSafeInteger(sum.due) && Number.isSafeInteger(sum.received),
      'El total supera la precisión admitida.',
    );
    result.set(charge.currency, sum);
  }
  return result;
}
