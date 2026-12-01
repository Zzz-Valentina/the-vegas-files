import { initializeApp } from 'firebase/app';
import { initializeAuth, browserSessionPersistence, connectAuthEmulator } from 'firebase/auth';
import {
  initializeFirestore,
  memoryLocalCache,
  connectFirestoreEmulator,
} from 'firebase/firestore';

const testEmulators = import.meta.env.DEV && import.meta.env.MODE === 'test-emulator';
const emulatorProject = testEmulators ? 'demo-vegas-files-test' : 'demo-vegas-files';
export const localEmulators =
  import.meta.env.DEV &&
  (testEmulators ||
    import.meta.env.MODE === 'emulator' ||
    (import.meta.env.MODE === 'development' && !import.meta.env.VITE_FIREBASE_PROJECT_ID));
const config = localEmulators
  ? {
      projectId: emulatorProject,
      apiKey: 'demo-vegas-files-local',
      appId: 'demo-vegas-files-web',
      authDomain: emulatorProject + '.firebaseapp.com',
    }
  : {
      projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
      apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
      appId: import.meta.env.VITE_FIREBASE_APP_ID,
      authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    };

function initializeServices() {
  if (import.meta.env.MODE === 'demo' || import.meta.env.MODE === 'pages') return null;
  if (Object.values(config).some((value) => !value)) return null;
  const app = initializeApp(config);
  const auth = initializeAuth(app, { persistence: browserSessionPersistence });
  auth.languageCode = 'es';
  const db = initializeFirestore(app, { localCache: memoryLocalCache() });
  if (localEmulators) {
    connectAuthEmulator(auth, 'http://127.0.0.1:' + (testEmulators ? 9197 : 9099), {
      disableWarnings: true,
    });
    connectFirestoreEmulator(db, '127.0.0.1', testEmulators ? 8187 : 8080);
  }
  return { auth, db };
}
export const services = initializeServices();
export function firebaseServices() {
  if (!services) throw new Error('La conexión con Firebase está pendiente de configuración.');
  return services;
}
