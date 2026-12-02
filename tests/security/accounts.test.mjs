import { before, after, test } from 'node:test';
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
  updateDoc,
} from 'firebase/firestore';

const projectId = 'demo-vegas-files-test';
let env;
const email = (uid) => uid + '@example.test';
const profile = (uid, role = 'invitada', status = 'pending') => ({
  name: uid,
  email: email(uid),
  role,
  status,
  createdAt: serverTimestamp(),
});
const db = (uid, verified = true) =>
  env.authenticatedContext(uid, { email: email(uid), email_verified: verified }).firestore();
const read = (client, path) => getDoc(doc(client, path));
const list = (client, path) => getDocs(collection(client, path));
before(async () => {
  env = await initializeTestEnvironment({
    projectId,
    firestore: {
      host: '127.0.0.1',
      port: 8187,
      rules: await readFile(new URL('../../firestore.rules', import.meta.url), 'utf8'),
    },
  });
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (context) => {
    const store = context.firestore();
    const profiles = [
      ['organizer', 'administradora', 'approved'],
      ['guest', 'invitada', 'approved'],
      ['bride', 'novia', 'approved'],
      ['waiting', 'invitada', 'pending'],
      ['blocked', 'invitada', 'disabled'],
      ['declined', 'invitada', 'rejected'],
    ];
    for (const [id, role, status] of profiles)
      await setDoc(doc(store, 'accounts', id), profile(id, role, status));
    for (const path of [
      'secretEvents/original',
      'published/novia/events/card',
      'published/invitada/events/card',
      'travelers/guest/flights/llegada',
    ])
      await setDoc(doc(store, path), { title: 'Ejemplo de prueba' });
  });
});
after(async () => {
  await env?.cleanup();
});

test('anónimas y cuentas sin verificar carecen de acceso al grupo', async () => {
  for (const client of [env.unauthenticatedContext().firestore(), db('guest', false)]) {
    await assertFails(read(client, 'published/invitada/events/card'));
    await assertFails(list(client, 'accounts'));
    await assertFails(read(client, 'accounts/guest'));
  }
  await assertFails(setDoc(doc(db('new', false), 'accounts/new'), profile('new')));
});
test('la dirección verificada y el rol del pase determinan el acceso privado', async () => {
  const changedEmail = env
    .authenticatedContext('organizer', {
      email: email('different'),
      email_verified: true,
    })
    .firestore();
  await assertFails(list(changedEmail, 'accounts'));
  await assertFails(read(changedEmail, 'secretEvents/original'));
  await assertFails(updateDoc(doc(changedEmail, 'accounts/guest'), { status: 'approved' }));
  await assertFails(read(db('organizer', false), 'secretEvents/original'));
  await assertFails(
    updateDoc(doc(db('guest'), 'accounts/guest'), { role: 'administradora', status: 'approved' }),
  );
});
test('el alta verificada únicamente permite su propio pase pendiente con identidad y fecha válidas', async () => {
  const client = db('new');
  const target = doc(client, 'accounts/new');
  for (const delta of [
    { role: 'administradora' },
    { status: 'approved' },
    { email: email('other') },
    { extra: true },
    { name: '  ' },
    { createdAt: 0 },
  ])
    await assertFails(setDoc(target, { ...profile('new'), ...delta }));
  await assertFails(setDoc(doc(client, 'accounts/other'), profile('new')));
  await assertSucceeds(setDoc(target, profile('new')));
  await assertSucceeds(getDoc(target));
  await assertFails(read(client, 'published/invitada/events/card'));
});
test('pendiente, rechazada y desactivada solo pueden consultar su estado', async () => {
  for (const id of ['waiting', 'declined', 'blocked']) {
    const client = db(id);
    await assertSucceeds(read(client, 'accounts/' + id));
    await assertFails(read(client, 'published/invitada/events/card'));
    await assertFails(list(client, 'secretEvents'));
    await assertFails(updateDoc(doc(client, 'accounts', id), { name: 'Cambio' }));
  }
});
test('una invitada edita su nombre, conserva sus permisos y carece de acceso a terceros', async () => {
  const client = db('guest'),
    self = doc(client, 'accounts/guest');
  await assertSucceeds(updateDoc(self, { name: 'Invitada de prueba' }));
  for (const data of [
    { role: 'novia' },
    { status: 'disabled' },
    { email: email('x') },
    { extra: 'x' },
    { name: '' },
    { name: ' '.repeat(3) },
    { name: 'a'.repeat(71) },
  ])
    await assertFails(updateDoc(self, data));
  await assertFails(updateDoc(doc(client, 'accounts/bride'), { name: 'Cambio' }));
  await assertFails(read(client, 'accounts/bride'));
  await assertFails(list(client, 'accounts'));
  await assertFails(deleteDoc(self));
  await assertSucceeds(read(client, 'travelers/guest/flights/llegada'));
  await assertFails(read(client, 'travelers/bride/flights/llegada'));
});
test('la novia recibe únicamente su publicación y las originales solo son legibles para administración', async () => {
  const bride = db('bride');
  await assertSucceeds(list(bride, 'published/novia/events'));
  await assertFails(read(bride, 'published/invitada/events/card'));
  await assertFails(list(bride, 'secretEvents'));
  await assertFails(read(bride, 'secretEvents/original'));
  await assertFails(read(db('guest'), 'published/novia/events/card'));
  await assertSucceeds(read(db('organizer'), 'secretEvents/original'));
  await assertFails(
    setDoc(doc(db('organizer'), 'published/novia/events/bad'), {
      date: '2027-03-26',
      status: 'partial',
    }),
  );
  await assertFails(
    setDoc(doc(db('organizer'), 'published/novia/events/bad'), {
      date: '2027-03-26',
      status: 'visible',
      privateNotes: 'prueba',
    }),
  );
  await assertFails(
    setDoc(doc(bride, 'published/novia/events/other'), { date: '2027-03-26', status: 'visible' }),
  );
});
test('la decisión administrativa persiste y revoca el acceso sin renovar el token', async () => {
  const admin = db('organizer'),
    client = db('candidate');
  await assertSucceeds(setDoc(doc(client, 'accounts/candidate'), profile('candidate')));
  const target = doc(admin, 'accounts/candidate');
  await assertSucceeds(list(admin, 'accounts'));
  await assertFails(updateDoc(target, { role: 'administradora', status: 'approved' }));
  await assertFails(updateDoc(doc(admin, 'accounts/organizer'), { status: 'disabled' }));
  await assertSucceeds(updateDoc(target, { role: 'novia', status: 'approved' }));
  await assertSucceeds(read(client, 'published/novia/events/card'));
  await assertSucceeds(updateDoc(target, { status: 'rejected' }));
  await assertFails(read(client, 'published/novia/events/card'));
  await assertSucceeds(updateDoc(target, { status: 'disabled' }));
  await assertFails(list(client, 'published/novia/events'));
});
test('checklist individual con campos permitidos y denegación por defecto', async () => {
  const guest = db('guest'),
    own = doc(guest, 'packing/guest/items/0-0');
  await assertSucceeds(setDoc(own, { checked: true }));
  for (const id of ['visa', 'vuelos']) {
    const item = doc(guest, 'packing/guest/items/' + id);
    await assertSucceeds(setDoc(item, { checked: true }));
    await assertSucceeds(deleteDoc(item));
  }
  await assertFails(setDoc(doc(guest, 'packing/guest/items/proximamente'), { checked: true }));
  await assertFails(setDoc(own, { checked: true, extra: 1 }));
  await assertFails(setDoc(doc(guest, 'packing/bride/items/0-0'), { checked: true }));
  await assertFails(list(db('bride'), 'packing/guest/items'));
  await assertSucceeds(deleteDoc(own));
  await assertFails(read(guest, 'other/data'));
});

