import { StrictMode, lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource/barlow-condensed/latin-700.css';
import '@fontsource/barlow-condensed/latin-800-italic.css';
import '@fontsource/dm-sans/latin-400.css';
import '@fontsource/dm-sans/latin-500.css';
import '@fontsource/dm-sans/latin-700.css';
import './styles/base.css';
import './styles/cover.css';
import './styles/trip.css';
import { demoEnabled } from './data/environment';
const App = lazy(() => (demoEnabled ? import('./DemoApp') : import('./PrivateApp')));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter
      basename={import.meta.env.BASE_URL}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <Suspense
        fallback={
          <main className="trip-main" aria-busy="true">
            Abriendo la invitación…
          </main>
        }
      >
        <App />
      </Suspense>
    </BrowserRouter>
  </StrictMode>,
);
