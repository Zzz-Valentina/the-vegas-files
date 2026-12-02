import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  doc,
  setDoc,
  getDoc,
  getDocs,
  collection,
  collectionGroup,
  deleteDoc,
  runTransaction,
} from 'firebase/firestore';
const projectId = 'demo-vegas-files-test';
let env;
const flight = {
  code: 'TEST 10',
  airline: 'Prueba',
  date: '2027-03-25',
  time: '13:10',
  from: 'MAD',
  to: 'LAS',
  terminal: '',
  transfer: '',
};
const original = {
  date: '2027-03-26',
  title: 'Original ficticio',
  time: '17:00',
  place: 'Salón',
  dress: 'Lila',
  description: 'Texto',
  internalNotes: 'Solo organización',
};
const letter = {
  clueTitle: 'Pista',
  clue: 'Mensaje',
  letterTitle: 'Carta',
  letter: 'Texto reservado',
  signature: '',
};
const users = {
  organizer: ['administradora', 'approved'],
  guest: ['invitada', 'approved'],
  bride: ['novia', 'approved'],
  waiting: ['invitada', 'pending'],
  blocked: ['invitada', 'disabled'],
};
const uid = (id) => 'tv-' + id;
test('el número se asigna una vez incluso en dos sesiones y la vista de organización solo lo lee', async () => {
  const path = 'luckyPasses/' + uid('guest');
  const first = db('guest'), second = db('guest'), organizer = db('organizer');
  for (const number of [0, 37, 2.5])
    await assertFails(setDoc(doc(first, path), { number }));
  await assertFails(setDoc(doc(organizer, path), { number: 9 }));
  await assertFails(setDoc(doc(db('waiting'), 'luckyPasses/' + uid('waiting')), { number: 2 }));
  const reveal = (client, value) => runTransaction(client, async tx => {
    const ref = doc(client, path);
    const previous = await tx.get(ref);
    if (previous.exists()) return previous.get('number');
    tx.set(ref, { number: value });
    return value;
  });
  const [a, b] = await Promise.all([reveal(first, 9), reveal(second, 36)]);
  assert.equal(a, b);
  assert.equal((await getDoc(doc(organizer, path))).get('number'), a);
  await assertFails(setDoc(doc(first, path), { number: 1 }));
  await assertFails(deleteDoc(doc(first, path)));
  await assertFails(getDoc(doc(db('bride'), path)));
});
function db(id, verified = true) {
  return env
    .authenticatedContext(uid(id), { email: uid(id) + '@example.test', email_verified: verified })
    .firestore();
}
before(async () => {
  env = await initializeTestEnvironment({
    projectId,
    firestore: {
      host: '127.0.0.1',
      port: 8187,
      rules: await readFile(new URL('../../firestore.rules', import.meta.url), 'utf8'),
    },
  });
  await env.withSecurityRulesDisabled(async (context) => {
    for (const [id, [role, status]] of Object.entries(users))
      await setDoc(doc(context.firestore(), 'accounts', uid(id)), {
        email: uid(id) + '@example.test',
        name: id,
        role,
        status,
      });
  });
});
after(async () => {
  await env?.cleanup();
});
test('solo la titular aprobada y organización pueden gestionar un vuelo', async () => {
  const path = 'travelers/' + uid('guest') + '/flights/llegada';
  const self = db('guest'),
    admin = db('organizer');
  await assertSucceeds(setDoc(doc(self, path), flight));
  const withoutNumber = { date: '2027-03-29', time: '10:00' };
  const departure = doc(self, 'travelers', uid('guest'), 'flights', 'salida');
  await assertSucceeds(setDoc(departure, withoutNumber));
  await assertSucceeds(setDoc(departure, { ...withoutNumber, code: '' }));
  await assertFails(setDoc(departure, { ...withoutNumber, code: 123 }));
  await assertFails(setDoc(departure, { date: withoutNumber.date }));
  await assertFails(setDoc(departure, { time: withoutNumber.time }));
  await assertSucceeds(deleteDoc(departure));
  await assertSucceeds(getDoc(doc(self, path)));
  await assertSucceeds(setDoc(doc(admin, path), { ...flight, time: '18:10' }));
  await assertSucceeds(getDocs(collectionGroup(admin, 'flights')));
  await assertFails(getDocs(collectionGroup(self, 'flights')));
  for (const other of [db('bride'), db('guest', false), env.unauthenticatedContext().firestore()]) {
    await assertFails(getDoc(doc(other, path)));
    await assertFails(setDoc(doc(other, path), flight));
  }
  for (const id of ['waiting', 'blocked']) {
    const client = db(id),
      own = 'travelers/' + uid(id) + '/flights/llegada';
    await assertFails(getDoc(doc(client, own)));
    await assertFails(setDoc(doc(client, own), flight));
  }
  await assertFails(setDoc(doc(self, path), { ...flight, email: 'exceso' }));
  await assertFails(setDoc(doc(self, path), { ...flight, time: '35:80' }));
  await assertFails(setDoc(doc(self, 'travelers', uid('guest'), 'flights', 'otra'), flight));
  await assertSucceeds(deleteDoc(doc(self, path)));
});
test('cada público lee únicamente su publicación y el mensaje de novia queda separado', async () => {
  const admin = db('organizer'),
    guest = db('guest'),
    bride = db('bride');
  const raw = 'secretEvents/tv-event',
    partial = 'published/invitada/events/tv-event',
    full = 'published/novia/events/tv-event';
  await assertSucceeds(setDoc(doc(admin, raw), original));
  await assertSucceeds(
    setDoc(doc(admin, partial), { date: original.date, status: 'partial', place: original.place }),
  );
  await assertFails(
    setDoc(doc(admin, full), { date: original.date, status: 'partial', place: original.place }),
  );
  await assertFails(setDoc(doc(admin, full), { ...original, status: 'visible' }));
  await assertSucceeds(
    setDoc(doc(admin, full), { date: original.date, title: original.title, status: 'visible' }),
  );
  await assertSucceeds(getDocs(collection(guest, 'published/invitada/events')));
  await assertSucceeds(getDoc(doc(bride, full)));
  await assertFails(getDoc(doc(bride, partial)));
  await assertFails(getDoc(doc(guest, full)));
  for (const client of [guest, bride, env.unauthenticatedContext().firestore()]) {
    await assertFails(getDoc(doc(client, raw)));
    await assertFails(getDocs(collection(client, 'secretEvents')));
    await assertFails(setDoc(doc(client, partial), { date: original.date, status: 'partial' }));
  }
  const msg = 'published/novia/welcome/message';
  await assertSucceeds(setDoc(doc(admin, msg), letter));
  await assertSucceeds(getDoc(doc(bride, msg)));
  await assertFails(getDoc(doc(guest, msg)));
  await assertFails(setDoc(doc(bride, msg), letter));
});
test('la llegada admite fecha sin hora y los boletos solo se leen desde la proyección autorizada', async () => {
  const admin = db('organizer');
  const arrival = { title: 'Llegada a Las Vegas', kind: 'arrival', date: '2027-03-25' };
  const show = {
    title: 'Espectáculo de prueba', date: '2027-03-26', time: '19:30',
    timeZone: 'America/Los_Angeles', ticketUrl: 'https://example.test/boletos',
  };
  await assertSucceeds(setDoc(doc(admin, 'secretEvents/tv-arrival'), arrival));
  await assertSucceeds(setDoc(doc(admin, 'secretEvents/tv-show'), { ...show, internalNotes: 'Original privado' }));
  await assertSucceeds(setDoc(doc(admin, 'secretEvents/tv-hidden-show'), { ...show, title: 'Sin publicar' }));
  for (const [audience, user] of [['invitada', 'guest'], ['novia', 'bride']]) {
    const audiencePath = 'published/' + audience + '/events';
    await assertSucceeds(setDoc(doc(admin, audiencePath, 'tv-arrival'), { ...arrival, status: 'visible' }));
    await assertSucceeds(setDoc(doc(admin, audiencePath, 'tv-show'), { ...show, status: 'visible' }));
    const list = await assertSucceeds(getDocs(collection(db(user), audiencePath)));
    const readShow = list.docs.find(d => d.id === 'tv-show').data();
    assert.equal(readShow.ticketUrl, show.ticketUrl);
    assert.equal(readShow.timeZone, 'America/Los_Angeles');
    assert.equal('internalNotes' in readShow, false);
    assert.equal(list.docs.some(d => d.id === 'tv-hidden-show'), false);
    await assertFails(getDoc(doc(db(user), 'secretEvents/tv-hidden-show')));
    await assertFails(setDoc(doc(db(user), audiencePath, 'tv-show'), { ...show, status: 'visible' }));
    for (const denied of [db('waiting'), db('blocked'), db(user, false), env.unauthenticatedContext().firestore()])
      await assertFails(getDoc(doc(denied, audiencePath, 'tv-show')));
  }
  await assertFails(setDoc(doc(admin, 'secretEvents/tv-invalid'), { ...show, ticketUrl: 'javascript:void(0)' }));
  await assertFails(setDoc(doc(admin, 'secretEvents/tv-invalid'), { ...show, timeZone: 'Europe/Madrid' }));
});
test('alojamiento y anuncios requieren aprobación y solo se escriben por organización', async () => {
  const admin = db('organizer'),
    guest = db('guest');
  const hotel = {
    name: 'Hotel ficticio',
    address: 'Dirección de prueba',
    reception: '',
    contact: '',
  };
  await assertSucceeds(setDoc(doc(admin, 'tripInfo/hotel'), hotel));
  await assertSucceeds(getDoc(doc(guest, 'tripInfo/hotel')));
  await assertFails(getDoc(doc(db('waiting'), 'tripInfo/hotel')));
  await assertFails(setDoc(doc(guest, 'tripInfo/hotel'), hotel));
  const path = 'published/invitada/notices/tv-notice',
    notice = { title: 'Aviso', body: 'Mensaje de prueba' };
  await assertSucceeds(setDoc(doc(admin, path), notice));
  await assertSucceeds(getDoc(doc(guest, path)));
  await assertFails(getDoc(doc(db('bride'), path)));
  await assertFails(setDoc(doc(admin, path), { ...notice, internalNotes: 'Texto reservado' }));
  await assertFails(deleteDoc(doc(guest, path)));
});

