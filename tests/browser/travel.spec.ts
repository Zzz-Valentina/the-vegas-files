import { test, expect } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, setDoc, updateDoc } from 'firebase/firestore';
import { project, register, login } from './fixtures';

test('vuelos, maleta, hotel y publicaciones persisten entre dispositivos y audiencias', async ({
  browser,
  page,
  request,
}) => {
  test.setTimeout(120000);
  const suffix = randomBytes(5).toString('hex');
  const password = randomBytes(16).toString('hex');
  const guestEmail = 'travel-guest-' + suffix + '@example.test',
    adminEmail = 'travel-admin-' + suffix + '@example.test';
  const env = await initializeTestEnvironment({
    projectId: project,
    firestore: { host: '127.0.0.1', port: 8187 },
  });
  const options = { baseURL: 'http://127.0.0.1:5377', viewport: { width: 390, height: 844 } };
  const adminContext = await browser.newContext(options),
    otherContext = await browser.newContext(options);
  const admin = await adminContext.newPage(),
    other = await otherContext.newPage();
  try {
    await register(admin, request, 'Gestora Vuelos', adminEmail, password);
    await register(page, request, 'Viajera ' + suffix, guestEmail, password);
    await env.withSecurityRulesDisabled(async (context) => {
      const users = await getDocs(collection(context.firestore(), 'accounts'));
      const organizer = users.docs.find((d) => d.get('email') === adminEmail)!;
      await updateDoc(organizer.ref, { role: 'administradora', status: 'approved' });
    });
    await admin.goto('/viaje/invitadas');
    await admin
      .locator('article')
      .filter({ hasText: guestEmail })
      .getByRole('button', { name: 'Aprobar pase' })
      .click();
    await page.goto('/viaje/vuelos');
    await page.getByRole('button', { name: 'Registrar vuelo' }).click();
    const flight = page.getByRole('form', { name: 'Registrar vuelo' });
    for (const [label, value] of [
      ['Aerolínea', 'Línea de prueba'],
      ['Número de vuelo', 'TV 98'],
      ['Origen', 'MAD'],
      ['Destino', 'LAS'],
      ['Fecha del vuelo', '2027-03-25'],
      ['Hora en Las Vegas', '15:30'],
    ])
      await flight.getByLabel(label, { exact: true }).fill(value);
    await flight.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect(page.getByText('Línea de prueba', { exact: false })).toBeVisible();
    await page.goto('/viaje/preparativos');
    await page.getByLabel('Pasaporte vigente').check();
    await expect(page.getByText('Maleta actualizada.')).toBeAttached();
    await login(other, guestEmail, password);
    await expect(other.getByRole('heading', { name: 'Hola, Viajera.' })).toBeVisible();
    await other.goto('/viaje/preparativos');
    await expect(other.getByLabel('Pasaporte vigente')).toBeChecked();
    await other.goto('/viaje/vuelos');
    await expect(other.getByText('Línea de prueba', { exact: false })).toBeVisible();
    await admin.goto('/viaje/vuelos');
    await admin
      .getByLabel('Pase para gestionar vuelo')
      .selectOption({ label: 'Viajera ' + suffix });
    await admin.getByRole('button', { name: 'Editar vuelo' }).click();
    const editFlight = admin.getByRole('form', { name: 'Editar vuelo' });
    await editFlight.getByLabel('Terminal', { exact: true }).fill('Cambio T3');
    await editFlight.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect(other.getByText('Cambio T3')).toBeVisible();

    await admin.goto('/viaje/itinerario');
    await admin.getByRole('button', { name: 'Crear actividad' }).click();
    const original = admin.getByRole('form', { name: 'Crear actividad' });
    const title = 'Cena de ensayo ' + suffix,
      reserved = 'Nota interna ' + suffix,
      place = 'Salón ' + suffix;
    for (const [label, value] of [
      ['Nombre de la actividad', title],
      ['Día del viaje', '2027-03-26'],
      ['Hora', '19:20'],
      ['Lugar', place],
      ['Notas de organización', reserved],
    ])
      await original.getByLabel(label, { exact: true }).fill(value);
    await original.getByRole('button', { name: 'Guardar cambios' }).click();
    const event = admin.locator('article').filter({ hasText: title });
    await expect(event.getByText(reserved, { exact: false })).toBeVisible();
    await event.getByRole('combobox').selectOption('partial');
    await event.getByLabel('Lugar', { exact: true }).check();
    await event.getByRole('button', { name: 'Guardar visibilidad' }).click();
    await other.goto('/viaje/itinerario');
    await expect(other.getByText(place, { exact: false })).toBeVisible();
    await expect(other.getByText(title, { exact: true })).toHaveCount(0);
    await env.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore(),
        originals = await getDocs(collection(db, 'secretEvents'));
      const id = originals.docs.find((d) => d.get('title') === title)!.id;
      expect((await getDoc(doc(db, 'published/invitada/events', id))).data()).toEqual({
        date: '2027-03-26',
        status: 'partial',
        place,
      });
      expect((await getDoc(doc(db, 'published/novia/events', id))).exists()).toBe(false);
    });
    await admin.goto('/viaje/informacion');
    await admin.getByRole('button', { name: 'Editar alojamiento y contacto' }).click();
    const hotel = admin.getByRole('form', { name: 'Editar alojamiento y contacto' });
    await hotel.getByLabel('Nombre del hotel').fill('Hotel de prueba ' + suffix);
    await hotel.getByLabel('Dirección').fill('Ubicación de muestra');
    await hotel.getByRole('button', { name: 'Guardar cambios' }).click();
    await other.goto('/viaje/informacion');
    await expect(other.getByRole('heading', { name: 'Hotel de prueba ' + suffix })).toBeVisible();
    await other.reload();
    await expect(other.getByText('Ubicación de muestra')).toBeVisible();
    const welcomePath = 'published/novia/welcome/message';
    const legacy = { clueTitle: 'Título original', clue: 'Pista original ' + suffix,
      letterTitle: 'Carta original', letter: 'Texto original ' + suffix, signature: 'Las amigas' };
    await env.withSecurityRulesDisabled(async context => {
      const db = context.firestore();
      await Promise.all([setDoc(doc(db, welcomePath), legacy),
        deleteDoc(doc(db, 'brideDrafts/clue')), deleteDoc(doc(db, 'brideDrafts/letter'))]);
    });
    await admin.goto('/viaje/solo-novia');
    const clue = admin.getByRole('form', { name: 'Mensaje o pista' });
    const letter = admin.getByRole('form', { name: 'Carta', exact: true });
    await expect(clue.getByLabel('Pista para la novia')).toHaveValue(legacy.clue);
    await expect(letter.getByLabel('Firma')).toHaveValue(legacy.signature);
    await clue.getByLabel('Pista para la novia').fill('Pista autorizada ' + suffix);
    await clue.getByRole('button', { name: 'Guardar borrador' }).click();
    await letter.getByLabel('Carta para la novia').fill('Carta autorizada ' + suffix);
    await letter.getByRole('button', { name: 'Guardar borrador' }).click();
    await expect(admin.getByText('Borrador guardado.', { exact: true })).toHaveCount(2);
    await env.withSecurityRulesDisabled(async context => {
      expect((await getDoc(doc(context.firestore(), welcomePath))).data()).toEqual(legacy);
    });
    await other.goto('/viaje/sorpresas');
    await expect(other.getByRole('heading', { name: 'Las sorpresas' })).toBeVisible();
    await expect(other.getByText('Pista autorizada ' + suffix)).toHaveCount(0);
    await admin.goto('/viaje/invitadas');
    const card = admin.locator('article').filter({ hasText: guestEmail });
    await card.getByLabel('Rol del pase').selectOption('novia');
    await card.getByRole('button', { name: 'Guardar rol' }).click();
    await expect(other.getByRole('heading', { name: 'Tus pistas' })).toBeVisible();
    await expect(other.getByText(legacy.clue, { exact: true })).toBeVisible();
    await expect(other.getByText('Pista autorizada ' + suffix)).toHaveCount(0);
    await admin.goto('/viaje/solo-novia');
    await clue.getByRole('button', { name: 'Publicar para la novia' }).click();
    await expect(other.getByText('Pista autorizada ' + suffix)).toBeVisible();
    await other.locator('details.letter summary').click();
    await expect(other.getByText(legacy.letter, { exact: true })).toBeVisible();
    await letter.getByRole('button', { name: 'Publicar para la novia' }).click();
    await expect(other.getByText('Carta autorizada ' + suffix)).toBeVisible();
    await letter.getByLabel('Carta para la novia').fill('Revisión privada ' + suffix);
    await letter.getByRole('button', { name: 'Guardar borrador' }).click();
    await letter.getByRole('button', { name: 'Retirar publicación' }).click();
    await expect(other.locator('details.letter')).toHaveCount(0);
    await expect(other.getByText('Pista autorizada ' + suffix)).toBeVisible();
    await admin.reload();
    await expect(letter.getByLabel('Carta para la novia')).toHaveValue('Revisión privada ' + suffix);
    await admin.getByRole('button', { name: 'Editar el texto retirado' }).click();
    await expect(letter.getByLabel('Carta para la novia')).toHaveValue('Carta autorizada ' + suffix);
    await expect(letter.getByRole('button', { name: 'Publicar para la novia' })).toBeEnabled();
    await other.goto('/viaje');
    await expect(other.getByText('Pista autorizada ' + suffix)).toBeVisible();
    await expect(other.locator('details.letter')).toHaveCount(0);
    await expect(other.getByText(title, { exact: true })).toHaveCount(0);
    await expect(other.getByText(reserved, { exact: false })).toHaveCount(0);
    expect(await other.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  } finally {
    await adminContext.close();
    await otherContext.close();
    await env.cleanup();
  }
});
