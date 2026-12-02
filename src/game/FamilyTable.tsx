import { useEffect, useState } from 'react';
import { Title } from '../components/TripUI';
import { useClock } from '../components/Chrome';
import { watchRoster } from '../firebase/accounts';
import {
  ensurePlayer, reviewProposal, watchBets, watchPlayers, watchProposals, watchQuestions,
  type Bet, type Player, type Proposal, type Question,
} from '../firebase/familyTable';
import { ProposalForm, proposalStatus } from './ProposalForm';
import { QuestionCard } from './QuestionCard';
import { deadlineLabel } from './vegasTime';
import './table.css';

function ProposalReview({ proposal, player }: { proposal: Proposal; player?: Player }) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  async function review(decision: 'published' | 'returned' | 'rejected') {
    setBusy(true); setMessage('');
    try { await reviewProposal(proposal, decision, note.trim()); }
    catch { setMessage('No se pudo guardar la revisión. Comprueba el cierre y si la propuesta ya fue revisada.'); }
    finally { setBusy(false); }
  }
  return <article className="game-review">
    <p className="eyebrow">{player?.name ?? 'Pase familiar'}</p><h3>{proposal.prompt}</h3>
    <p>{proposal.criteria}</p><ul>{proposal.options.map((x, i) => <li key={i}>{x}</li>)}</ul>
    <small>Cierre · {deadlineLabel(proposal.closesAt)}</small>
    <label>Nota para la participante<input value={note} maxLength={240} onChange={(e) => setNote(e.target.value)} /></label>
    <div className="game-buttons">
      <button className="button dark" disabled={busy || proposal.closesAt <= Date.now()} onClick={() => void review('published')}>Aprobar y publicar</button>
      <button className="button soft" disabled={busy} onClick={() => void review('returned')}>Devolver para corregir</button>
      <button className="button soft" disabled={busy} onClick={() => void review('rejected')}>Rechazar</button>
    </div>{message && <p role="status">{message}</p>}
  </article>;
}

export function FamilyTable({ uid, preview = false, admin = false }: { uid?: string; preview?: boolean; admin?: boolean }) {
  const [players, setPlayers] = useState<Player[]>([]);
  const [questions, setQuestions] = useState<Question[]>();
  const [bets, setBets] = useState<Bet[]>([]);
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const now = useClock().getTime();
  useEffect(() => {
    let active = true;
    const fail = () => { if (active) setError('No se pudo sincronizar la mesa. Revisa tu conexión.'); };
    const stops = [watchPlayers(setPlayers, fail), watchQuestions(setQuestions, fail)];
    if (uid) stops.push(watchBets(uid, setBets, fail), watchProposals(admin ? null : uid, setProposals, fail));
    if (!preview && uid) {
      if (admin) {
        stops.push(watchRoster((accounts, confirmed) => {
          if (confirmed) void Promise.all(accounts.filter((a) => a.status === 'approved').map((a) => ensurePlayer(a.id))).catch(fail);
        }, fail));
      } else void ensurePlayer(uid).catch(fail);
    }
    return () => { active = false; stops.forEach((stop) => stop()); };
  }, [admin, preview, uid, attempt]);
  const self = players.find((p) => p.uid === uid);
  const mine = proposals.filter((p) => p.owner === uid);
  const ranking = [...players].sort((a,b) => (b.available + b.inPlay) - (a.available + a.inPlay) || a.name.localeCompare(b.name, 'es'));
  const pending = proposals.filter((p) => p.status === 'pending');
  return <div className="family-table">
    <Title kicker="Club de predicciones" title="La mesa familiar">¿Quién conoce mejor a esta familia?</Title>
    <section className="chip-balance" aria-label="Saldo de fichas">
      <div className="chip-emblem" aria-hidden="true">✦</div>
      <div><p>Disponibles</p><strong>{self?.available ?? '—'}</strong></div>
      <div><p>En juego</p><strong>{self?.inPlay ?? '—'}</strong></div>
      <small>Cada pase empieza con 100 fichas virtuales sin valor monetario.</small>
    </section>
    {error && <div role="alert">{error} <button className="button soft" onClick={() => {setError(''); setAttempt(attempt + 1);}}>Reintentar</button></div>}
    <section className="table-section"><h2>Preguntas de la familia</h2>
      <p className="game-example">Apuestas 10 fichas. Si aciertas, recibirás 20 fichas en total.</p>
      {questions?.length ? <div className="question-list">{questions.map((q) => <QuestionCard key={q.id} question={q} player={self} readOnly={preview} admin={admin} now={now} bet={bets.find((b) => b.questionId === q.id)} />)}</div> :
        <p className="panel">{questions ? 'Aquí aparecerán las preguntas que apruebe la organizadora.' : 'Consultando preguntas…'}</p>}
    </section>
    {admin && <section className="table-section panel"><h2>Revisión de propuestas</h2>
      {pending.length ? pending.map((p) => <ProposalReview key={p.owner + p.slot} proposal={p} player={players.find((person) => person.uid === p.owner)} />) : <p>No hay propuestas pendientes.</p>}
    </section>}
    <section className="table-section panel"><h2>Tus propuestas: {mine.length}/2</h2>
      {([1,2] as const).map((slot) => {
        const p = mine.find((item) => item.slot === slot);
        const editable = !p || p.status === 'returned' || p.status === 'rejected';
        return <details className="proposal-slot" key={slot + (p?.status ?? '')}>
          <summary>{p ? p.prompt + ' · ' + proposalStatus[p.status] : 'Proponer una pregunta · Espacio ' + slot}</summary>
          {p?.note && <p>Nota de la organizadora · {p.note}</p>}
          {editable && !preview && uid ? <ProposalForm uid={uid} slot={slot} players={ranking} previous={p} /> :
            <p>{p ? p.criteria : 'La participante puede enviar dos propuestas desde su pase.'}</p>}
        </details>;
      })}
    </section>
    <section className="table-section panel"><h2>Clasificación familiar</h2>
      <p>Fichas disponibles y en juego.</p>
      <ol className="game-ranking">{ranking.map((p, index) => <li key={p.uid}>
        <span>{index && p.available + p.inPlay === ranking[index-1].available + ranking[index-1].inPlay ? '=' : index + 1}</span>
        <strong>{p.name}</strong><b>{p.available + p.inPlay}</b>
      </li>)}</ol>
    </section>
    <section className="table-section panel"><h2>Mis movimientos</h2>
      {self && <p>Entrega inicial · +100 fichas</p>}
      {[...bets].sort((a, b) => (b.settledAt ?? b.placedAt) - (a.settledAt ?? a.placedAt)).map((b) => {
        const q = questions?.find((item) => item.id === b.questionId);
        return <div key={b.questionId} className={'game-slip ' + b.status}>
          <strong>{q?.prompt ?? 'Predicción familiar'}</strong><p>{q?.options[b.choice]} · Apuesta de {b.stake} fichas</p>
          <small>{deadlineLabel(b.placedAt)}</small>
          <p>{b.status === 'won' ? '¡Acertaste! Premio de ' + b.stake * 2 + ' fichas en total.' : b.status === 'refunded' ? 'Devolución · +' + b.stake + ' fichas' : b.status === 'lost' ? 'Sin premio · −' + b.stake + ' fichas' : 'Pendiente del resultado'}</p>
          {b.settledAt && <small>{deadlineLabel(b.settledAt)}</small>}
        </div>;
      })}
    </section>
  </div>;
}
