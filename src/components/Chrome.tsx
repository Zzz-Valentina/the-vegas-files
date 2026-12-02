import { useEffect, useRef, useState, type ReactNode } from 'react';
import { demoEnabled } from '../data/environment';
import { Link, useLocation, useMatch, useNavigate } from 'react-router-dom';
import { roleNames, type Role } from '../data/trip';
import { Icon, Spark } from './Icon';

export function Brand({ home = '/' }: { home?: string }) {
  return (
    <Link
      className="brand"
      to={home}
      aria-label={home === '/' ? 'The Vegas Files, portada' : 'The Vegas Files, inicio'}
    >
      <Spark size={35} />
      <span>THE VEGAS FILES</span>
    </Link>
  );
}
const choices: { role: Role; icon: string; text: string }[] = [
  { role: 'invitada', icon: 'ticket', text: 'Tu pase, tus vuelos y la maleta.' },
  { role: 'novia', icon: 'heart', text: 'Las pistas que han preparado para ti.' },
  { role: 'administradora', icon: 'layers', text: 'Invitadas, vuelos y revelaciones.' },
];
export function DemoPicker({
  text = 'Modo demo',
  variant = 'outline',
}: {
  text?: string;
  variant?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const navigate = useNavigate();
  if (!demoEnabled) return null;
  return (
    <>
      <button
        type="button"
        className={'demo-trigger ' + variant}
        aria-haspopup="dialog"
        onClick={() => ref.current?.showModal()}
      >
        {variant !== 'plain' && <Icon name="layers" size={16} />}
        <span>{text}</span>
        {variant === 'outline' && <Icon name="down" size={13} />}
      </button>
      <dialog
        ref={ref}
        className="demo-dialog"
        aria-label="Elegir perfil de demostración"
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            const r = e.currentTarget.getBoundingClientRect();
            if (
              e.clientX < r.left ||
              e.clientX > r.right ||
              e.clientY < r.top ||
              e.clientY > r.bottom
            )
              ref.current?.close();
          }
        }}
      >
        <div className="dialog-top">
          <span className="eyebrow">
            <Icon name="layers" size={16} /> Modo demo
          </span>
          <button
            aria-label="Cerrar selector"
            className="icon-btn"
            onClick={() => ref.current?.close()}
          >
            <Icon name="close" />
          </button>
        </div>
        <h2>Elige tu pase</h2>
        <p>
          Cualquiera puede explorar los tres perfiles ficticios. Los cambios se borran al recargar.
        </p>
        <div className="role-list">
          {choices.map((c) => (
            <button
              key={c.role}
              onClick={() => {
                ref.current?.close();
                navigate('/demo/' + c.role);
              }}
            >
              <span className={'role-icon ' + c.role}>
                <Icon name={c.icon} />
              </span>
              <span>
                <strong>{roleNames[c.role]}</strong>
                <small>{c.text}</small>
              </span>
              <Icon name="next" size={16} />
            </button>
          ))}
        </div>
      </dialog>
    </>
  );
}
type Navigation = { privateRole?: Role; base?: string };
export function Header({
  privateRole,
  base,
  checking,
  action,
}: Navigation & { checking?: boolean; action?: ReactNode } = {}) {
  const { pathname, hash } = useLocation();
  const routeMatch = useMatch('/demo/:role/*');
  const match =
    demoEnabled && routeMatch?.params.role && Object.hasOwn(roleNames, routeMatch.params.role);
  return (
    <header className="top">
      <div className="top-inner">
        <Brand home={base ?? (match ? '/demo/' + routeMatch?.params.role : '/')} />
        {match || privateRole ? (
          <div className="inside-nav">
            <TripNav privateRole={privateRole} base={base} />
          </div>
        ) : checking ? null : (
          <nav className="cover-nav" aria-label="Secciones de la portada">
            {[
              ['Portada', ''],
              ['El viaje', '#viaje'],
              ['Los archivos', '#archivos'],
            ].map(([label, anchor]) => (
              <Link
                className={pathname === '/' && hash === anchor ? 'selected' : ''}
                key={label}
                to={'/' + anchor}
              >
                {label}
              </Link>
            ))}
          </nav>
        )}
        {action === undefined ? <DemoPicker /> : action}
      </div>
    </header>
  );
}
export function TripNav({
  mobile = false,
  privateRole,
  base: contextBase,
}: Navigation & { mobile?: boolean }) {
  const { pathname } = useLocation();
  const match = useMatch('/demo/:role/*');
  const role = privateRole ?? match?.params.role;
  const base = contextBase ?? (privateRole ? '/viaje' : '/demo/' + role);
  const section = pathname.replace(/\/$/, '').slice(base.length);
  const entries =
    role === 'administradora'
      ? privateRole
        ? [
            ['Resumen', '', 'grid'],
            ['Itinerario', '/itinerario', 'calendar'],
            ['Invitadas', '/invitadas', 'users'],
            ['Cuentas', '/cuentas', 'file'],
            ['Más', '/mas', 'layers'],
          ]
        : [
            ['Resumen', '', 'grid'],
            ['Invitadas', '/invitadas', 'users'],
            ['Vuelos', '/vuelos', 'plane'],
            ['Itinerario', '/itinerario', 'calendar'],
            ['Avisos', '/anuncios', 'bell'],
          ]
      : [
          ['Inicio', '', 'home'],
          ['Itinerario', '/itinerario', 'calendar'],
          ['Preparativos', '/preparativos', 'bag'],
          ...(privateRole ? [['La mesa', '/mesa', 'star']] : []),
          ['Mi perfil', '/perfil', 'user'],
        ];
  return (
    <nav
      aria-label={mobile ? 'Navegación inferior' : 'Navegación del viaje'}
      className={mobile ? 'bottom-nav' : 'trip-nav'}
    >
      {entries.map(([label, path, icon]) => {
        const active =
          pathname !== '/' &&
          (section === path ||
            (role === 'administradora' &&
              path === '/mas' &&
              ['/vuelos', '/anuncios', '/informacion', '/solo-novia', '/mesa', '/mi-pase'].includes(section)) ||
            (role !== 'administradora' &&
              path === '/perfil' &&
              ['/vuelos', '/cuentas'].includes(section)) ||
            (role !== 'administradora' &&
              path === '' &&
              ['/sorpresas', '/informacion'].includes(section)));
        return (
          <Link
            key={path}
            to={base + path}
            className={active ? 'active' : undefined}
            aria-current={active ? 'page' : undefined}
          >
            {mobile && <Icon name={icon} size={20} />}
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
export function RouteEffects() {
  const { pathname, hash } = useLocation();
  const previous = useRef(pathname);
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
    else window.scrollTo({ top: 0, behavior: 'instant' });
    if (previous.current !== pathname) {
      document.querySelector<HTMLElement>('main')?.focus({ preventScroll: true });
      previous.current = pathname;
    }
    const heading = document.querySelector('h1')?.textContent?.trim();
    document.title =
      pathname === '/'
        ? 'The Vegas Files · Un viaje en familia'
        : (heading || 'El viaje') + ' · The Vegas Files';
  }, [pathname, hash]);
  return null;
}
export function Footer({ home }: { home?: string }) {
  return (
    <footer className="footer">
      <div className="footer-inner">
        <Brand home={home} />
        <span>
          Las Vegas, Nevada <i /> Marzo de 2027
        </span>
      </div>
    </footer>
  );
}
export function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}
