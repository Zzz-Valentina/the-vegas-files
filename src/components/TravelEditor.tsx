import { useState, type FormEvent } from 'react';
import type { Flight } from '../data/trip';

export interface TextField<T> {
  name: keyof T & string;
  label: string;
  required?: boolean;
  type?: 'date' | 'time' | 'textarea' | 'url';
  limit?: number;
  min?: string;
  max?: string;
}
export function TravelEditor<T extends object>({
  title,
  fields,
  value,
  onSave,
  note,
}: {
  title: string;
  fields: TextField<T>[];
  value?: T;
  onSave: (next: T, previous?: T) => Promise<void>;
  note?: string;
}) {
  const [opened, setOpened] = useState<{ initial?: T; save: typeof onSave } | null>(null);
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState('');
  function begin() {
    setMessage('');
    setOpened({ initial: value, save: onSave });
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!opened || busy) return;
    const values = new FormData(event.currentTarget);
    const next = Object.fromEntries(
      fields.map((f) => [f.name, String(values.get(f.name) ?? '').trim()]),
    ) as T;
    if (fields.some((f) => f.required && !next[f.name])) {
      setMessage('Completa los campos obligatorios.');
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      await opened.save(next, opened.initial);
      setOpened(null);
      setMessage('Cambios guardados.');
    } catch (e) {
      setMessage(
        e instanceof Error && !('code' in e)
          ? e.message
          : 'No se pudo guardar. Comprueba tu conexión y tus permisos.',
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="travel-editor">
      {opened ? (
        <form onSubmit={submit} className="panel" aria-label={title}>
          <h3>{title}</h3>
          {note && <p>{note}</p>}
          {fields.map((f) => (
            <label key={f.name}>
              {f.label}
              {f.type === 'textarea' ? (
                <textarea
                  name={f.name}
                  defaultValue={String(opened.initial?.[f.name] ?? '')}
                  rows={3}
                  maxLength={f.limit ?? 160}
                  required={f.required}
                />
              ) : (
                <input
                  name={f.name}
                  type={f.type ?? 'text'}
                  min={f.min}
                  max={f.max}
                  maxLength={f.limit ?? 160}
                  defaultValue={String(opened.initial?.[f.name] ?? '')}
                  required={f.required}
                />
              )}
            </label>
          ))}
          <div className="access-links">
            <button className="button dark" disabled={busy}>
              {busy ? 'Guardando…' : 'Guardar cambios'}
            </button>
            <button
              className="button soft"
              type="button"
              disabled={busy}
              onClick={() => {
                setOpened(null);
                setMessage('');
              }}
            >
              Cancelar
            </button>
          </div>
        </form>
      ) : (
        <button className="button soft" onClick={begin}>
          {title}
        </button>
      )}
      {message && (
        <p role="status" className="feedback">
          {message}
        </p>
      )}
    </div>
  );
}
const flightFields: TextField<Flight>[] = [
  { name: 'airline', label: 'Aerolínea', required: true, limit: 80 },
  { name: 'code', label: 'Número de vuelo', required: true, limit: 30 },
  { name: 'from', label: 'Origen', required: true, limit: 100 },
  { name: 'to', label: 'Destino', required: true, limit: 100 },
  { name: 'date', label: 'Fecha del vuelo', type: 'date', required: true },
  { name: 'time', label: 'Hora en Las Vegas', type: 'time', required: true },
  { name: 'terminal', label: 'Terminal', limit: 80 },
  { name: 'transfer', label: 'Traslado', type: 'textarea', limit: 500 },
];
export function FlightEditor({
  flight,
  onSave,
}: {
  flight?: Flight;
  onSave: (next: Flight, previous?: Flight) => Promise<void>;
}) {
  return (
    <TravelEditor
      title={flight ? 'Editar vuelo' : 'Registrar vuelo'}
      fields={flightFields}
      value={flight}
      onSave={onSave}
    />
  );
}
