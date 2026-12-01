import { readdir, readFile } from 'node:fs/promises';
import { join, resolve, relative } from 'node:path';
import assert from 'node:assert/strict';
const root = resolve(process.argv[2] || 'dist');
const prefix = '/the-vegas-files/';
const html = await readFile(join(root, 'index.html'), 'utf8');
assert.ok(html.includes(prefix + 'assets/'), 'Falta el subdirectorio del proyecto.');
async function walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      await walk(path);
      continue;
    }
    const name = relative(root, path).replaceAll('\\', '/');
    assert.ok(
      /^(assets\/[\w.-]+\.(js|css|woff2?)|art\/(desert|flight|lounge|strip-mobile|strip-sunset)\.webp|licenses\/(Barlow-Condensed|DM-Sans)\.txt|star\.svg|(?:[\w/-]+\/)?index\.html|404\.html)$/.test(
        name,
      ),
      'Archivo inesperado en Pages: ' + name,
    );
    if (name.endsWith('.html')) assert.equal(await readFile(path, 'utf8'), html);
    if (name.endsWith('.js')) {
      const js = await readFile(path, 'utf8');
      for (const token of [
        'identitytoolkit.googleapis.com',
        'firestore.googleapis.com',
        'PRIVATE KEY-----',
        'firebase-adminsdk',
        'VITE_FIREBASE_API_KEY',
      ]) {
        assert.ok(
          !js.includes(token),
          'Se encontró código privado o configuración Firebase en ' + name,
        );
      }
    }
  }
}
await walk(root);
for (const page of [
  'demo/invitada/cuentas',
  'demo/novia/perfil',
  'demo/administradora/cuentas',
  'registro',
])
  await readFile(join(root, page, 'index.html'));
console.log(
  'Artefacto Pages verificado: rutas estáticas, base del proyecto y demo sin cliente Firebase.',
);
