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
  getDocFromServer,
  getDocsFromServer,
  serverTimestamp,
  setDoc,
  setLogLevel,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';

let env;
const roles = ['invitada', 'novia', 'administradora', 'pendiente', 'sin-sesion'];
const question = 'pregunta-en-pausa';
const draft = {
  prompt: '¿Quién llega primero?',
  options: ['Ana', 'Clara'],
  criteria: 'Primera llegada el viernes.',
  closesAt: Timestamp.fromMillis(Date.now() + 86400000),
  status: 'pending',
  note: '',
};
const openQuestion = {
  prompt: draft.prompt,
  options: draft.options,
  criteria: draft.criteria,
  closesAt: draft.closesAt,
  owner: 'pausa-administradora',
  slot: '2',
  status: 'open',
  winner: null,
};
const uidFor = (role) => 'pausa-' + role;
const wallet = (role, available = 100) => ({
  name: role,
  available,
  inPlay: 100 - available,
  lastQuestion: available === 100 ? '' : question,
});
const wager = () => ({ choice: 0, stake: 5, status: 'pending', placedAt: serverTimestamp() });
function client(role) {
  const uid = uidFor(role);
  return role === 'sin-sesion'
    ? env.unauthenticatedContext().firestore()
    : env
        .authenticatedContext(uid, { email: uid + '@example.test', email_verified: true })
        .firestore();
}
before(async () => {
  setLogLevel('silent');
  env = await initializeTestEnvironment({
    projectId: 'demo-vegas-files-test',
    firestore: {
      host: '127.0.0.1',
      port: 8187,
      rules: await readFile(new URL('../../firestore.rules', import.meta.url), 'utf8'),
    },
  });
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore(),
      batch = writeBatch(db);
    for (const role of roles) {
      const uid = uidFor(role);
      batch.set(doc(db, 'accounts', uid), {
        name: role,
        role: role === 'pendiente' ? 'invitada' : role,
        status: role === 'pendiente' ? 'pending' : 'approved',
        email: uid + '@example.test',
      });
      batch.set(doc(db, 'familyPlayers', uid), wallet(role, 95));
      batch.set(doc(db, 'familyPlayers', uid, 'familyBets', 'anterior'), wager());
      batch.set(doc(db, 'familyProposals', uid, 'familySlots', '1'), draft);
    }
    batch.set(doc(db, 'familyQuestions', question), openQuestion);
    await batch.commit();
  });
});
after(() => env?.cleanup());

for (const role of roles) {
  test('mesa en pausa: lectura, listados y escrituras bloqueados para ' + role, async () => {
    const db = client(role),
      uid = uidFor(role);
    const player = doc(db, 'familyPlayers', uid),
      proposal = doc(db, 'familyProposals', uid, 'familySlots', '1');
    const bet = doc(player, 'familyBets', 'anterior'),
      q = doc(db, 'familyQuestions', question);
    for (const ref of [player, proposal, bet, q]) {
      await assertFails(getDocFromServer(ref));
      await assertFails(getDocsFromServer(ref.parent));
      await assertFails(deleteDoc(ref));
    }
    await assertFails(getDocsFromServer(collection(db, 'familyProposals')));
    await assertFails(getDocsFromServer(collectionGroup(db, 'familySlots')));
    await assertFails(getDocsFromServer(collectionGroup(db, 'familyBets')));
    await assertFails(updateDoc(player, { name: role }));
    await assertFails(setDoc(doc(db, 'familyProposals', uid, 'familySlots', '2'), draft));
    await assertFails(updateDoc(proposal, { status: 'rejected', note: '' }));
    await assertFails(updateDoc(q, { status: 'closed' }));
    await assertFails(updateDoc(bet, { status: 'refunded', settledAt: serverTimestamp() }));
    // A previous release could submit a well-formed atomic bet or approve a proposal.
    const stake = writeBatch(db);
    stake.set(doc(player, 'familyBets', question), wager());
    stake.update(player, { available: 90, inPlay: 10, lastQuestion: question });
    await assertFails(stake.commit());
    const publish = writeBatch(db);
    publish.update(proposal, { status: 'published', note: '' });
    publish.set(doc(db, 'familyQuestions', uid + '_1'), { ...openQuestion, owner: uid, slot: '1' });
    await assertFails(publish.commit());
  });
}
test('la inicialización antigua no entrega fichas, y se conservan los datos existentes', async () => {
  const uid = 'pausa-cuenta-nueva';
  const account = {
    role: 'invitada',
    status: 'approved',
    name: 'Nueva',
    email: uid + '@example.test',
  };
  await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), 'accounts', uid), account));
  const db = env
    .authenticatedContext(uid, { email: account.email, email_verified: true })
    .firestore();
  await assertSucceeds(getDocFromServer(doc(db, 'accounts', uid)));
  for (const session of [db, client('administradora')]) {
    await assertFails(setDoc(doc(session, 'familyPlayers', uid), wallet(account.name)));
  }
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    assert.equal((await getDocFromServer(doc(db, 'familyPlayers', uid))).exists(), false);
    assert.equal(
      (await getDocFromServer(doc(db, 'familyQuestions', question))).get('status'),
      'open',
    );
    for (const role of roles) {
      const id = uidFor(role);
      assert.deepEqual(
        (await getDocFromServer(doc(db, 'familyPlayers', id))).data(),
        wallet(role, 95),
      );
      assert.equal(
        (await getDocFromServer(doc(db, 'familyPlayers', id, 'familyBets', 'anterior'))).get(
          'status',
        ),
        'pending',
      );
      assert.equal(
        (await getDocFromServer(doc(db, 'familyProposals', id, 'familySlots', '1'))).get('status'),
        'pending',
      );
      assert.equal(
        (await getDocFromServer(doc(db, 'familyPlayers', id, 'familyBets', question))).exists(),
        false,
      );
    }
  });
});
