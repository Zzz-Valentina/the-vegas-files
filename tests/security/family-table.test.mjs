import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} from '@firebase/rules-unit-testing';
import {
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { gameTransaction } from '../../src/firebase/gameTransaction.ts';

let env;
const organizer = 'family-admin';
const names = {
  [organizer]: 'Organizadora de ensayo',
  'family-guest': 'María de ensayo',
  'family-bride': 'Ana de ensayo',
};
const future = () => Timestamp.fromMillis(Date.now() + 86400000);
const past = () => Timestamp.fromMillis(Date.now() - 86400000);
const playerPath = (uid) => 'familyPlayers/' + uid;
const betPath = (uid, qid) => playerPath(uid) + '/familyBets/' + qid;
const slotPath = (uid, slot) => 'familyProposals/' + uid + '/familySlots/' + slot;
const qPath = (id) => 'familyQuestions/' + id;
const init = (uid) => ({ name: names[uid] ?? uid, available: 100, inPlay: 0, lastQuestion: '' });
function client(uid, verified = true) {
  return env
    .authenticatedContext(uid, { email: uid + '@example.test', email_verified: verified })
    .firestore();
}
async function seed(path, data) {
  await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), path), data));
}
async function user(uid, role = 'invitada', status = 'approved') {
  await seed('accounts/' + uid, {
    name: names[uid] ?? uid,
    email: uid + '@example.test',
    role,
    status,
  });
  return client(uid);
}
const proposal = () => ({
  prompt: '¿Quién llega primero a nuestra mesa el día 26?',
  options: ['Ana', 'María'],
  criteria: 'Gana el nombre de quien se siente primero el día 26.',
  closesAt: future(),
  status: 'pending',
  note: '',
});
function published(owner, slot, p) {
  return {
    owner,
    slot,
    prompt: p.prompt,
    options: p.options,
    criteria: p.criteria,
    closesAt: p.closesAt,
    status: 'open',
    winner: null,
  };
}
function approve(db, uid, slot, p) {
  const batch = writeBatch(db);
  batch.update(doc(db, slotPath(uid, slot)), { status: 'published', note: '' });
  batch.set(doc(db, qPath(uid + '_' + slot)), published(uid, slot, p));
  return batch.commit();
}
async function join(db, uid) {
  const ref = doc(db, playerPath(uid));
  await gameTransaction(ref, (tx, existing) => {
    if (!existing.exists()) tx.set(ref, init(uid));
  });
}
async function stake(db, uid, qid, choice, amount) {
  return gameTransaction(doc(db, playerPath(uid)), async (tx, balance) => {
    const wager = doc(db, betPath(uid, qid)),
      player = doc(db, playerPath(uid));
    const existing = await tx.get(wager);
    if (existing.exists()) return;
    tx.set(wager, { choice, stake: amount, status: 'pending', placedAt: serverTimestamp() });
    tx.update(player, {
      available: balance.get('available') - amount,
      inPlay: balance.get('inPlay') + amount,
      lastQuestion: qid,
    });
  });
}
async function payout(db, uid, qid, status, amount) {
  return gameTransaction(doc(db, playerPath(uid)), async (tx, balance) => {
    const wager = doc(db, betPath(uid, qid)),
      player = doc(db, playerPath(uid));
    const bet = await tx.get(wager);
    if (bet.get('status') !== 'pending') return;
    tx.update(wager, { status, settledAt: serverTimestamp() });
    tx.update(player, {
      available: balance.get('available') + amount,
      inPlay: balance.get('inPlay') - bet.get('stake'),
      lastQuestion: qid,
    });
  });
}
async function totals(db, uid) {
  const snap = await getDoc(doc(db, playerPath(uid)));
  return [snap.get('available'), snap.get('inPlay')];
}
before(async () => {
  // Exercise the dormant rules in their own emulator namespace. The actual release is tested separately.
  const releaseRules = await readFile(new URL('../../firestore.rules', import.meta.url), 'utf8');
  const enabledRules = releaseRules.replace(
    'function familyTableEnabled() { return false; }',
    'function familyTableEnabled() { return true; }',
  );
  env = await initializeTestEnvironment({
    projectId: 'demo-vegas-family-active',
    firestore: {
      host: '127.0.0.1',
      port: 8187,
      rules: enabledRules,
    },
  });
  await user(organizer, 'administradora');
});
after(() => env?.cleanup());

