import { useEffect, useState } from 'react';
import { days } from '../data/trip';
import { fullDate } from '../data/selectors';
import type { DayPlan, DayPlans } from '../data/calendar';
import { samePlan, saveCalendarDay, watchCalendar, type PlanVersion } from '../firebase/calendar';

const empty: DayPlan = { clue: '', morePlans: false };

function EditDay({ date, version }: { date: string; version: PlanVersion }) {
  const [edit, setEdit] = useState<{ value: DayPlan; base: PlanVersion }>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const value = edit?.value ?? version.draft ?? version.published ?? empty;
  function change(update: Partial<DayPlan>) {
    setNotice('');
    setEdit({ value: { ...value, ...update }, base: edit?.base ?? version });
  }
  async function save(publish: boolean) {
    if (busy) return;
    setBusy(true);
    setNotice('');
    try {
      await saveCalendarDay(date, value, edit?.base ?? version, publish);
      setEdit(undefined);
      setNotice(
        publish ? 'Calendario actualizado para todas las participantes.' : 'Borrador guardado.',
      );
    } catch (error) {
      setNotice(
        error instanceof Error && !('code' in error)
          ? error.message
          : 'No se pudo guardar. Comprueba tu conexión.',
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <form
      className="calendar-edit"
      onSubmit={(event) => {
        event.preventDefault();
        void save(false);
      }}
    >
      <label>
        Pista del día
        <textarea
          rows={2}
          maxLength={400}
          value={value.clue}
          onChange={(event) => change({ clue: event.target.value })}
        />
      </label>
      <label className="calendar-toggle">
        <input
          type="checkbox"
          checked={value.morePlans}
          onChange={(event) => change({ morePlans: event.target.checked })}
        />
        Mostrar «Hay más planes para este día»
      </label>
      <div className="calendar-current">
        <strong>Visible para la familia</strong>
        <p>{version.published?.clue || 'Sin pista publicada.'}</p>
        {version.published?.morePlans && <p>Hay más planes para este día. Los iremos revelando.</p>}
        {version.draft && !samePlan(version.published, version.draft) && (
          <small>Hay un borrador pendiente de publicar.</small>
        )}
      </div>
      <div className="access-links">
        <button
          className="button dark"
          type="button"
          disabled={busy}
          onClick={() => void save(true)}
        >
          Publicar para todas
        </button>
        <button className="button soft" disabled={busy}>
          Guardar borrador
        </button>
        {edit && (
          <button
            className="button soft"
            type="button"
            disabled={busy}
            onClick={() => {
              setEdit(undefined);
              setNotice('');
            }}
          >
            Descartar edición
          </button>
        )}
      </div>
      {notice && <p role="status">{notice}</p>}
    </form>
  );
}

export default function CalendarEditor() {
  const [date, setDate] = useState(days[0]);
  const [drafts, setDrafts] = useState<DayPlans>();
  const [published, setPublished] = useState<DayPlans>();
  const [error, setError] = useState(false);
  useEffect(() => {
    const fail = () => setError(true);
    const draftStop = watchCalendar('calendarDrafts', setDrafts, fail);
    const publicationStop = watchCalendar('tripDays', setPublished, fail);
    return () => {
      draftStop();
      publicationStop();
    };
  }, []);
  return (
    <details className="panel calendar-editor">
      <summary>Pistas y planes por revelar</summary>
      <p>
        Elige lo que aparece junto a la agenda del día para todas las participantes, incluida Ana.
      </p>
      <label>
        Día de la pista
        <select value={date} onChange={(event) => setDate(event.target.value)}>
          {days.map((value) => (
            <option value={value} key={value}>
              {fullDate(value)}
            </option>
          ))}
        </select>
      </label>
      {error ? (
        <p role="alert">No se pudo consultar la agenda. Vuelve a abrir el itinerario.</p>
      ) : drafts && published ? (
        <EditDay
          key={date}
          date={date}
          version={{ draft: drafts[date], published: published[date] }}
        />
      ) : (
        <p role="status">Cargando las pistas…</p>
      )}
    </details>
  );
}
