import { test, expect } from '@playwright/test';
import { readdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

test('la entrega de Hosting excluye la demo y la mesa familiar de los archivos publicados', async ({
  page,
}) => {
  await page.route('https://**', (route) => route.abort());
  await page.goto('http://127.0.0.1:5379/demo/novia');
  await expect(page.getByRole('heading', { name: 'Página sin localizar' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Modo demo' })).toHaveCount(0);
  const dist = resolve('dist');
  const files = (await readdir(dist, { recursive: true })).filter((f) => /\.(?:html|css|m?js|map)$/i.test(f));
  expect(files).toContain('index.html');
  expect(files.some((f) => f.endsWith('.js'))).toBe(true);
  expect(files.some((f) => f.endsWith('.css'))).toBe(true);
  const contents = (await Promise.all(files.map((f) => readFile(resolve(dist, f), 'utf8')))).join('\n');
  for (const sample of [
    'La mesa de los secretos',
    'Luna Vega',
    'Suite de la organizadora',
    'Falta DemoProvider',
    'hotel-demo',
    'traslado-demo',
    'La mesa familiar',
    'Club de predicciones',
    'Confirmar apuesta',
    'Omitir animación',
    'familyPlayers',
    'familyBets',
    'familyProposals',
    'familyQuestions',
    '.family-table',
    '.game-question',
  ])
    expect(contents).not.toContain(sample);
});
test('portada y accesos conservan su composición en escritorio y móvil', async ({ page }, info) => {
  for (const [view, width, height] of [
    ['desktop', 1440, 960],
    ['mobile', 390, 844],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto('http://127.0.0.1:5378/');
    await expect(page.getByRole('heading', { name: 'The Vegas Files' })).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: info.outputPath(view + '.png') });
    await page.goto('http://127.0.0.1:5377/');
    await expect(page.getByRole('link', { name: 'Abrir mi invitación' })).toBeVisible();
    await page.getByRole('link', { name: 'Abrir mi invitación' }).click();
    await expect(page.getByRole('button', { name: 'Iniciar sesión' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  }
});
