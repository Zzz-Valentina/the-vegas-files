import { useEffect, useState } from 'react';
import { Title } from './TripUI';
import { BrideClue, BrideLetter } from './BrideNotes';
import {
  sameText,
  saveBrideMessage,
  watchBrideEditor,
  type MessageAction,
  type MessageKind,
  type MessageText,
  type MessageVersion,
} from '../firebase/brideMessages';
import '../styles/bride.css';

function MessageEditor({ kind, version }: { kind: MessageKind; version: MessageVersion }) {
  const [edit, setEdit] = useState<{ value: MessageText; base: MessageVersion }>();
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const stored = version.draft ?? version.published;
  const value = edit?.value ?? stored;
  const dirty = !sameText(value, stored);
  const published = Boolean(version.published.body.trim());
  const letter = kind === 'letter';
  const title = letter ? 'Carta' : 'Mensaje o pista';
  const conflict =
    edit &&
    (!sameText(edit.base.draft, version.draft) ||
      !sameText(edit.base.published, version.published));
  function change(field: keyof MessageText, text: string) {
    setFeedback('');
    setEdit({ value: { ...value, [field]: text }, base: edit?.base ?? version });
  }
  async function save(action: MessageAction) {
    if (busy) return;
    setBusy(true);
    setFeedback('');
    try {
      await saveBrideMessage(
        kind,
        action,
        {
          title: value.title.trim(),
          body: value.body.trim(),
          signature: value.signature.trim(),
        },
        edit?.base ?? version,
      );
      setEdit(undefined);
      setFeedback(
        action === 'draft'
          ? 'Borrador guardado.'
          : action === 'publish'
            ? 'Publicado para la novia.'
            : 'Publicación retirada. Puedes volver a editar el texto.',
      );
    } catch (error) {
      setFeedback(
        error instanceof Error && !('code' in error)
          ? error.message
          : 'No se pudo guardar. Comprueba tu conexión e inténtalo otra vez.',
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel bride-editor">
      <header className="section-title">
        <h2>{title}</h2>
        <span className="eyebrow">{published ? 'Publicado' : 'Borrador'}</span>
      </header>
      <p>
        {letter
          ? 'La novia podrá abrir la carta y leerla en su pase.'
          : 'Una pista breve que aparecerá en el inicio de la novia.'}
      </p>
      {published && version.draft && !sameText(stored, version.published) && (
        <p className="note">Hay una versión publicada y un borrador con cambios.</p>
      )}
      {!published && version.draft?.retired && !sameText(value, version.draft.retired) && (
        <button
          type="button"
          className="button soft"
          disabled={busy || dirty}
          onClick={() => {
            if (version.draft?.retired) setEdit({ value: version.draft.retired, base: version });
          }}
        >
          Editar el texto retirado
        </button>
      )}
      <form
        aria-label={title}
        onSubmit={(event) => {
          event.preventDefault();
          void save('draft');
        }}
      >
        <label>
          Título de la {letter ? 'carta' : 'pista'}
          <input
            maxLength={120}
            value={value.title}
            onChange={(event) => change('title', event.target.value)}
          />
        </label>
        <label>
          {letter ? 'Carta para la novia' : 'Pista para la novia'}
          <textarea
            maxLength={letter ? 2400 : 800}
            rows={letter ? 6 : 3}
            value={value.body}
            onChange={(event) => change('body', event.target.value)}
          />
        </label>
        {letter && (
          <label>
            Firma
            <input
              maxLength={160}
              value={value.signature}
              onChange={(event) => change('signature', event.target.value)}
            />
          </label>
        )}
        <section className="bride-editor-preview" aria-label="Vista previa del mensaje">
          <h3>Vista previa</h3>
          {value.body.trim() ? (
            letter ? (
              <BrideLetter {...value} />
            ) : (
              <BrideClue {...value} />
            )
          ) : (
            <p>Escribe tu mensaje para ver cómo quedará.</p>
          )}
        </section>
        {conflict && !busy && (
          <p role="status">
            Este mensaje cambió en otro dispositivo. Puedes recuperar la versión guardada para
            seguir editando.
          </p>
        )}
        <div className="access-links">
          <button className="button soft" disabled={busy || !dirty || !!conflict}>
            Guardar borrador
          </button>
          <button
            className="button dark"
            type="button"
            disabled={
              busy ||
              !!conflict ||
              !value.body.trim() ||
              (published && sameText(value, version.published) && !dirty)
            }
            onClick={() => void save('publish')}
          >
            Publicar para la novia
          </button>
          {published && (
            <button
              className="button soft"
              type="button"
              disabled={busy || dirty || !!conflict}
              onClick={() => void save('withdraw')}
            >
              Retirar publicación
            </button>
          )}
          {conflict && (
            <button
              className="button soft"
              type="button"
              disabled={busy}
              onClick={() => {
                setEdit(undefined);
                setFeedback('');
              }}
            >
              Recuperar versión guardada
            </button>
          )}
        </div>
        {dirty && published && !conflict && (
          <small>
            Guarda el borrador si quieres retirar la publicación y conservar tus cambios.
          </small>
        )}
      </form>
      {feedback && (
        <p className="feedback" role="status">
          {feedback}
        </p>
      )}
    </section>
  );
}

export function BrideMessages() {
  const [content, setContent] = useState<Record<MessageKind, MessageVersion>>();
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => watchBrideEditor(setContent, () => setError(true)), [attempt]);
  return (
    <>
      <Title kicker="Mensajes privados" title="Solo para la novia">
        Aquí preparas los mensajes que solo verá la novia. Puedes guardarlos y publicarlos cuando
        quieras.
      </Title>
      {error ? (
        <div className="panel">
          <p role="alert">No se han podido cargar los mensajes.</p>
          <button
            className="button soft"
            onClick={() => {
              setContent(undefined);
              setError(false);
              setAttempt(attempt + 1);
            }}
          >
            Volver a intentar
          </button>
        </div>
      ) : content ? (
        <div className="bride-editors">
          <MessageEditor kind="clue" version={content.clue} />
          <MessageEditor kind="letter" version={content.letter} />
        </div>
      ) : (
        <p role="status">Abriendo tus mensajes…</p>
      )}
    </>
  );
}
