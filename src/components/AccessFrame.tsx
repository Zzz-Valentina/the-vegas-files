import { art } from '../data/assets';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Icon, Spark } from './Icon';
export function AccessFrame({
  title,
  label,
  icon = 'ticket',
  children,
}: {
  title: string;
  label: string;
  icon?: string;
  children: ReactNode;
}) {
  return (
    <main className="access-page" id="contenido" tabIndex={-1}>
      <div className="access-layout">
        <aside className="access-print" aria-label="Postal ilustrada de Nevada">
          <img alt="" src={art('desert.webp')} />
          <div>
            <Spark />
            <p>Greetings from</p>
            <strong>NEVADA</strong>
          </div>
        </aside>
        <section className="access-form">
          <Link className="backlink" to="/">
            <Icon name="back" size={15} />
            Portada
          </Link>
          <p className="eyebrow">
            <Icon name={icon} size={17} />
            {label}
          </p>
          <h1>{title}</h1>
          {children}
        </section>
      </div>
    </main>
  );
}
