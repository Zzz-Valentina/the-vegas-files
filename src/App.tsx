import { Link, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { Header, RouteEffects, TripNav } from './components/Chrome';
import { Icon } from './components/Icon';
import { useDemo } from './data/DemoProvider';
import { roleNames, type Role } from './data/trip';
import { Landing } from './pages/Landing';
import { Access } from './pages/Access';
import { DemoLedgerPage } from './ledger/DemoLedgerPage';
import {
  GuestHome,
  Info,
  Itinerary,
  Packing,
  PersonalFlights,
  Profile,
  Surprises,
} from './pages/Guest';
import { AdminEvents, AdminFlights, AdminHome, AdminNotices, AdminPeople } from './pages/Admin';

function MissingContent() {
  return (
    <section className="not-found">
      <Icon name="file" size={35} />
      <p className="eyebrow">Archivo no disponible</p>
      <h1>Página sin localizar</h1>
      <p>Vuelve a la invitación para abrir uno de los archivos del viaje.</p>
      <Link className="button dark" to="/">
        Volver a la portada
      </Link>
    </section>
  );
}
function TravelLink() {
  const { section } = useParams();
  const { search, hash } = useLocation();
  const pass = section === 'invitadas' || section === 'anuncios' ? 'administradora' : 'invitada';
  return <Navigate replace to={'/demo/' + pass + (section ? '/' + section : '') + search + hash} />;
}
function DemoScreen() {
  const { hasPass } = useDemo();
  const { role, section } = useParams();
  const { search } = useLocation();
  if (!role || !Object.hasOwn(roleNames, role))
    return (
      <main id="contenido" tabIndex={-1}>
        <MissingContent />
      </main>
    );
  const admin = role === 'administradora';
  let content;
  switch (section) {
    case 'cuentas':
      content = <DemoLedgerPage />;
      break;
    case undefined:
      content = admin ? <AdminHome /> : <GuestHome />;
      break;
    case 'itinerario':
      content = admin ? <AdminEvents /> : <Itinerary />;
      break;
    case 'vuelos':
      content = admin ? <AdminFlights /> : <PersonalFlights />;
      break;
    case 'invitadas':
      content = admin && (
        <AdminPeople
          key={search}
          pendingOnly={new URLSearchParams(search).get('estado') === 'pendientes'}
        />
      );
      break;
    case 'anuncios':
      content = admin && <AdminNotices />;
      break;
    case 'preparativos':
      content = !admin && <Packing />;
      break;
    case 'sorpresas':
      content = !admin && <Surprises />;
      break;
    case 'perfil':
      content = !admin && <Profile />;
      break;
    case 'informacion':
      content = !admin && <Info />;
      break;
  }
  return (
    <>
      <main id="contenido" tabIndex={-1} className="trip-main" key={role + '/' + section}>
        <div className="trip-crumb">
          <Link to="/">Portada</Link>
          <Icon name="next" size={12} />
          <span>{roleNames[role as Role]} · Demo</span>
        </div>
        {!hasPass ? (
          <section className="panel">
            <h1>Pase de muestra inactivo</h1>
            <p>Puedes reactivarlo desde Invitadas en el perfil de administradora.</p>
          </section>
        ) : (
          content || <MissingContent />
        )}
      </main>
      <TripNav mobile />
    </>
  );
}
export default function App() {
  return (
    <>
      <a href="#contenido" className="skip">
        Saltar al contenido
      </a>
      <Header />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/acceso" element={<Access key="login" mode="login" />} />
        <Route path="/recuperar" element={<Access key="reset" mode="reset" />} />
        <Route path="/viaje/:section?" element={<TravelLink />} />
        <Route path="/registro" element={<Access key="register" mode="register" />} />
        <Route path="/cuenta-pendiente" element={<Access key="pending" mode="pending" />} />
        <Route path="/demo/:role/:section?" element={<DemoScreen />} />
        <Route
          path="*"
          element={
            <main id="contenido" tabIndex={-1}>
              <MissingContent />
            </main>
          }
        />
      </Routes>
      <RouteEffects />
    </>
  );
}
