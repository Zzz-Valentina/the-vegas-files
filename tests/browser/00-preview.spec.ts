import { expect, test, type Page, type Request } from '@playwright/test';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { randomUUID } from 'node:crypto';
import { collection, doc, getDoc, getDocs, setDoc, updateDoc } from 'firebase/firestore';
import { project, register } from './fixtures';

async function capture(page: Page, name: string) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((image) => image.decode().catch(() => undefined)));
  });
  await page.screenshot({
    path: test.info().outputPath(name),
    fullPage: name !== 'invitada.png',
    animations: 'disabled',
  });
}

test('la administradora consulta ambos perfiles por UID en solo lectura', async ({
  browser,
  page,
  request,
}) => {
  test.setTimeout(150000);
  const suffix = randomUUID();
  const addresses = ['admin', 'guest', 'bride'].map(
    (role) => role + '-' + suffix + '@example.test',
  );
  const names = ['Clara Prueba', 'Alba Prueba', 'Luna Prueba'];
  const otherContexts = await Promise.all(
    ['Europe/Madrid', 'America/Mexico_City'].map((timezoneId) =>
      browser.newContext({ baseURL: 'http://127.0.0.1:5377', timezoneId }),
    ),
  );
  const [guest, bride] = await Promise.all(otherContexts.map((ctx) => ctx.newPage()));
  const env = await initializeTestEnvironment({
    projectId: project,
    firestore: { host: '127.0.0.1', port: 8187 },
  });
  try {
    await Promise.all(
      [page, guest, bride].map((p, index) =>
        register(p, request, names[index], addresses[index], randomUUID()),
      ),
    );
    let ids: string[] = [];
    const observedPaths: string[] = [];
    await env.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore();
      const roster = await getDocs(collection(db, 'accounts'));
      ids = addresses.map((email) => roster.docs.find((entry) => entry.get('email') === email)!.id);
      for (const [i, uid] of ids.entries()) {
        const role = ['administradora', 'invitada', 'novia'][i];
        const account = 'accounts/' + uid;
        const flight = 'travelers/' + uid + '/flights/llegada';
        const charge = 'ledgers/' + uid + '/tripCharges/ensayo';
        observedPaths.push(account, flight, charge, 'packing/' + uid + '/items/0-0');
        await updateDoc(doc(db, account), { status: 'approved', role });
        await setDoc(doc(db, flight), {
          airline: 'Aerolínea de prueba',
          code: 'TEST ' + i,
          date: '2027-03-25',
          time: '13:10',
          from: 'MAD',
          to: 'LAS',
          terminal: '',
          transfer: '',
        });
        await setDoc(doc(db, charge), {
          entries: [
            {
              id: 'ensayo',
              kind: 'charge',
              date: '2026-12-01',
              recordedAt: '2026-12-01T10:00:00Z',
              reason: '',
              currency: 'EUR',
              amount: 1200,
              concept: 'Concepto de prueba ' + i,
            },
          ],
        });
      }
      await setDoc(doc(db, 'packing/' + ids[1] + '/items/0-0'), { checked: true });
      const arrival = {
        date: '2027-03-25',
        title: 'Llegada a Las Vegas',
        kind: 'arrival',
        status: 'visible',
      };
      const show = {
        date: '2027-03-26',
        title: 'Magic Mike',
        time: '19:30',
        timeZone: 'America/Los_Angeles',
        ticketUrl: 'https://example.test/boletos',
        status: 'visible',
      };
      for (const [key, event] of [
        ['llegada-las-vegas', arrival],
        ['magic-mike', show],
      ] as const) {
        const originalPath = 'secretEvents/' + key;
        observedPaths.push(originalPath);
        const original = Object.fromEntries(
          Object.entries(event).filter(([field]) => field !== 'status'),
        );
        await setDoc(doc(db, originalPath), original);
        for (const audience of ['invitada', 'novia']) {
          const path = 'published/' + audience + '/events/' + key;
          observedPaths.push(path);
          await setDoc(doc(db, path), event);
        }
      }
      const secret = 'secretEvents/' + suffix;
      observedPaths.push(secret);
      await setDoc(doc(db, secret), {
        date: '2027-03-27',
        title: 'Actividad reservada de prueba',
        internalNotes: 'Texto reservado de prueba',
      });
    });
    const readDocuments = async () => {
      let docs: unknown[] = [];
      await env.withSecurityRulesDisabled(async (context) => {
        const db = context.firestore();
        docs = await Promise.all(
          observedPaths.map(async (path) => (await getDoc(doc(db, path))).data()),
        );
      });
      return docs;
    };
    const before = await readDocuments();
    await page.clock.setFixedTime(new Date('2026-12-02T18:00:00Z'));
    await page.setViewportSize({ width: 1440, height: 980 });
    await page.goto('/viaje');
    await expect(page.getByRole('heading', { name: 'Hola, Clara.' })).toBeVisible();
    await capture(page, 'panel.png');

    // A new document isolates preview listeners from the organizer dashboard's open streams.
    await page.goto('about:blank');
    const writes: string[] = [],
      privateQueries: string[] = [];
    function inspect(req: Request) {
      const url = new URL(req.url());
      if (url.port !== '8187') return;
      if (/\/Write\/|:commit|:batchWrite/.test(url.pathname)) writes.push(url.pathname);
      const params = [
        ...url.searchParams.values(),
        ...new URLSearchParams(req.postData() ?? '').values(),
      ];
      if (
        params.some((value) =>
          /secretEvents|ledgerNotes|brideDrafts|adminDrafts|"allDescendants":true/.test(value),
        )
      )
        privateQueries.push(url.pathname);
    }
    page.on('request', inspect);
    await page.setViewportSize({ width: 390, height: 1010 });
    await page.goto('/vista/invitada');
    const banner = page.getByRole('region', { name: 'Vista de usuaria' });
    const select = banner.getByLabel('Participante');
    await expect(banner).toContainText('Vista previa de Invitada · Solo lectura');
    await expect(select).toBeEnabled();
    const bottom = page.getByRole('navigation', { name: 'Navegación inferior' });
    await bottom.getByRole('link', { name: 'Mi perfil' }).click();
    await page.getByRole('link', { name: 'Mis vuelos', exact: true }).click();
    await expect(page.getByText('Tu vuelo aparecerá aquí cuando esté asignado.')).toBeVisible();
    await select.selectOption(ids[1]);
    await expect(banner).toContainText('Vista previa de Alba Prueba · Solo lectura');
    await expect(page.getByText('TEST 1', { exact: false })).toBeVisible();
    await expect(page.getByRole('button', { name: /editar vuelo|registrar vuelo/i })).toHaveCount(
      0,
    );
    await bottom.getByRole('link', { name: 'Inicio' }).click();
    await expect(page.getByRole('heading', { name: 'Hola, Alba.' })).toBeVisible();
    await expect(page.getByText('Llegada a Las Vegas', { exact: true }).first()).toBeVisible();
    await capture(page, 'invitada.png');
    await bottom.getByRole('link', { name: 'Preparativos' }).click();
    await expect(page.getByLabel('Pasaporte vigente')).toBeChecked();
    await expect(page.getByLabel('Pasaporte vigente')).toBeDisabled();
    await bottom.getByRole('link', { name: 'Mi perfil' }).click();
    await expect(page.getByRole('button', { name: 'Guardar nombre' })).toHaveCount(0);
    await page.getByRole('link', { name: 'Mis cuentas', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Concepto de prueba 1' })).toBeVisible();
    await expect(page.getByText('Concepto de prueba 0')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /registrar|corregir|liquidar/i })).toHaveCount(0);
    await page.getByRole('link', { name: 'Volver a mi perfil' }).click();
    await bottom.getByRole('link', { name: 'Itinerario' }).click();
    await page.setViewportSize({ width: 1200, height: 950 });
    await expect(page.getByRole('link', { name: 'Ver boletos' })).toHaveAttribute(
      'href',
      'https://example.test/boletos',
    );
    await expect(page.locator('.agenda-day')).toHaveCount(5);
    await expect(page.locator('.agenda-lock')).toHaveCount(3);
    await expect(page.getByText('Aún por revelar', { exact: true })).toHaveCount(3);
    await expect(page.getByText('Actividad reservada de prueba')).toHaveCount(0);
    await capture(page, 'calendario.png');
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect(banner.getByRole('link', { name: 'Volver a mi panel' })).toBeInViewport();

    await banner.getByRole('link', { name: 'Novia', exact: true }).click();
    await expect(select).toHaveValue('');
    await select.selectOption(ids[2]);
    await expect(banner).toContainText('Vista previa de Luna Prueba · Solo lectura');
    await page.reload();
    await expect(select).toHaveValue(ids[2]);
    await page.goto('/vista/novia/pase/' + ids[2] + '/cuentas');
    await expect(page.getByRole('heading', { name: 'Concepto de prueba 2' })).toBeVisible();
    await expect(page.getByText('Concepto de prueba 1')).toHaveCount(0);
    await page.goto('/vista/novia/pase/' + ids[0] + '/vuelos');
    await expect(banner.getByRole('status')).toContainText('no está disponible');
    await expect(page.getByText('TEST 0', { exact: false })).toHaveCount(0);
    page.off('request', inspect);
    expect(writes).toEqual([]);
    expect(privateQueries).toEqual([]);
    await banner.getByRole('link', { name: 'Volver a mi panel' }).click();
    await expect(page.getByRole('heading', { name: 'Hola, Clara.' })).toBeVisible();
    for (const viewer of [guest, bride]) {
      await viewer.goto('/vista/invitada/pase/' + ids[1] + '/cuentas');
      await expect(viewer).toHaveURL(/\/viaje$/);
      await expect(viewer.getByRole('region', { name: 'Vista de usuaria' })).toHaveCount(0);
      await viewer.goto('/viaje/itinerario');
      const ticket = viewer.locator('.agenda-ticket').filter({ hasText: 'Magic Mike' });
      await expect(ticket).toContainText('19:30');
      await expect(ticket).toContainText('7:30 p. m. en Las Vegas');
      await expect(ticket.getByRole('link', { name: /Ver boletos/ })).toHaveAttribute(
        'target',
        '_blank',
      );
      await expect(viewer.getByText('Actividad reservada de prueba')).toHaveCount(0);
    }
    expect(await readDocuments()).toEqual(before);
  } finally {
    await Promise.all(otherContexts.map((context) => context.close()));
    await env.cleanup();
  }
});
