import { collection, doc, onSnapshot, runTransaction } from 'firebase/firestore';
import type { BrideWelcome } from '../data/GuestContext';
import { firebaseServices } from './client';

export type MessageKind = 'clue' | 'letter';
export type MessageText = { title: string; body: string; signature: string };
type SavedDraft = MessageText & { retired?: MessageText };
export type MessageVersion = { draft?: SavedDraft; published: MessageText };
type EditorContent = Record<MessageKind, MessageVersion>;
type Drafts = Partial<Record<MessageKind, SavedDraft>>;
export type MessageAction = 'draft' | 'publish' | 'withdraw';

const emptyWelcome: BrideWelcome = {
  clueTitle: '',
  clue: '',
  letterTitle: '',
  letter: '',
  signature: '',
};

function publishedRef() {
  return doc(firebaseServices().db, 'published/novia/welcome/message');
}
function publishedText(kind: MessageKind, welcome: BrideWelcome): MessageText {
  return kind === 'clue'
    ? { title: welcome.clueTitle, body: welcome.clue, signature: '' }
    : { title: welcome.letterTitle, body: welcome.letter, signature: welcome.signature };
}
export function sameText(a?: MessageText, b?: MessageText) {
  return a?.title === b?.title && a?.body === b?.body && a?.signature === b?.signature;
}

export function watchBrideEditor(receive: (value: EditorContent) => void, fail: () => void) {
  let published: BrideWelcome | undefined;
  let drafts: Drafts | undefined;
  const notify = () => {
    if (published && drafts) {
      receive({
        clue: { draft: drafts.clue, published: publishedText('clue', published) },
        letter: { draft: drafts.letter, published: publishedText('letter', published) },
      });
    }
  };
  const options = { includeMetadataChanges: true };
  const stopPublished = onSnapshot(
    publishedRef(),
    options,
    (snap) => {
      if (snap.metadata.fromCache || snap.metadata.hasPendingWrites) return;
      published = { ...emptyWelcome, ...snap.data() };
      notify();
    },
    fail,
  );
  const stopDrafts = onSnapshot(
    collection(firebaseServices().db, 'brideDrafts'),
    options,
    (snap) => {
      if (snap.metadata.fromCache || snap.metadata.hasPendingWrites) return;
      drafts = {};
      for (const draft of snap.docs) {
        if (draft.id === 'clue' || draft.id === 'letter')
          drafts[draft.id] = draft.data() as SavedDraft;
      }
      notify();
    },
    fail,
  );
  return () => {
    stopPublished();
    stopDrafts();
  };
}

export async function saveBrideMessage(
  kind: MessageKind,
  action: MessageAction,
  next: MessageText,
  expected: MessageVersion,
) {
  const db = firebaseServices().db;
  const draftRef = doc(db, 'brideDrafts', kind);
  const projection = publishedRef();
  await runTransaction(db, async (tx) => {
    const [draftSnap, publishedSnap] = await Promise.all([tx.get(draftRef), tx.get(projection)]);
    const draft = draftSnap.data() as SavedDraft | undefined;
    const welcome = { ...emptyWelcome, ...publishedSnap.data() };
    const published = publishedText(kind, welcome);
    if (!sameText(draft, expected.draft) || !sameText(published, expected.published)) {
      throw new Error(
        'El mensaje ha cambiado en otro dispositivo. Revisa la versión guardada antes de continuar.',
      );
    }
    if (action === 'publish' && !next.body.trim())
      throw new Error('Escribe un mensaje antes de publicarlo.');
    // A newer draft and the copy being retired can contain different text. Keep both privately.
    const working = action === 'withdraw' ? (draft ?? published) : next;
    const retired = action === 'withdraw' ? published : draft?.retired;
    tx.set(draftRef, {
      title: working.title,
      body: working.body,
      signature: working.signature,
      ...(retired && !sameText(working, retired) ? { retired } : {}),
    });
    if (action === 'draft') return;

    // Keep the historical document as the only bride-facing projection. Edit only this item's fields.
    const text = action === 'withdraw' ? { title: '', body: '', signature: '' } : next;
    if (kind === 'clue') {
      welcome.clueTitle = text.title;
      welcome.clue = text.body;
    } else {
      welcome.letterTitle = text.title;
      welcome.letter = text.body;
      welcome.signature = text.signature;
    }
    tx.set(projection, welcome);
  });
}
