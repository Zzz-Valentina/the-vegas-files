import { test, expect } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, updateDoc, setDoc, getDoc, getDocs, collection } from 'firebase/firestore';
import { codeFor, login, project, register } from './fixtures';

test('alta, confirmación, aprobación móvil, sesión, rol, desactivación y recuperación', async ({
  browser,
  page,
  request,
}) => {
  const env = await initializeTestEnvironment({
    projectId: project,
    firestore: { host: '127.0.0.1', port: 8187 },
  });
  const adminContext = await browser.newContext({
    baseURL: 'http://127.0.0.1:5377',
    viewport: { width: 390, height: 844 },
  });
  const admin = await adminContext.newPage();
  const secondDevice = await browser.newContext({ baseURL: 'http://127.0.0.1:5377' });
  const secondPage = await secondDevice.newPage();
  const suffix = randomBytes(5).toString('hex');
  const password = randomBytes(18).toString('hex'),
    email = 'guest-' + suffix + '@example.test',
    adminEmail = 'org-' + suffix + '@example.test';
  try {
    await register(admin, request, 'Iris Prueba', adminEmail, password);
    await env.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore();
      const docs = await getDocs(collection(db, 'accounts'));
      const organizer = docs.docs.find((d) => d.get('email') === adminEmail)!;
      await updateDoc(organizer.ref, { role: 'administradora', status: 'approved' });
      await setDoc(doc(db, 'secretEvents', suffix), {
        date: '2027-03-26',
        title: 'Cena de ensayo',
        time: '19:30',
        description: 'Original reservado',
        place: 'Terraza de prueba',
        dress: 'Lila',
        internalNotes: 'SOLO_ORGANIZACION',
      });
    });
    await expect(admin.getByRole('heading', { name: 'Hola, Iris Prueba', exact: true })).toBeVisible();
    await register(page, request, 'Luna Prueba', email, password);
    await page.goto('/viaje/itinerario');
    await expect(page.getByRole('heading', { name: 'Cuenta pendiente' })).toBeVisible();
    await admin
      .getByRole('navigation', { name: 'Navegación inferior' })
      .getByText('Invitadas')
      .click();
    let card = admin.locator('.person').filter({ hasText: email });
    await card.getByRole('button', { name: 'Rechazar' }).click();
    await expect(page.getByRole('heading', { name: 'Solicitud rechazada' })).toBeVisible();
    await card.getByRole('button', { name: 'Reactivar pase' }).click();
    await expect(page.getByRole('heading', { name: 'El itinerario' })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('heading', { name: 'El itinerario' })).toBeVisible();
    await page
      .getByRole('navigation', { name: 'Navegación inferior' })
      .getByText('Mi perfil')
      .click();
    await page.getByLabel('Nombre del pase').fill('Lucía Prueba');
    await page.getByRole('button', { name: 'Guardar nombre' }).click();
    await expect(page.getByText('Nombre guardado.')).toBeVisible();
    await expect(card.getByRole('heading', { name: 'Lucía Prueba' })).toBeVisible();
    await login(secondPage, email, password);
    await expect(secondPage.getByRole('heading', { name: 'Hola, Lucía Prueba', exact: true })).toBeVisible();
    await page.getByRole('link', { name: /Mis cuentas/ }).click();
    await expect(page.getByRole('heading', { name: 'Mis cuentas' })).toBeVisible();
    await admin.goto('/viaje/cuentas');
    await admin.getByRole('button', { name: 'Registrar cargo' }).click();
    await admin.getByLabel('Concepto', { exact: true }).fill('Traslado de prueba');
    await admin.getByLabel('Importe total').fill('37,51');
    await admin.getByLabel('Moneda').selectOption('MXN');
    await admin.getByLabel('Lucía Prueba', { exact: true }).check();
    await admin.getByLabel(/Nota privada/).fill('Solo organización · ejemplo');
    await admin.getByRole('button', { name: 'Guardar movimiento' }).click();
    const ownCharge = page.locator('.ledger-charge').filter({ hasText: 'Traslado de prueba' });
    await expect(ownCharge).toContainText('Pendiente');
    await expect(page.getByText('Solo organización · ejemplo', { exact: false })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Registrar abono' })).toHaveCount(0);
    await admin.getByLabel('Detalle individual').selectOption({ label: 'Lucía Prueba' });
    await expect(admin.locator('.ledger-charge')).toContainText('Solo organización · ejemplo');
    await admin.getByRole('button', { name: 'Registrar abono' }).click();
    await admin.getByLabel('Importe', { exact: true }).fill('8,25');
    await admin.getByLabel('Método de pago').selectOption('Efectivo');
    await admin.getByRole('button', { name: 'Guardar movimiento' }).click();
    await expect(ownCharge).toContainText('Parcialmente pagado');
    await expect(ownCharge).toContainText(/29,26\s*MXN/);
    await admin.getByRole('button', { name: 'Liquidar', exact: true }).click();
    await admin.getByRole('button', { name: 'Guardar movimiento' }).click();
    await page.reload();
    await expect(ownCharge).toContainText('Liquidado');
    await admin.goto('/viaje/invitadas');
    await page.goto('/viaje/invitadas');
    await expect(page.getByRole('heading', { name: 'Página sin localizar' })).toBeVisible();
    await card.getByLabel('Rol del pase').selectOption('novia');
    await card.getByRole('button', { name: 'Guardar rol' }).click();
    await page.goto('/viaje');
    await expect(page.getByRole('heading', { name: 'Vegas es tuya, Ana', exact: true })).toBeVisible();
    await page.goto('/viaje/sorpresas');
    await expect(page.getByRole('heading', { name: 'Tus pistas' })).toBeVisible();
    await expect(page.getByText('Cena de ensayo')).toHaveCount(0);
    await admin
      .getByRole('navigation', { name: 'Navegación inferior' })
      .getByText('Itinerario')
      .click();
    await admin.getByLabel('Destinatarias').selectOption('novia');
    const event = admin.locator('article').filter({ hasText: 'Cena de ensayo' }).first();
    await expect(event).toBeVisible();
    await event
      .getByRole('combobox', { name: 'Visibilidad de Cena de ensayo' })
      .selectOption('visible');
    await event.getByRole('button', { name: 'Guardar visibilidad' }).click();
    await expect(page.getByRole('heading', { name: 'Cena de ensayo' })).toBeVisible();
    await env.withSecurityRulesDisabled(async (context) => {
      const projection = await getDoc(doc(context.firestore(), 'published/novia/events', suffix));
      expect(Object.keys(projection.data() ?? {}).sort()).toEqual(
        ['date', 'title', 'time', 'description', 'place', 'dress', 'status'].sort(),
      );
    });
    await event
      .getByRole('combobox', { name: 'Visibilidad de Cena de ensayo' })
      .selectOption('hidden');
    await event.getByRole('button', { name: 'Guardar visibilidad' }).click();
    await expect(page.getByRole('heading', { name: 'Cena de ensayo' })).toHaveCount(0);
    await page
      .getByRole('navigation', { name: 'Navegación inferior' })
      .getByText('Preparativos')
      .click();
    await page.getByLabel('Pasaporte', { exact: true }).check();
    await expect(page.getByText('Maleta actualizada.')).toBeAttached();
    await page.reload();
    await expect(page.getByLabel('Pasaporte', { exact: true })).toBeChecked();
    await admin
      .getByRole('navigation', { name: 'Navegación inferior' })
      .getByText('Invitadas')
      .click();
    card = admin.locator('.person').filter({ hasText: email });
    await card.getByRole('button', { name: 'Desactivar' }).click();
    await expect(page.getByRole('heading', { name: 'Pase desactivado' })).toBeVisible();
    await expect(secondPage.getByRole('heading', { name: 'Pase desactivado' })).toBeVisible();
    await page.locator('main').getByRole('button', { name: 'Cerrar sesión' }).click();
    await page.goto('/viaje');
    await expect(page.getByRole('button', { name: 'Iniciar sesión' })).toBeVisible();
    await page.getByRole('link', { name: 'Olvidé mi contraseña' }).click();
    await page.getByLabel('Correo electrónico').fill(email);
    await page.getByRole('button', { name: 'Enviar enlace' }).click();
    const resetCode = await codeFor(request, email, 'PASSWORD_RESET');
    const newPassword = randomBytes(18).toString('hex');
    const resetLink = '/auth/accion?mode=resetPassword&oobCode=' + encodeURIComponent(resetCode);
    await page.getByRole('link', { name: 'Usar el enlace recibido' }).click();
    await page.getByLabel('Enlace del correo').fill(
      'https://demo-vegas-files-test.firebaseapp.com/__/auth/action?mode=resetPassword&apiKey=&oobCode=' +
        encodeURIComponent(resetCode),
    );
    await page.getByRole('button', { name: 'Comprobar enlace' }).click();
    await page.getByLabel('Nueva contraseña').fill(newPassword);
    await page.getByLabel('Repite la contraseña').fill(newPassword + 'x');
    await page.getByRole('button', { name: 'Guardar contraseña' }).click();
    await expect(page.getByRole('status')).toHaveText('Las contraseñas deben coincidir.');
    await page.getByLabel('Repite la contraseña').fill(newPassword);
    await page.getByRole('button', { name: 'Guardar contraseña' }).click();
    await expect(page.getByRole('heading', { name: 'Contraseña actualizada' })).toBeVisible();
    await page.goto(resetLink);
    await expect(page.getByRole('heading', { name: 'Enlace no válido' })).toBeVisible();
    await login(page, email, newPassword);
    await expect(page.getByRole('heading', { name: 'Pase desactivado' })).toBeVisible();
    for (const width of [320, 390, 768, 1440]) {
      await admin.setViewportSize({ width, height: 844 });
      const overflowing = await admin.evaluate(() =>
        [...document.querySelectorAll('body *')]
          .filter((el) => el.getBoundingClientRect().right > innerWidth + 1)
          .map((el) => el.tagName + '.' + el.className)
          .slice(0, 12),
      );
      expect(overflowing, 'Elementos fuera de pantalla a ' + width + ' px').toEqual([]);
    }
  } catch (error) {
    await test.info().attach('Pantalla de organización', {
      body: await admin.locator('main').innerText(),
      contentType: 'text/plain',
    });
    throw error;
  } finally {
    await secondDevice.close();
    await adminContext.close();
    await env.cleanup();
  }
});
test('la demo visual funciona por separado y las rutas reales excluyen el selector', async ({
  page,
}) => {
  await page.goto('/demo/administradora');
  await expect(page.getByRole('heading', { name: 'Página sin localizar' })).toBeVisible();
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'The Vegas Files' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Modo demo' })).toHaveCount(0);
  await page.goto('http://127.0.0.1:5378/');
  await page.getByRole('button', { name: 'Modo demo' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /^Invitada / })
    .click();
  await expect(page.getByRole('heading', { name: 'Hola, Luna.' })).toBeVisible();
});
