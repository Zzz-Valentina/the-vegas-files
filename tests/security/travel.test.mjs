import { before, after, test } from 'node:test';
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
