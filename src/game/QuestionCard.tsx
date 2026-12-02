import { useState } from 'react';
import { closeQuestion, placeBet, settleQuestion, type Question, type Bet, type Player } from '../firebase/familyTable';
import { deadlineLabel } from './vegasTime';

export function QuestionCard({ question: q, player, bet, admin, readOnly, now }: {
  question: Question; player?: Player; bet?: Bet; admin: boolean; readOnly: boolean; now: number;
}) {
  const [choice, setChoice] = useState('');
  const [stake, setStake] = useState<5|10|20>(10);
  const [review, setReview] = useState(false);
  const [result, setResult] = useState('');
  const [confirmResult, setConfirmResult] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const open = q.status === 'open' && q.closesAt > now;
  const final = q.status === 'resolved' || q.status === 'cancelled';
  async function change(action: () => Promise<unknown>, success: string) {
    setBusy(true); setMessage('');
    try { await action(); setMessage(success); }
    catch { setMessage('No se confirmó la operación. Revisa el estado, el saldo y la conexión antes de reintentar.'); }
    finally { setBusy(false); }
  }
  const outcome = result === 'refund' ? null : Number(result);
  return <article className="panel game-question">
    <p className="eyebrow">{final ? (q.status === 'cancelled' ? 'Cancelada' : 'Resultado confirmado') : open ? 'Apuestas abiertas' : 'Apuestas cerradas'}</p>
    <h3>{q.prompt}</h3><p>{q.criteria}</p><small>Cierre · {deadlineLabel(q.closesAt)}</small>
    {final && <p className="game-outcome">{q.winner === null ? 'Se devuelven las fichas apostadas.' : 'Respuesta ganadora · ' + q.options[q.winner]}</p>}
    {bet ? <p className={'game-slip ' + bet.status}>Tu apuesta · {q.options[bet.choice]} · {bet.stake} fichas</p> :
      open && !readOnly && player ? <div className="game-form">
        <label>Tu respuesta<select value={choice} disabled={review} onChange={(e) => setChoice(e.target.value)}>
          <option value="">Elige una respuesta</option>{q.options.map((x, i) => <option value={i} key={i}>{x}</option>)}
        </select></label>
        <fieldset className="game-stakes" disabled={review}><legend>Fichas a apostar</legend>
          {([5,10,20] as const).map((value) => <button key={value} type="button" aria-pressed={stake === value} disabled={player.available < value} onClick={() => setStake(value)}>{value}</button>)}
        </fieldset>
        {review ? <>
          <p>Tu elección es «{q.options[Number(choice)]}». Apuestas {stake} fichas. Si aciertas, recibirás {stake * 2} fichas en total.</p>
          <div className="game-buttons"><button className="button dark" disabled={busy || player.available < stake} onClick={() => void change(() => placeBet(player.uid, q.id, Number(choice), stake), 'Apuesta confirmada.')}>Confirmar apuesta</button>
          <button className="button soft" disabled={busy} onClick={() => setReview(false)}>Volver</button></div>
        </> : <button className="button dark" disabled={choice === '' || player.available < stake || busy} onClick={() => setReview(true)}>Revisar apuesta</button>}
      </div> : <ul>{q.options.map((x, i) => <li key={i}>{x}</li>)}</ul>}
    {admin && !final && <details className="game-manage" open={open ? undefined : true}><summary>Gestionar pregunta</summary>
      {open && <button className="button soft" disabled={busy} onClick={() => void change(() => closeQuestion(q.id), 'Apuestas cerradas.')}>Cerrar apuestas ahora</button>}
      <label>Resultado<select aria-label="Resultado" value={result} disabled={confirmResult} onChange={(e) => setResult(e.target.value)}>
        <option value="">Selecciona el resultado</option>{q.options.map((x, i) => <option value={i} key={i}>{x}</option>)}
        <option value="refund">Cancelar y devolver fichas</option>
      </select></label>
      {confirmResult ? <><p>{outcome === null ? 'Se devolverá cada apuesta.' : 'Respuesta ganadora · ' + q.options[outcome]}</p>
        <div className="game-buttons"><button className="button dark" disabled={busy} onClick={() => void change(() => settleQuestion(q.id, outcome), 'Liquidación completada.')}>Confirmar resultado</button>
        <button className="button soft" disabled={busy} onClick={() => setConfirmResult(false)}>Volver</button></div></> :
      <button className="button soft" disabled={busy || result === ''} onClick={() => setConfirmResult(true)}>Revisar resultado</button>}
    </details>}
    {admin && final && <button className="button soft" disabled={busy} onClick={() => void change(() => settleQuestion(q.id, q.winner), 'Todas las apuestas están liquidadas.')}>Comprobar liquidación</button>}
    {message && <p role="status">{message}</p>}
  </article>;
}
