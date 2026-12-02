import { useState } from 'react';
import { submitProposal, type Player, type Proposal } from '../firebase/familyTable';
import { deadlineLabel, parseVegasInput, vegasInput } from './vegasTime';

const templates = ['¿A quién le irá mejor en el casino?', '¿Quién será la primera en irse a dormir?', '¿Cuánto tarda la abuela en gritar “pinta la bruja”?'];
export const proposalStatus = { pending: 'En revisión', returned: 'Para corregir', rejected: 'Rechazada', published: 'Publicada' };

export function ProposalForm({ uid, slot, players, previous }: {
  uid: string; slot: 1 | 2; players: Player[]; previous?: Proposal;
}) {
  const [prompt, setPrompt] = useState(previous?.prompt ?? '');
  const [criteria, setCriteria] = useState(previous?.criteria ?? '');
  const [options, setOptions] = useState(previous?.options.join('\n') ?? '');
  const [deadline, setDeadline] = useState(previous ? vegasInput(previous.closesAt) : '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [templateHint, setTemplateHint] = useState('');
  return <form className="game-form" onSubmit={async (event) => {
    event.preventDefault();
    const choices = options.split('\n').map((x) => x.trim()).filter(Boolean);
    const closesAt = parseVegasInput(deadline);
    if (choices.length < 2 || choices.length > 8 || choices.some((x) => x.length > 70) || new Set(choices.map((x) => x.toLocaleLowerCase('es'))).size !== choices.length) {
      setError('Escribe entre dos y ocho respuestas distintas, de hasta 70 caracteres cada una.'); return;
    }
    if (!Number.isFinite(closesAt) || closesAt <= Date.now()) { setError('Elige un cierre futuro en hora local de Las Vegas.'); return; }
    if (!prompt.trim() || !criteria.trim()) { setError('Completa la pregunta y cómo se decidirá el resultado.'); return; }
    setBusy(true); setError('');
    try { await submitProposal(uid, slot, { prompt: prompt.trim(), criteria: criteria.trim(), options: choices, closesAt }); }
    catch { setError('No se pudo enviar la propuesta. Comprueba el cierre, tu conexión y el estado de este espacio.'); }
    finally { setBusy(false); }
  }}>
    <label>Partir de un ejemplo
      <select defaultValue="" onChange={(e) => {
        const index = Number(e.target.value);
        if (!e.target.value) return;
        setPrompt(templates[index]); setCriteria('');
        setOptions(index === 2 ? 'Menos de 5 minutos\nDe 5 a menos de 15 minutos\n15 minutos o más' : players.map((p) => p.name).join('\n'));
        setTemplateHint(index === 2 ? 'Indica el día y el momento exacto en que empieza a correr el tiempo.' : 'Precisa el día, qué observaréis y cómo resolveréis un empate.');
      }}>
        <option value="">Escribir mi pregunta</option>
        {templates.map((value, i) => <option key={value} value={i}>{value}</option>)}
      </select>
    </label>
    {templateHint && <p>{templateHint}</p>}
    <label>Pregunta<input required value={prompt} maxLength={160} onChange={(e) => setPrompt(e.target.value)} /></label>
    <label>Respuestas, una por línea<textarea required rows={3} value={options} onChange={(e) => setOptions(e.target.value)} /></label>
    <label>¿Cómo se decidirá el resultado?<textarea required rows={2} maxLength={500} value={criteria} onChange={(e) => setCriteria(e.target.value)} /></label>
    <label>Cierre · hora de Las Vegas<input type="datetime-local" value={deadline} required onChange={(e) => setDeadline(e.target.value)} /></label>
    {previous && <small>Cierre anterior · {deadlineLabel(previous.closesAt)}</small>}
    <button className="button dark" disabled={busy}>{busy ? 'Enviando…' : 'Enviar a revisión'}</button>
    {error && <p role="alert">{error}</p>}
  </form>;
}
