import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} from '@firebase/rules-unit-testing';
import { doc, setDoc, getDoc, getDocs, collection } from 'firebase/firestore';
let env;
const path = '2027-03-26';
const people = {
  organizer: ['administradora', 'approved'],
  guest: ['invitada', 'approved'],
  bride: ['novia', 'approved'],
  pending: ['invitada', 'pending'],
};
function db(id) {
  return env
    .authenticatedContext('clue-' + id, { email: id + '@example.test', email_verified: true })
    .firestore();
}
before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-vegas-files-test',
    firestore: {
      host: '127.0.0.1',
      port: 8187,
      rules: await readFile(new URL('../../firestore.rules', import.meta.url), 'utf8'),
    },
  });
  await env.withSecurityRulesDisabled(async (context) => {
    for (const [id, [role, status]] of Object.entries(people)) {
      await setDoc(doc(context.firestore(), 'accounts', 'clue-' + id), {
        role,
        status,
        email: id + '@example.test',
      });
    }
  });
});
after(async () => {
  await env?.cleanup();
});
test('una pista y su indicador se proyectan para ambas audiencias sin exponer el borrador', async () => {
  const admin = db('organizer');
  const live = { clue: 'Pista publicada', morePlans: true };
  await assertSucceeds(setDoc(doc(admin, 'tripDays', path), live));
  await assertSucceeds(
    setDoc(doc(admin, 'calendarDrafts', path), { clue: 'Texto pendiente', morePlans: false }),
  );
  for (const id of ['guest', 'bride']) {
    const client = db(id);
    assert.deepEqual((await assertSucceeds(getDoc(doc(client, 'tripDays', path)))).data(), live);
    await assertFails(getDoc(doc(client, 'calendarDrafts', path)));
    await assertFails(getDocs(collection(client, 'calendarDrafts')));
    await assertFails(setDoc(doc(client, 'tripDays', path), live));
  }
  await assertFails(getDoc(doc(db('pending'), 'tripDays', path)));
  await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'tripDays', path)));
  await assertFails(setDoc(doc(admin, 'tripDays', '2027-03-30'), live));
  await assertFails(setDoc(doc(admin, 'tripDays', path), { ...live, internalNotes: 'Privado' }));
});
