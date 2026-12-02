import { Route, Routes, Link, useLocation, useParams } from 'react-router-dom';
import './styles/session.css';
import { SessionProvider, useSession } from './firebase/Session';
import { PrivateGuest, EditName } from './firebase/PrivateGuest';
import { PrivateAccess, AccountGate, SignOutButton } from './pages/PrivateAccess';
import { PrivateAdmin } from './pages/PrivateAdmin';
import { EmailActionPage } from './pages/EmailAction';
import { PrivateLedgerPage } from './ledger/PrivateLedgerPage';
import { Header, RouteEffects, TripNav } from './components/Chrome';
import { Icon } from './components/Icon';
import { roleNames } from './data/trip';
import {
  GuestHome,
  Itinerary,
  Packing,
  PersonalFlights,
  Profile,
  Surprises,
  Info,
} from './pages/Guest';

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
  const guestPages: Record<string, React.ReactNode> = {
    '': <GuestHome />,
    cuentas: <PrivateLedgerPage account={account} />,
    itinerario: <Itinerary />,
    preparativos: <Packing />,
    vuelos: <PersonalFlights />,
    perfil: (
      <Profile>
        <EditName account={account} />
      </Profile>
    ),
    sorpresas: <Surprises />,
    informacion: <Info />,
  };
  return (
    <>
      <main id="contenido" tabIndex={-1} className="trip-main">
        <div className="trip-crumb">
          <Link to="/">Portada</Link>
          <Icon name="next" size={12} />
          <span>{roleNames[account.role]} · Pase privado</span>
        </div>
        {admin ? (
          [undefined, 'invitadas', 'itinerario', 'vuelos', 'anuncios', 'cuentas'].includes(section) ? (
            <PrivateAdmin key={account.id} account={account} section={section} />
          ) : (
            <Missing />
          )
        ) : (
          <PrivateGuest key={account.id + account.role} account={account}>
            {Object.hasOwn(guestPages, section ?? '') ? guestPages[section ?? ''] : <Missing />}
          </PrivateGuest>
        )}
      </main>
      <TripNav mobile privateRole={account.role} />
    </>
  );
}
function PrivateRoutes() {
  const { pathname } = useLocation();
  const { account, user } = useSession();
  const inTrip = pathname === '/viaje' || pathname.startsWith('/viaje/');
  const role = inTrip && account?.status === 'approved' ? account.role : undefined;
  return (
    <>
      <a href="#contenido" className="skip">
        Saltar al contenido
      </a>
      <Header
        privateRole={role}
        action={
          user ? (
            inTrip ? (
              role ? (
                <SignOutButton />
              ) : null
            ) : (
              <Link className="demo-trigger outline" to="/viaje">
                Mi pase
              </Link>
            )
          ) : (
            <Link className="demo-trigger outline" to="/acceso">
              Mi acceso
            </Link>
          )
        }
      />
      <Routes>
        <Route path="/acceso" element={<PrivateAccess key="login" mode="login" />} />
        <Route path="/registro" element={<PrivateAccess key="register" mode="register" />} />
        <Route path="/recuperar" element={<PrivateAccess key="reset" mode="reset" />} />
        <Route path="/cuenta-pendiente" element={<AccountGate />} />
        <Route path="/viaje/:section?" element={<Travel />} />
        <Route
          path="*"
          element={
            <main id="contenido" tabIndex={-1}>
              <Missing />
            </main>
          }
        />
      </Routes>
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