test('fichas iniciales únicas por UID, nombres verificados y ranking independiente de los perfiles privados', async () => {
  const uid = 'family-guest',
    player = await user(uid),
    other = client(uid),
    admin = client(organizer);
  const bride = await user('family-bride', 'novia');
  const pending = await user('family-pending', 'invitada', 'pending');
  await assertFails(setDoc(doc(player, playerPath(uid)), { ...init(uid), name: 'Otro nombre' }));
  await assertFails(setDoc(doc(player, playerPath(uid)), { ...init(uid), available: 101 }));
  await assertFails(setDoc(doc(player, playerPath('family-bride')), init('family-bride')));
  await Promise.all([join(player, uid), join(other, uid)]);
  await join(player, uid);
  assert.deepEqual(await totals(player, uid), [100, 0]);
  await assertSucceeds(setDoc(doc(admin, playerPath('family-bride')), init('family-bride')));
  await assertSucceeds(getDocs(collection(bride, 'familyPlayers')));
  await assertFails(getDocs(collection(bride, 'accounts')));
  await assertFails(getDoc(doc(bride, 'accounts/' + uid)));
  await assertFails(getDoc(doc(pending, playerPath(uid))));
  await assertFails(getDoc(doc(client(uid, false), playerPath(uid))));
  await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), playerPath(uid))));
  await assertFails(updateDoc(doc(player, playerPath(uid)), { available: 200 }));
  await assertFails(updateDoc(doc(player, playerPath(uid)), { email: 'correo@example.test' }));
  await assertFails(updateDoc(doc(bride, playerPath(uid)), { name: 'Cambio' }));
  await assertFails(deleteDoc(doc(admin, playerPath(uid))));
});

test('dos espacios permanentes con revisión y criterios, sin publicar borradores o reabrir preguntas', async () => {
  const uid = 'family-author',
    owner = await user(uid),
    admin = client(organizer),
    guest = client('family-guest');
  const value = proposal(),
    first = doc(owner, slotPath(uid, '1'));
  await assertFails(setDoc(first, { ...value, closesAt: past() }));
  await assertFails(setDoc(first, { ...value, criteria: '  ' }));
  await assertFails(setDoc(first, { ...value, options: ['X', 'X'] }));
  await assertFails(setDoc(first, { ...value, options: ['X', true] }));
  await assertSucceeds(setDoc(first, value));
  await assertSucceeds(setDoc(doc(owner, slotPath(uid, '2')), value));
  await assertFails(setDoc(doc(owner, slotPath(uid, '3')), value));
  await assertFails(setDoc(doc(owner, slotPath('family-guest', '1')), value));
  await assertFails(getDoc(doc(guest, slotPath(uid, '1'))));
  await assertFails(getDocs(collectionGroup(guest, 'familySlots')));
  await assertSucceeds(getDocs(collectionGroup(admin, 'familySlots')));
  await assertFails(approve(owner, uid, '1', value));
  await assertFails(updateDoc(doc(admin, slotPath(uid, '1')), { status: 'published' }));
  await assertFails(setDoc(doc(admin, qPath(uid + '_1')), published(uid, '1', value)));
  await assertSucceeds(
    updateDoc(doc(admin, slotPath(uid, '1')), { status: 'rejected', note: 'Precisa la fecha.' }),
  );
  const revised = { ...value, prompt: '¿Quién llega primero el viernes 26?' };
  await assertSucceeds(setDoc(first, revised));
  await assertSucceeds(approve(admin, uid, '1', revised));
  await assertSucceeds(getDoc(doc(guest, qPath(uid + '_1'))));
  await assertFails(updateDoc(doc(admin, qPath(uid + '_1')), { options: ['Otra', 'Nueva'] }));
  await assertFails(updateDoc(first, { status: 'pending' }));
  await assertFails(deleteDoc(first));
  await assertFails(deleteDoc(doc(admin, qPath(uid + '_1'))));
  await assertSucceeds(
    updateDoc(doc(admin, slotPath(uid, '2')), {
      status: 'returned',
      note: 'Ajusta los intervalos.',
    }),
  );
  await assertSucceeds(
    setDoc(doc(owner, slotPath(uid, '2')), { ...value, prompt: 'Propuesta corregida' }),
  );
});

