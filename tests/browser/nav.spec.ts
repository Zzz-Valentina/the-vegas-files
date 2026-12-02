import { randomUUID } from 'node:crypto';
import { test, expect, type Page } from '@playwright/test';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, getDocs, updateDoc } from 'firebase/firestore';
import { expectTableUnavailable, project, register } from './fixtures';

const adminSections = ['Resumen', 'Itinerario', 'Invitadas', 'Cuentas', 'Más'];
const guestSections = ['Inicio', 'Itinerario', 'Preparativos', 'Mi perfil'];
function menu(page: Page, mobile: boolean) {
  return page.getByRole('navigation', {
    name: mobile ? 'Navegación inferior' : 'Navegación del viaje',
  });
}
async function checkMenu(page: Page, mobile: boolean, labels: string[], active?: string) {
  const nav = menu(page, mobile);
  await expect(nav).toBeVisible();
  await expect(nav.getByRole('link')).toHaveText(labels);
  if (active) await expect(nav.locator('a[aria-current="page"]')).toHaveText(active);
}

test('el panel, la portada y los enlaces antiguos mantienen el contexto en móvil y escritorio', async ({
  page,
  browser,
  request,
}) => {
  test.setTimeout(120000);
  const env = await initializeTestEnvironment({
    projectId: project,
    firestore: { host: '127.0.0.1', port: 8187 },
  });
  const second = await browser.newContext({
    baseURL: 'http://127.0.0.1:5377',
    viewport: { width: 390, height: 844 },
  });
  const guest = await second.newPage();
  const suffix = randomUUID();
  const adminEmail = 'admin-nav-' + suffix + '@example.test';
  const guestEmail = 'guest-nav-' + suffix + '@example.test';
  const guestName = 'María del Carmen Valentina de la Vega y del Río';
  try {
    await register(page, request, 'Organizadora de prueba', adminEmail, randomUUID());
    await register(guest, request, guestName, guestEmail, randomUUID());
    await env.withSecurityRulesDisabled(async (context) => {
      const accounts = (await getDocs(collection(context.firestore(), 'accounts'))).docs;
      const admin = accounts.find((s) => s.get('email') === adminEmail)!;
      const traveler = accounts.find((s) => s.get('email') === guestEmail)!;
      await Promise.all([
        updateDoc(admin.ref, { role: 'administradora', status: 'approved' }),
        updateDoc(traveler.ref, { status: 'approved' }),
      ]);
    });
    await expect(page.getByRole('heading', { name: 'Hola, Organizadora de prueba', exact: true })).toBeVisible();
    await guest.setViewportSize({ width: 320, height: 740 });
    const greeting = guest.getByRole('heading', { name: 'Hola, ' + guestName, exact: true });
    await expect(greeting).toBeVisible();
    const width = await greeting.evaluate((el) => ({ box: el.clientWidth, text: el.scrollWidth }));
    expect(width.text).toBeLessThanOrEqual(width.box + 1);
    expect(await guest.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await guest.setViewportSize({ width: 390, height: 844 });
    for (const mobile of [true, false]) {
      await page.setViewportSize({ width: mobile ? 390 : 1440, height: mobile ? 844 : 960 });
      await page.goto('/viaje/mesa');
      await expect(page).toHaveURL(/\/viaje$/);
      await checkMenu(page, mobile, adminSections, 'Resumen');
      await expectTableUnavailable(page);
      await expect(page.getByRole('link', { name: /Solicitudes pendientes/ })).toHaveAttribute(
        'href',
        '/viaje/invitadas?estado=pendientes',
      );
      await expect(page.getByRole('link', { name: 'Ver vuelos' })).toHaveAttribute(
        'href',
        '/viaje/vuelos',
      );
      const nav = menu(page, mobile);
      for (const label of ['Itinerario', 'Invitadas', 'Cuentas', 'Más']) {
        await nav.getByRole('link', { name: label, exact: true }).click();
        await checkMenu(page, mobile, adminSections, label);
        await expect(page.getByRole('heading', { name: 'Página sin localizar' })).toHaveCount(0);
      }
      const more = page.getByRole('navigation', { name: 'Más opciones del panel' });
      await expectTableUnavailable(page);
      for (const [label, path] of [
        ['Vuelos', 'vuelos'],
        ['Avisos', 'anuncios'],
        ['Información del viaje', 'informacion'],
        ['Solo para la novia', 'solo-novia'],
      ]) {
        await more.getByRole('link', { name: new RegExp(label) }).click();
        await expect(page).toHaveURL(new RegExp('/viaje/' + path + '$'));
        await checkMenu(page, mobile, adminSections, 'Más');
        await expect(page.getByRole('heading', { name: 'Página sin localizar' })).toHaveCount(0);
        await page.goBack();
        await expect(more).toBeVisible();
      }
      await page.goForward();
      await expect(page.getByRole('heading', { name: 'Solo para la novia' })).toBeVisible();
      await page.reload();
      await checkMenu(page, mobile, adminSections, 'Más');
      await page.getByRole('banner').getByRole('link', { name: 'The Vegas Files, inicio' }).click();
      await expect(page).toHaveURL(/\/viaje$/);
      await checkMenu(page, mobile, adminSections, 'Resumen');
    }

    await page.addInitScript(() => {
      if (location.pathname !== '/') return;
      const watch = new MutationObserver(() => {
        if (document.querySelector('.cover-nav'))
          document.documentElement.dataset.visitorMenuSeen = 'yes';
      });
      watch.observe(document, { childList: true, subtree: true });
    });
    await page.getByRole('link', { name: 'Portada', exact: true }).click();
    await page.reload();
    const header = page.getByRole('banner');
    await checkMenu(page, false, adminSections);
    await expect(page.getByText('8 participantes', { exact: true })).toBeVisible();
    await expect(header.getByRole('button', { name: /Cerrar sesión/ })).toHaveCount(0);
    await expect(page.locator('html')).not.toHaveAttribute('data-visitor-menu-seen', 'yes');
    await header.getByRole('link', { name: 'Volver a mi panel' }).click();
    await checkMenu(page, false, adminSections, 'Resumen');

    await page.goto('/viaje/preparativos');
    await expect(page).toHaveURL(/\/vista\/invitada\/preparativos$/);
    await checkMenu(page, false, guestSections, 'Preparativos');
    const preview = page.getByRole('region', { name: 'Vista de usuaria' });
    await expect(preview).toContainText('Solo lectura');
    await page.getByRole('link', { name: 'Portada', exact: true }).click();
    await page.reload();
    await checkMenu(page, false, guestSections);
    await header.getByRole('link', { name: 'Mi pase' }).click();
    await expect(page).toHaveURL(/\/vista\/invitada\/preparativos$/);
    await header.getByRole('link', { name: 'The Vegas Files, inicio' }).click();
    await expect(page).toHaveURL(/\/vista\/invitada$/);
    await preview.getByRole('link', { name: 'Volver a mi panel' }).click();
    await checkMenu(page, false, adminSections, 'Resumen');
    await page.goto('/viaje/sorpresas');
    await expect(page).toHaveURL(/\/viaje\/solo-novia$/);
    await expect(page.getByRole('heading', { name: 'Solo para la novia' })).toBeVisible();

    await checkMenu(guest, true, guestSections, 'Inicio');
    await guest.getByRole('link', { name: /Información importante/ }).click();
    await checkMenu(guest, true, guestSections, 'Inicio');
    await menu(guest, true).getByRole('link', { name: 'Mi perfil' }).click();
    for (const label of ['Mis vuelos', 'Mis cuentas']) {
      await guest
        .getByRole('main')
        .getByRole('link', { name: new RegExp(label, 'i') })
        .click();
      await expect(guest.getByRole('heading', { name: label, exact: true })).toBeVisible();
      await checkMenu(guest, true, guestSections, 'Mi perfil');
      await guest.goBack();
    }
    await guest.getByRole('link', { name: 'Portada', exact: true }).click();
    await guest.getByRole('banner').getByRole('link', { name: 'Mi pase' }).click();
    await checkMenu(guest, true, guestSections, 'Inicio');
  } finally {
    await second.close();
    await env.cleanup();
  }
});