test('solo la administradora aprobada puede leer o guardar borradores para la novia', async () => {
  const admin = db('organizer');
  const draft = { title: 'Mensaje privado', body: 'Texto en preparación', signature: '' };
  for (const kind of ['clue', 'letter']) {
    const path = 'brideDrafts/' + kind;
    await assertSucceeds(setDoc(doc(admin, path), { ...draft, retired: { ...draft, body: 'Texto retirado' } }));
    await assertSucceeds(getDoc(doc(admin, path)));
    for (const client of [db('guest'), db('bride'), db('waiting'), db('blocked'),
      db('organizer', false), env.unauthenticatedContext().firestore()]) {
      await assertFails(getDoc(doc(client, path)));
      await assertFails(getDocs(collection(client, 'brideDrafts')));
      await assertFails(setDoc(doc(client, path), draft));
    }
  }
  await assertSucceeds(getDocs(collection(admin, 'brideDrafts')));
  await assertFails(setDoc(doc(admin, 'brideDrafts/clue'), { ...draft, body: 'x'.repeat(801) }));
  await assertFails(setDoc(doc(admin, 'brideDrafts/clue'), { ...draft, signature: 'Otra' }));
  await assertFails(setDoc(doc(admin, 'brideDrafts/clue'), { ...draft, retired: { ...draft, extra: true } }));
  await assertFails(setDoc(doc(admin, 'brideDrafts/extra'), draft));
  await assertFails(setDoc(doc(admin, 'published/novia/welcome/message'), { ...letter, draft }));
});
