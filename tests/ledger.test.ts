import assert from 'node:assert/strict';
import test from 'node:test';
import {
  allocate,
  applyEntry,
  balance,
  makeRecords,
  parseMoney,
  totals,
  type Expense,
  type PaymentEntry,
} from '../src/ledger/model.ts';

const sample: Expense = {
  id: 'stay',
  concept: 'Hotel de ejemplo',
  date: '2027-03-26',
  currency: 'USD',
  total: 10000,
  shares: allocate(10000, ['luna']),
  note: 'Solo organización',
  recordedAt: '2027-03-26T14:00:00Z',
};
const payment: PaymentEntry = {
  id: 'p1',
  paymentId: 'p1',
  kind: 'payment',
  method: 'Transferencia',
  amount: 325,
  date: '2027-03-26',
  recordedAt: sample.recordedAt,
  reason: '',
};

test('importes decimales y repartos conservan cada céntimo', () => {
  assert.equal(parseMoney(' 0,29 '), 29);
  assert.equal(parseMoney('999999999.99'), 99999999999);
  for (const s of ['1.235', '2e4', '1,000.50', '-1', '']) assert.throws(() => parseMoney(s));
  assert.deepEqual(allocate(10000, ['z', 'a', 'm']), [
    { owner: 'a', amount: 3334 },
    { owner: 'm', amount: 3333 },
    { owner: 'z', amount: 3333 },
  ]);
  assert.deepEqual(allocate(11, ['z', 'a'], { z: 1, a: 10 }), [
    { owner: 'a', amount: 10 },
    { owner: 'z', amount: 1 },
  ]);
  assert.throws(() => allocate(100, ['z', 'a'], { z: 1, a: 90 }));
  assert.throws(() => allocate(100, ['a', 'a']));
  assert.throws(() => makeRecords({ ...sample, date: '2027-02-31' }));
});

test('pago parcial, liquidación, corrección y anulación conservan el historial', () => {
  const [initial] = makeRecords(sample);
  const partial = applyEntry(initial, 1, payment);
  assert.equal(balance(partial).status, 'Parcialmente pagado');
  assert.equal(balance(partial).due, 9675);
  assert.equal(applyEntry(partial, 1, payment), partial);
  assert.throws(() => applyEntry(partial, 1, { ...payment, amount: 5 }));
  const settle = { ...payment, id: 'p2', paymentId: 'p2', amount: 9675 };
  assert.throws(() => applyEntry(partial, 1, settle));
  assert.throws(() => applyEntry(partial, 2, { ...settle, amount: 9676 }));
  const paid = applyEntry(partial, 2, settle);
  assert.equal(balance(paid).status, 'Liquidado');
  const reversal: PaymentEntry = {
    ...settle,
    kind: 'payment-edit',
    id: 'r2',
    reason: 'Duplicado',
    amount: 0,
  };
  const corrected = applyEntry(paid, 3, reversal);
  assert.equal(balance(corrected).due, 9675);
  assert.equal(corrected.entries.length, 4);
  assert.equal(balance(paid).due, 0);
  const charge = {
    ...balance(initial).charge,
    kind: 'charge-edit' as const,
    id: 'edit',
    reason: 'Cancelación',
    amount: 0,
  };
  assert.equal(balance(applyEntry(initial, 1, charge)).status, 'Anulado');
  assert.throws(() => applyEntry(partial, 2, charge));
  assert.throws(() => applyEntry(partial, 2, { ...charge, amount: 10000, currency: 'EUR' }));
});

test('los totales conservan moneda, persona y precisión con abonos y correcciones', () => {
  const [usd] = makeRecords(sample);
  const [eur] = makeRecords({
    ...sample,
    id: 'dinner',
    currency: 'EUR',
    total: 300,
    shares: allocate(300, ['alma']),
  });
  const [mxn] = makeRecords({
    ...sample,
    id: 'taxi',
    currency: 'MXN',
    total: 11000,
    shares: allocate(11000, ['alma']),
  });
  const charged = applyEntry(usd, 1, {
    ...balance(usd).charge,
    kind: 'charge-edit',
    id: 'c2',
    amount: 10200,
    reason: 'Importe confirmado',
  });
  const summary = totals([applyEntry(charged, 2, payment), eur, mxn]);
  assert.deepEqual(Object.fromEntries(summary), {
    USD: { due: 9875, received: 325 },
    EUR: { due: 300, received: 0 },
    MXN: { due: 11000, received: 0 },
  });
});