test('cuentas individuales, notas privadas y movimientos solo anexables', async () => {
  const admin = db('organizer');
  const guest = db('guest');
  const bride = db('bride');
  const path = 'ledgers/guest/tripCharges/hotel';
  const notes = 'ledgerNotes/hotel';
  const charge = {
    id: 'hotel',
    kind: 'charge',
    amount: 5000,
    currency: 'USD',
    concept: 'Hotel de ejemplo',
    date: '2027-03-26',
    recordedAt: '2027-03-26T10:00:00Z',
    reason: '',
  };
  const payment = {
    id: 'pay',
    kind: 'payment',
    amount: 1000,
    paymentId: 'pay',
    method: 'Efectivo',
    date: charge.date,
    recordedAt: charge.recordedAt,
    reason: '',
  };
  await assertSucceeds(setDoc(doc(admin, path), { entries: [charge] }));
  await assertSucceeds(
    setDoc(doc(admin, 'ledgers/bride/tripCharges/hotel'), { entries: [charge] }),
  );
  await assertSucceeds(setDoc(doc(admin, notes), { note: 'Nota de prueba', request: 'ejemplo' }));
  await assertSucceeds(read(admin, notes));
  await assertSucceeds(getDocs(collectionGroup(admin, 'tripCharges')));
  await assertSucceeds(list(guest, 'ledgers/guest/tripCharges'));
  await assertSucceeds(read(bride, 'ledgers/bride/tripCharges/hotel'));
  await assertFails(read(guest, 'ledgers/bride/tripCharges/hotel'));
  await assertFails(read(bride, path));
  await assertFails(read(guest, notes));
  await assertFails(list(bride, 'ledgerNotes'));
  await assertFails(getDocs(collectionGroup(guest, 'tripCharges')));
  for (const id of ['waiting', 'declined', 'blocked'])
    await assertFails(list(db(id), 'ledgers/' + id + '/tripCharges'));
  await assertFails(read(env.unauthenticatedContext().firestore(), path));
  await assertFails(read(db('guest', false), path));
  await assertFails(updateDoc(doc(guest, path), { entries: [charge, payment] }));
  await assertFails(setDoc(doc(bride, 'ledgers/bride/tripCharges/new'), { entries: [charge] }));
  await assertFails(
    setDoc(doc(admin, 'ledgers/guest/tripCharges/bad'), {
      entries: [{ ...charge, privateNote: 'reservada' }],
    }),
  );
  await assertSucceeds(updateDoc(doc(admin, path), { entries: [charge, payment] }));
  await assertFails(updateDoc(doc(admin, path), { entries: [charge] }));
  await assertFails(
    updateDoc(doc(admin, path), { entries: [{ ...charge, amount: 500 }, payment, payment] }),
  );
  await assertFails(deleteDoc(doc(admin, path)));
});
