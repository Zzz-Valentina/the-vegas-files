import { expect, test } from '@playwright/test';
const base = '/';
const guestSections = [
  '',
  'perfil',
  'cuentas',
  'vuelos',
  'itinerario',
  'preparativos',
  'sorpresas',
  'informacion',
];
const adminSections = ['', 'cuentas', 'invitadas', 'vuelos', 'itinerario', 'anuncios'];
const routes = [
  '',
  'acceso',
  'registro',
  'recuperar',
  'cuenta-pendiente',
  ...[...new Set([...guestSections, ...adminSections])].map((s) =>
    ['viaje', s].filter(Boolean).join('/'),
  ),
  ...['invitada', 'novia'].flatMap((role) =>
    guestSections.map((s) => ['demo', role, s].filter(Boolean).join('/')),
  ),
  ...adminSections.map((s) => ['demo', 'administradora', s].filter(Boolean).join('/')),
];

test('portada, enlaces directos y recargas de la demo local', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url());
  });
  page.on('request', (r) => {
    if (!r.url().startsWith('http://127.0.0.1:5380' + base)) errors.push(r.url());
  });
  for (const path of routes) {
    const response = await page.goto(base + path);
    expect(response?.status(), path).toBe(200);
    await expect(page.locator('main h1').first(), path).toBeVisible();
    await expect(page.getByText('Página sin localizar', { exact: true })).toHaveCount(0);
    expect((await page.reload())?.status(), path).toBe(200);
    await expect(page.locator('main h1').first()).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test('la portada conserva sus imágenes, tipografías y animación según la preferencia del dispositivo', async ({
  page,
}) => {
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(base);
    await expect(page.getByRole('heading', { name: 'The Vegas Files' })).toBeVisible();
    await page.locator('.hero-art img').evaluate(async (img) => {
      await (img as HTMLImageElement).decode();
    });
    expect(
      await page.locator('.hero-art img').evaluate((img) => (img as HTMLImageElement).currentSrc),
    ).toContain(width <= 640 ? 'strip-mobile.webp' : 'strip-sunset.webp');
    expect(
      await page.evaluate(async () => {
        await document.fonts.ready;
        return [...document.fonts]
          .filter((f) => f.status === 'loaded')
          .map((f) => f.family)
          .join(',');
      }),
    ).toMatch(/Barlow Condensed/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    for (const img of await page.locator('main img').all()) {
      await img.scrollIntoViewIfNeeded();
      await img.evaluate(async (el) => {
        await (el as HTMLImageElement).decode();
      });
    }
  }
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(page.locator('.hero-copy')).toHaveCSS('animation-name', 'cover-in');
  await expect(page.locator('.hero-copy')).toHaveCSS('animation-duration', '0.8s');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(
    await page
      .locator('.hero-copy')
      .evaluate((el) => parseFloat(getComputedStyle(el).animationDuration)),
  ).toBeLessThan(0.001);
});

test('desde el móvil se reparte, se abona, se corrige y se consulta por perfil', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(base + 'demo/administradora');
  await expect(page.getByRole('heading', { name: 'Hola, Iris', exact: true })).toBeVisible();
  await page.getByRole('link', { name: /Cuentas del grupo/ }).click();
  await page.getByRole('button', { name: 'Registrar cargo' }).click();
  await page.getByLabel('Concepto', { exact: true }).fill('Cena compartida de prueba');
  await page.getByLabel('Importe total').fill('10,01');
  await page.getByLabel('Moneda').selectOption('MXN');
  await page.getByLabel('Luna Vega', { exact: true }).check();
  await page.getByLabel('Alma Sol', { exact: true }).check();
  await page.getByLabel(/Nota de organización/).fill('Ejemplo reservado');
  await expect(page.locator('.ledger-form')).toContainText(/5,01\s*MXN/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('button', { name: 'Guardar movimiento' }).click();
  await page.getByLabel('Detalle individual').selectOption('luna');
  const charge = page.locator('.ledger-charge').filter({ hasText: 'Cena compartida de prueba' });
  await expect(charge).toContainText(/5,00\s*MXN/);
  await charge.getByRole('button', { name: 'Registrar abono' }).click();
  await page.getByLabel('Importe', { exact: true }).fill('1,50');
  await page.getByLabel('Método de pago').selectOption('Efectivo');
  await page.getByRole('button', { name: 'Guardar movimiento' }).click();
  await expect(charge).toContainText('Parcialmente pagado');
  await charge.getByRole('button', { name: 'Corregir pago' }).click();
  await page.getByLabel('Importe', { exact: true }).fill('2');
  await page.getByLabel('Motivo de la corrección').fill('Importe confirmado');
  await page.getByRole('button', { name: 'Guardar movimiento' }).click();
  await expect(charge).toContainText(/3,00\s*MXN/);
  await charge.getByRole('button', { name: 'Liquidar' }).click();
  await page.getByRole('button', { name: 'Guardar movimiento' }).click();
  await expect(charge).toContainText('Liquidado');
  for (const role of ['Invitada', 'Novia']) {
    await page.getByRole('button', { name: 'Modo demo' }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: new RegExp('^' + role + ' ') })
      .click();
    await expect(page.locator('main')).not.toContainText('Cena compartida de prueba');
    await page
      .getByRole('navigation', { name: 'Navegación inferior' })
      .getByText('Mi perfil')
      .click();
    await page.getByRole('link', { name: /Mis cuentas/ }).click();
    await expect(charge).toContainText(role === 'Invitada' ? 'Liquidado' : 'Pendiente');
    await expect(page.getByText('Ejemplo reservado', { exact: false })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Registrar abono' })).toHaveCount(0);
    await page.getByText(/Historial individual/).click();
    await expect(page.getByText(/Importe confirmado/)).toHaveCount(role === 'Invitada' ? 1 : 0);
  }
});

test('un reparto individual exige que la suma coincida y permite corregir el cargo', async ({
  page,
}) => {
  await page.goto(base + 'demo/administradora/cuentas/');
  await page.getByRole('button', { name: 'Registrar cargo' }).click();
  await page.getByLabel('Concepto', { exact: true }).fill('Actividad de muestra');
  await page.getByLabel('Importe total').fill('13,23');
  await page.getByLabel('Moneda').selectOption('EUR');
  await page.getByLabel('Alma Sol', { exact: true }).check();
  await page.getByLabel('Nora Luz', { exact: true }).check();
  await page.getByLabel('Reparto').selectOption('custom');
  await page.getByLabel('Importe de Alma Sol').fill('10');
  await page.getByLabel('Importe de Nora Luz').fill('3');
  await page.getByRole('button', { name: 'Guardar movimiento' }).click();
  await expect(page.getByRole('alert')).toContainText('sumar exactamente');
  await page.getByLabel('Importe de Nora Luz').fill('3,23');
  await page.getByRole('button', { name: 'Guardar movimiento' }).click();
  await page.getByLabel('Detalle individual').selectOption('nora');
  const charge = page.locator('.ledger-charge').filter({ hasText: 'Actividad de muestra' });
  await expect(charge).toContainText(/3,23\s*EUR/);
  await charge.getByRole('button', { name: 'Corregir cargo' }).click();
  await page.getByLabel('Importe', { exact: true }).fill('4,23');
  await page.getByLabel('Motivo de la corrección').fill('Ajuste de ejemplo');
  await page.getByRole('button', { name: 'Guardar movimiento' }).click();
  await expect(charge).toContainText(/4,23\s*EUR/);
  await page.getByLabel('Detalle individual').selectOption('alma');
  await expect(charge).toContainText(/10,00\s*EUR/);
  await page.getByRole('button', { name: 'Registrar pago' }).click();
  await page.getByLabel('Participante').selectOption('alma');
  const concept = page.getByLabel('Concepto pendiente');
  const option = concept.getByRole('option', { name: /Actividad de muestra/ });
  await concept.selectOption((await option.getAttribute('value'))!);
  await page.getByLabel('Importe', { exact: true }).fill('2');
  await page.getByRole('button', { name: 'Guardar movimiento' }).click();
  await expect(charge).toContainText(/8,00\s*EUR/);
});
