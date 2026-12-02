import { useEffect, useRef, useState } from 'react';
import { discoverLuckyNumber, watchLuckyNumber } from '../firebase/lucky';
import { Spark } from './Icon';
import '../styles/lucky.css';

export function LuckyPass({ uid, preview = false }: { uid?: string; preview?: boolean }) {
  const [number, setNumber] = useState<number | null>();
  const [phase, setPhase] = useState<'idle' | 'saving' | 'spinning'>('idle');
  const [chosen, setChosen] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const lock = useRef(false);
  useEffect(() => {
    if (!uid) return;
    return watchLuckyNumber(uid, setNumber, () => setError('No se pudo consultar tu número.'));
  }, [uid, attempt]);
  useEffect(() => {
    if (phase !== 'spinning') return;
    const timer = window.setTimeout(() => setPhase('idle'), 1800);
    return () => window.clearTimeout(timer);
  }, [phase]);
  async function reveal(skip: boolean) {
    if (preview || !uid || lock.current) return;
    lock.current = true;
    setPhase('saving');
    setError('');
    try {
      const saved = await discoverLuckyNumber(uid);
      setChosen(saved);
      setNumber(saved);
      setPhase(skip || window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'idle' : 'spinning');
    } catch {
      setError('No se pudo confirmar tu número. Comprueba tu conexión y vuelve a intentarlo.');
      setPhase('idle');
    } finally { lock.current = false; }
  }
  if (preview && !uid) return null;
  const revealed = !!number && phase === 'idle';
  return (
    <section className={'lucky-pass' + (revealed ? ' revealed' : '')} aria-label="Número de la suerte">
      {revealed ? <strong className="lucky-medallion">{number}</strong> : (
        <div className="wheel-frame" aria-hidden="true">
          <div className="vegas-wheel" style={{ transform: chosen ? 'rotate(' + (1080 - (chosen - 1) * 10) + 'deg)' : undefined }}>
            {Array.from({ length: 36 }, (_, i) => <span key={i} style={{transform: 'rotate(' + i * 10 + 'deg)'}}>{i + 1}</span>)}
            <Spark size={25} />
          </div>
        </div>
      )}
      <div className="lucky-copy">
        <p className="eyebrow">Número de la suerte</p>
        <h2>{revealed ? 'Tu número de la suerte es… ' + number : 'Tu suerte empieza aquí'}</h2>
        {revealed ? <p>Este número forma parte de tu pase.</p> : preview ? <p>La participante descubrirá su número en su propio pase.</p> : number === undefined ? (
          error ? <button className="button soft" onClick={() => {setError(''); setAttempt(attempt + 1);}}>Reintentar</button> : <p role="status">Consultando tu pase…</p>
        ) : phase === 'spinning' ? <button className="button soft" onClick={() => setPhase('idle')}>Ver mi resultado</button> : (
          <div className="lucky-actions">
            <button className="button dark" disabled={phase !== 'idle'} onClick={() => void reveal(false)}>{phase === 'saving' ? 'Guardando…' : 'Descubrir mi número'}</button>
            <button className="lucky-skip" disabled={phase !== 'idle'} onClick={() => void reveal(true)}>Omitir animación</button>
          </div>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
    </section>
  );
}
