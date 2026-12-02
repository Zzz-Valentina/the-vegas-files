import {
  collection,
  collectionGroup,
  doc,
  getDocsFromServer,
  onSnapshot,
  serverTimestamp,
  Timestamp,
  type DocumentData,
  type Query,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { firebaseServices } from './client';
import { gameTransaction } from './gameTransaction';

export type Slot = 1 | 2;
export type Stake = 5 | 10 | 20;
export type Player = { uid: string; name: string; available: number; inPlay: number };
export type ProposalFields = {
  prompt: string;
  options: string[];
  criteria: string;
  closesAt: number;
};
export type Proposal = ProposalFields & {
  owner: string;
  slot: Slot;
  status: 'pending' | 'returned' | 'rejected' | 'published';
  note: string;
};
export type Question = ProposalFields & {
  id: string;
  owner: string;
  slot: Slot;
  status: 'open' | 'closed' | 'resolved' | 'cancelled';
  winner: number | null;
};
export type Bet = {
  uid: string;
  questionId: string;
  choice: number;
  stake: Stake;
  status: 'pending' | 'won' | 'lost' | 'refunded';
  placedAt: number;
  settledAt?: number;
};

const db = () => firebaseServices().db;
const wallet = (uid: string) => doc(db(), 'familyPlayers', uid);
const proposalRef = (uid: string, slot: Slot) =>
  doc(db(), 'familyProposals', uid, 'familySlots', String(slot));
const questionRef = (id: string) => doc(db(), 'familyQuestions', id);
const betRef = (uid: string, id: string) => doc(wallet(uid), 'familyBets', id);

function listen<T>(
  source: Query,
  read: (s: QueryDocumentSnapshot) => T,
  receive: (items: T[]) => void,
  fail: () => void,
) {
  return onSnapshot(
    source,
    { includeMetadataChanges: true },
    (snap) => {
      if (!snap.metadata.fromCache && !snap.metadata.hasPendingWrites) receive(snap.docs.map(read));
    },
    () => {
      receive([]);
      fail();
    },
  );
}
function fields(d: DocumentData): ProposalFields {
  return {
    prompt: d.prompt,
    options: d.options,
    criteria: d.criteria,
    closesAt: d.closesAt.toMillis(),
  };
}
function dataFor(value: ProposalFields) {
  const prompt = value.prompt.trim();
  const options = value.options.map((item) => item.trim());
  const criteria = value.criteria.trim();
  if (
    !prompt ||
    prompt.length > 200 ||
    !criteria ||
    criteria.length > 600 ||
    options.length < 2 ||
    options.length > 8 ||
    options.some((option) => !option || option.length > 80) ||
    new Set(options.map((option) => option.toLocaleLowerCase('es'))).size !== options.length ||
    !Number.isSafeInteger(value.closesAt)
  ) {
    throw Error('Revisa la pregunta, las opciones, el criterio y la fecha de cierre.');
  }
  return { prompt, options, criteria, closesAt: Timestamp.fromMillis(value.closesAt) };
}
function sameFields(a: ProposalFields, b: ProposalFields) {
  return (
    a.prompt === b.prompt &&
    a.criteria === b.criteria &&
    a.closesAt === b.closesAt &&
    a.options.length === b.options.length &&
    a.options.every((choice, i) => choice === b.options[i])
  );
}
export function watchPlayers(receive: (players: Player[]) => void, fail: () => void) {
  return listen(
    collection(db(), 'familyPlayers'),
    (s) => ({
      uid: s.id,
      name: String(s.get('name')),
      available: Number(s.get('available')),
      inPlay: Number(s.get('inPlay')),
    }),
    receive,
    fail,
  );
}
export function watchProposals(
  uid: string | null,
  receive: (proposals: Proposal[]) => void,
  fail: () => void,
) {
  return listen(
    uid === null
      ? collectionGroup(db(), 'familySlots')
      : collection(db(), 'familyProposals', uid, 'familySlots'),
    (s) => ({
      ...fields(s.data()),
      owner: s.ref.parent.parent!.id,
      slot: Number(s.id) as Slot,
      status: s.get('status') as Proposal['status'],
      note: String(s.get('note')),
    }),
    receive,
    fail,
  );
}
export function watchQuestions(receive: (questions: Question[]) => void, fail: () => void) {
  return listen(
    collection(db(), 'familyQuestions'),
    (s) => ({
      ...fields(s.data()),
      id: s.id,
      owner: String(s.get('owner')),
      slot: Number(s.get('slot')) as Slot,
      status: s.get('status') as Question['status'],
      winner: s.get('winner') as number | null,
    }),
    receive,
    fail,
  );
}
export function watchBets(uid: string, receive: (bets: Bet[]) => void, fail: () => void) {
  return listen(
    collection(wallet(uid), 'familyBets'),
    (s) => ({
      uid,
      questionId: s.id,
      choice: Number(s.get('choice')),
      stake: s.get('stake') as Stake,
      status: s.get('status') as Bet['status'],
      placedAt: s.get('placedAt').toMillis(),
      settledAt: s.get('settledAt')?.toMillis(),
    }),
    receive,
    fail,
  );
}

export async function ensurePlayer(uid: string) {
  const target = wallet(uid);
  await gameTransaction(target, async (tx, existing) => {
    const account = await tx.get(doc(db(), 'accounts', uid));
    if (account.get('status') !== 'approved')
      throw Error('Hace falta un pase aprobado para jugar.');
    const name = account.get('name') as string;
    if (!existing.exists()) tx.set(target, { name, available: 100, inPlay: 0, lastQuestion: '' });
    else if (existing.get('name') !== name) tx.update(target, { name });
  });
}
export async function submitProposal(uid: string, slot: Slot, value: ProposalFields) {
  const target = proposalRef(uid, slot);
  const data = dataFor(value);
  await gameTransaction(target, (tx, snap) => {
    if (snap.exists() && !['returned', 'rejected'].includes(snap.get('status'))) {
      if (snap.get('status') === 'pending' && sameFields(fields(snap.data()), fields(data))) return;
      throw Error('Ese espacio de propuesta ya está ocupado.');
    }
    tx.set(target, { ...data, status: 'pending', note: '' });
  });
}
export async function reviewProposal(
  proposal: Proposal,
  decision: 'published' | 'returned' | 'rejected',
  note = '',
) {
  const target = proposalRef(proposal.owner, proposal.slot);
  const id = proposal.owner + '_' + proposal.slot;
  const cleanNote = note.trim();
  await gameTransaction(target, (tx, snap) => {
    if (!snap.exists() || !sameFields(fields(snap.data()), proposal))
      throw Error('La propuesta ha cambiado. Vuelve a revisarla.');
    if (snap.get('status') === decision && snap.get('note') === cleanNote) return;
    if (snap.get('status') !== 'pending') throw Error('Esta propuesta ya tiene una decisión.');
    if (decision === 'published') {
      tx.set(questionRef(id), {
        ...dataFor(proposal),
        owner: proposal.owner,
        slot: String(proposal.slot),
        status: 'open',
        winner: null,
      });
    }
    tx.update(target, { status: decision, note: cleanNote });
  });
}
export async function placeBet(uid: string, questionId: string, choice: number, stake: Stake) {
  const account = wallet(uid),
    target = betRef(uid, questionId);
  await gameTransaction(account, async (tx, balance) => {
    const [old, question] = await Promise.all([tx.get(target), tx.get(questionRef(questionId))]);
    if (old.exists()) {
      if (old.get('choice') === choice && old.get('stake') === stake) return;
      throw Error('Ya confirmaste una apuesta en esta pregunta.');
    }
    if (!balance.exists()) throw Error('Abre tu mesa para recibir las fichas iniciales.');
    if (!question.exists() || question.get('status') !== 'open')
      throw Error('La pregunta está cerrada.');
    if (
      ![5, 10, 20].includes(stake) ||
      !Number.isInteger(choice) ||
      choice < 0 ||
      choice >= question.get('options').length
    )
      throw Error('Elige una respuesta y una cantidad válida.');
    if (balance.get('available') < stake) throw Error('No tienes suficientes fichas disponibles.');
    tx.set(target, { choice, stake, status: 'pending', placedAt: serverTimestamp() });
    tx.update(account, {
      available: balance.get('available') - stake,
      inPlay: balance.get('inPlay') + stake,
      lastQuestion: questionId,
    });
  });
}
export async function closeQuestion(id: string) {
  const target = questionRef(id);
  await gameTransaction(target, (tx, question) => {
    if (!question.exists()) throw Error('Esta pregunta ya no está disponible.');
    if (question.get('status') === 'open') tx.update(target, { status: 'closed' });
  });
}
export async function settleQuestion(id: string, winner: number | null) {
  const target = questionRef(id);
  const status = winner === null ? 'cancelled' : 'resolved';
  // Freeze the result first. A retry after disconnection resumes only the outstanding bets.
  await gameTransaction(target, (tx, question) => {
    if (!question.exists()) throw Error('No se encuentra la pregunta.');
    if (question.get('status') === status && question.get('winner') === winner) return;
    if (!['open', 'closed'].includes(question.get('status')))
      throw Error('El resultado ya está confirmado.');
    if (
      winner !== null &&
      (!Number.isInteger(winner) || winner < 0 || winner >= question.get('options').length)
    )
      throw Error('Selecciona una de las respuestas de la pregunta.');
    tx.update(target, { status, winner });
  });
  // Every bettor has a persistent wallet. Reading this small roster avoids a collection-group index.
  const players = await getDocsFromServer(collection(db(), 'familyPlayers'));
  await Promise.all(
    players.docs.map((player) =>
      gameTransaction(player.ref, async (tx, balance) => {
        const bet = await tx.get(betRef(player.id, id));
        if (!bet.exists() || bet.get('status') !== 'pending') return;
        const stake = Number(bet.get('stake'));
        const outcome =
          winner === null ? 'refunded' : bet.get('choice') === winner ? 'won' : 'lost';
        const payout = outcome === 'refunded' ? stake : outcome === 'won' ? stake * 2 : 0;
        tx.update(bet.ref, { status: outcome, settledAt: serverTimestamp() });
        tx.update(player.ref, {
          available: balance.get('available') + payout,
          inPlay: balance.get('inPlay') - stake,
          lastQuestion: id,
        });
      }),
    ),
  );
}
