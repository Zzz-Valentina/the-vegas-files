import { Icon, Spark } from './Icon';

export function BrideClue({ title, body }: { title?: string; body?: string }) {
  if (!body?.trim()) return null;
  return (
    <article className="clue">
      <Spark />
      <span className="eyebrow">Pista de bienvenida</span>
      <h2>{title || 'Tu pista'}</h2>
      <p>{body}</p>
    </article>
  );
}

export function BrideLetter({
  title,
  body,
  signature,
}: {
  title?: string;
  body?: string;
  signature?: string;
}) {
  if (!body?.trim()) return null;
  return (
    <details className="letter">
      <summary>
        <span className="circle-icon">
          <Icon name="mail" />
        </span>
        <span>
          <small className="eyebrow">Solo para la novia</small>
          <strong>{title || 'Una carta para ti'}</strong>
        </span>
        <Icon name="down" />
      </summary>
      <div className="letter-body">
        <p>{body}</p>
        {signature && <em>{signature}</em>}
      </div>
    </details>
  );
}
