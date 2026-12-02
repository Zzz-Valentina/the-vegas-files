import { Route, Routes, Link, Navigate, matchPath, useLocation, useParams } from 'react-router-dom';
import './styles/session.css';
import { SessionProvider, useSession } from './firebase/Session';
import { PrivateGuest } from './firebase/PrivateGuest';
import { PrivateAccess, AccountGate, SignOutButton } from './pages/PrivateAccess';
import { PrivateAdmin } from './pages/PrivateAdmin';
import { FamilyTable } from './game/FamilyTable';
import { LuckyPass } from './components/LuckyPass';
import { Title } from './components/TripUI';
import { AdminMore } from './pages/AdminMore';
import { BrideMessages } from './components/BrideMessages';
import { GuestSection } from './pages/GuestSection';
import { UserPreview } from './pages/UserPreview';
import { Landing } from './pages/Landing';
import { EmailActionPage } from './pages/EmailAction';
import { Header, RouteEffects, TripNav } from './components/Chrome';
import { Icon } from './components/Icon';
import { roleNames, type Audience } from './data/trip';

function Missing() {
  return (
    <section className="not-found">
      <Icon name="file" size={35} />
      <h1>Página sin localizar</h1>
      <p>Vuelve a la invitación para abrir uno de los archivos del viaje.</p>
      <Link className="button dark" to="/">
        Volver a la portada
      </Link>
    </section>
  );
}

function Travel() {
  const session = useSession();
  const { section } = useParams();
  if (session.phase !== 'ready' || session.account?.status !== 'approved') return <AccountGate />;
  const account = session.account;
  const admin = account.role === 'administradora';
  let content;
  if (admin) {
    // Older cover postcards used participant destinations for every signed-in role.
    if (section === 'preparativos' || section === 'perfil') {
      return <Navigate replace to={'/vista/invitada/' + section} />;
    }
    if (section === 'sorpresas') return <Navigate replace to="/viaje/solo-novia" />;
    if (section === 'mas') content = <AdminMore />;
    else if (section === 'mesa') content = <FamilyTable key={account.id} uid={account.id} admin />;
    else if (section === 'mi-pase') content = <><Title kicker="Pase de organizadora" title="Mi perfil">{account.name}</Title><LuckyPass uid={account.id} /></>;
    else if (section === 'solo-novia') content = <BrideMessages />;
    else if (
      [
        undefined,
        'invitadas',
        'itinerario',
        'vuelos',
        'anuncios',
        'informacion',
        'cuentas',
      ].includes(section)
    ) {
      content = <PrivateAdmin key={account.id} account={account} section={section} />;
    } else content = <Missing />;
  } else {
    if (section === 'anuncios') return <Navigate replace to="/viaje/informacion" />;
    content = (
      <PrivateGuest key={account.id + account.role} account={account}>
        <GuestSection section={section} account={account} fallback={<Missing />} />
      </PrivateGuest>
    );
  }
  return (
    <main id="contenido" tabIndex={-1} className="trip-main">
      <div className="panel-tools">
        <div className="trip-crumb">
          <Link to="/">Portada</Link>
          <Icon name="next" size={12} />
          <span>{roleNames[account.role]} · Pase privado</span>
        </div>
        {admin && (
          <nav aria-label="Vista de usuaria" className="preview-entry">
            <span>
              <Icon name="eye" size={16} />
              Vista de usuaria
            </span>
            <Link to="/vista/invitada">Invitada</Link>
            <Link to="/vista/novia">Novia</Link>
          </nav>
        )}
      </div>
      {content}
      {admin && !section && <>
        <LuckyPass uid={account.id} />
        <Link className="utility" to="/viaje/mesa"><Icon name="star" /><strong>La mesa familiar</strong><Icon name="next" size={16} /></Link>
      </>}
    </main>
  );
}

function previewContext(path: string) {
  const personal = matchPath('/vista/:audiencia/pase/:uid/:section?', path);
  const match = personal ?? matchPath('/vista/:audiencia/:section?', path);
  const audience = match?.params.audiencia;
  if (audience !== 'invitada' && audience !== 'novia') return undefined;
  const uid = personal?.params.uid;
  return {
    role: audience as Audience,
    base: '/vista/' + audience + (uid ? '/pase/' + encodeURIComponent(uid) : ''),
  };
}

function PrivateRoutes() {
  const { pathname, state } = useLocation();
  const { phase, account, user } = useSession();
  const onCover = pathname === '/';
  const checking = phase === 'loading';
  const approvedRole = account?.status === 'approved' ? account.role : undefined;
  const previewPath =
    onCover && typeof state?.previewFrom === 'string' ? state.previewFrom : pathname;
  const preview = approvedRole === 'administradora' ? previewContext(previewPath) : undefined;
  const role = preview?.role ?? approvedRole;
  const base = preview?.base ?? '/viaje';
  const returnLabel =
    approvedRole === 'administradora' && !preview ? 'Volver a mi panel' : 'Mi pase';
  return (
    <>
      <a href="#contenido" className="skip">
        Saltar al contenido
      </a>
      <Header
        privateRole={role}
        base={user ? base : undefined}
        checking={checking}
        action={
          checking ? (
            <span className="sr-only" role="status">
              Comprobando la sesión…
            </span>
          ) : user ? (
            onCover ? (
              <Link className="demo-trigger outline" to={preview ? previewPath : base}>
                {returnLabel}
              </Link>
            ) : (
              <SignOutButton />
            )
          ) : (
            <Link className="demo-trigger outline" to="/acceso">
              Mi acceso
            </Link>
          )
        }
      />
      <Routes>
        <Route
          path="/"
          element={
            <Landing
              base={user ? base : undefined}
              cta={user ? returnLabel : undefined}
              admin={role === 'administradora'}
            />
          }
        />
        <Route path="/acceso" element={<PrivateAccess key="login" mode="login" />} />
        <Route path="/registro" element={<PrivateAccess key="register" mode="register" />} />
        <Route path="/recuperar" element={<PrivateAccess key="reset" mode="reset" />} />
        <Route path="/cuenta-pendiente" element={<AccountGate />} />
        <Route path="/viaje/:section?" element={<Travel />} />
        <Route path="/vista/:audiencia/:section?" element={<UserPreview />} />
        <Route path="/vista/:audiencia/pase/:uid/:section?" element={<UserPreview />} />
        <Route
          path="*"
          element={
            <main id="contenido" tabIndex={-1}>
              <Missing />
            </main>
          }
        />
      </Routes>
      {role && <TripNav mobile privateRole={role} base={base} />}
      <RouteEffects />
    </>
  );
}
export default function PrivateApp() {
  const { pathname, search } = useLocation();
  if (pathname === '/auth/accion' || pathname === '/auth/accion/') {
    return (
      <>
        <Header
          checking
          action={
            <Link className="demo-trigger outline" to="/acceso">
              Mi acceso
            </Link>
          }
        />
        <EmailActionPage key={search} search={search} />
        <RouteEffects />
      </>
    );
  }
  return (
    <SessionProvider>
      <PrivateRoutes />
    </SessionProvider>
  );
}
