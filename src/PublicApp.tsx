import { lazy, Suspense } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Header, RouteEffects } from './components/Chrome';
import { Landing } from './pages/Landing';
const PrivateApp = lazy(() => import('./PrivateApp'));

// The invitation can render before the authentication and database SDKs load.
export default function PublicApp() {
  const { pathname } = useLocation();
  if (pathname === '/')
    return (
      <>
        <a href="#contenido" className="skip">
          Saltar al contenido
        </a>
        <Header
          action={
            <Link className="demo-trigger outline" to="/acceso">
              Mi acceso
            </Link>
          }
        />
        <Landing />
        <RouteEffects />
      </>
    );
  return (
    <Suspense
      fallback={
        <main className="trip-main" aria-busy="true">
          Abriendo tu pase…
        </main>
      }
    >
      <PrivateApp />
    </Suspense>
  );
}