test('apuesta y descuento inseparables, servidor impone cierre y saldo en dos dispositivos', async () => {
  const uid = 'family-race',
    first = await user(uid),
    second = client(uid),
    admin = client(organizer);
  await join(first, uid);
  for (const id of ['one', 'two', 'three', 'four', 'five', 'six', 'late', 'closed', 'invalid']) {
    const q = published(organizer, '1', proposal());
    await seed(qPath(id), {
      ...q,
      closesAt: id === 'late' ? past() : q.closesAt,
      status: id === 'closed' ? 'closed' : 'open',
    });
  }
  await assertFails(stake(first, uid, 'late', 0, 5));
  await assertFails(stake(first, uid, 'closed', 0, 5));
  await assertFails(stake(first, uid, 'invalid', 2, 5));
  await assertFails(stake(first, uid, 'invalid', 0, 1));
  await assertFails(
    setDoc(doc(first, betPath(uid, 'invalid')), {
      choice: 1,
      stake: 5,
      status: 'pending',
      placedAt: serverTimestamp(),
    }),
  );
  await assertFails(
    updateDoc(doc(first, playerPath(uid)), { available: 95, inPlay: 5, lastQuestion: 'invalid' }),
  );
  await Promise.all([stake(first, uid, 'one', 1, 20), stake(second, uid, 'one', 1, 20)]);
  assert.deepEqual(await totals(first, uid), [80, 20]);
  await assertFails(updateDoc(doc(first, betPath(uid, 'one')), { choice: 0 }));
  await assertFails(deleteDoc(doc(first, betPath(uid, 'one'))));
  await assertFails(getDoc(doc(client('family-bride'), betPath(uid, 'one'))));
  await assertSucceeds(getDoc(doc(admin, betPath(uid, 'one'))));
  for (const id of ['two', 'three', 'four']) await stake(first, uid, id, 1, 20);
  const attempts = await Promise.allSettled([
    stake(first, uid, 'five', 1, 20),
    stake(second, uid, 'six', 1, 20),
  ]);
  assert.equal(attempts.filter((result) => result.status === 'fulfilled').length, 1);
  assert.deepEqual(await totals(first, uid), [0, 100]);
});

test('resultado irrevocable, premio doble o devolución una vez, incluso al reintentar', async () => {
  const a = 'family-correct',
    b = 'family-miss',
    dbA = await user(a),
    dbB = await user(b),
    admin = client(organizer);
  await Promise.all([join(dbA, a), join(dbB, b)]);
  await seed(qPath('match'), published(organizer, '1', proposal()));
  await Promise.all([stake(dbA, a, 'match', 0, 10), stake(dbB, b, 'match', 1, 10)]);
  assert.deepEqual(await totals(dbA, a), [90, 10]);
  await assertFails(updateDoc(doc(dbA, qPath('match')), { status: 'resolved', winner: 0 }));
  await assertFails(payout(admin, a, 'match', 'won', 20));
  await assertSucceeds(updateDoc(doc(admin, qPath('match')), { status: 'closed' }));
  await assertFails(updateDoc(doc(admin, qPath('match')), { status: 'open' }));
  await assertFails(updateDoc(doc(admin, qPath('match')), { status: 'resolved', winner: 5 }));
  await assertSucceeds(updateDoc(doc(admin, qPath('match')), { status: 'resolved', winner: 0 }));
  await assertFails(payout(dbA, a, 'match', 'won', 20));
  await assertFails(
    updateDoc(doc(admin, betPath(a, 'match')), { status: 'won', settledAt: serverTimestamp() }),
  );
  await assertFails(payout(admin, a, 'match', 'won', 10));
  await assertFails(payout(admin, b, 'match', 'won', 20));
  await Promise.all([
    payout(admin, a, 'match', 'won', 20),
    payout(client(organizer), a, 'match', 'won', 20),
  ]);
  await payout(admin, b, 'match', 'lost', 0);
  assert.deepEqual(await totals(admin, a), [110, 0]);
  assert.deepEqual(await totals(admin, b), [90, 0]);
  await assertFails(updateDoc(doc(admin, playerPath(a)), { available: 130 }));
  await assertFails(updateDoc(doc(admin, qPath('match')), { status: 'cancelled', winner: null }));
  await seed(qPath('tie'), published(organizer, '2', proposal()));
  await stake(dbA, a, 'tie', 0, 5);
  await assertSucceeds(updateDoc(doc(admin, qPath('tie')), { status: 'cancelled', winner: null }));
  await assertFails(payout(admin, a, 'tie', 'won', 10));
  await payout(admin, a, 'tie', 'refunded', 5);
  await payout(admin, a, 'tie', 'refunded', 5);
  assert.deepEqual(await totals(dbA, a), [110, 0]);
  assert.equal((await getDoc(doc(dbA, betPath(a, 'tie')))).get('status'), 'refunded');
});
