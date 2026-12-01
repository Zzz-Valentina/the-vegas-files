import { loadEnv } from 'vite';

const expectedProject = 'the-vegas-files';
const env = loadEnv('production', process.cwd(), 'VITE_FIREBASE_');
if (
  process.env.GCLOUD_PROJECT !== expectedProject ||
  env.VITE_FIREBASE_PROJECT_ID !== expectedProject
) {
  throw new Error(
    'El destino de Hosting y la aplicación web deben pertenecer al proyecto the-vegas-files.',
  );
}
for (const key of ['VITE_FIREBASE_API_KEY', 'VITE_FIREBASE_AUTH_DOMAIN', 'VITE_FIREBASE_APP_ID']) {
  if (!env[key]?.trim()) throw new Error('Falta el valor público de configuración ' + key + '.');
}
