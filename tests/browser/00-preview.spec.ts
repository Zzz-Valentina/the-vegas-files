import { expect, test, type Page, type Request } from '@playwright/test';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { randomUUID } from 'node:crypto';
import { collection, doc, getDoc, getDocs, setDoc, updateDoc } from 'firebase/firestore';
import { expectTableUnavailable, project, register } from './fixtures';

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

async function captureColorSweep(page: Page) {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.getByRole('button', { name: /jueves.*25/i }).click();
  const arrival = page.locator('.agenda-arrival');
  await arrival.scrollIntoViewIfNeeded();
  // Sample the real CSS animation at fixed times so screenshots are repeatable across machines.
  await expect(arrival).toHaveAttribute('data-reveal', 'shown');
  const mask = arrival.locator('.agenda-reveal-mask');
  for (const [ms, name] of [[120, '1-gris'], [715, '2-barrido'], [1239, '3-final']] as const) {
    await mask.evaluate((element, time) => {
      const animation = element.getAnimations()[0];
      if (!animation) throw new Error('Falta el barrido de color de la tarjeta.');
      animation.pause();
      animation.currentTime = time;
    }, ms);
    await arrival.screenshot({path:test.info().outputPath('color-' + name + '.png')});
  }
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(mask).toHaveCSS('visibility','hidden');
}

async function checkParticipantHome(page: Page, role: 'invitada' | 'novia', name: string) {
  const heading = role === 'invitada' ? 'Hola, ' + name : 'Vegas es tuya, Ana';
  const subtitle =
    role === 'invitada'
      ? 'Tu aventura en Las Vegas comienza aquí'
      : 'Tu familia, una ciudad y un viaje preparado para ti';
  await page.clock.setFixedTime(new Date('2026-12-02T18:00:00Z'));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [device, width, height, image] of [
    ['movil', 390, 844, 'strip-mobile.webp'],
    ['escritorio', 1440, 960, 'strip-sunset.webp'],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto('/viaje');
    const hero = page.locator('.participant-hero');
    await expect(hero.getByRole('heading', { level: 1, name: heading, exact: true })).toBeVisible();
    await expectTableUnavailable(page);
    await expect(hero).toContainText(subtitle);
    await expect(hero.locator('.participant-countdown')).toContainText('113');
    const illustration = hero.locator('picture.hero-art img');
    await expect(illustration).toBeVisible();
    const source = await illustration.evaluate(async (element: HTMLImageElement) => {
      await element.decode();
      return element.currentSrc;
    });
    expect(new URL(source).pathname.split('/').pop()).toBe(image);
    const downloads = await page.evaluate((url) =>
      (performance.getEntriesByName(url) as PerformanceResourceTiming[]).filter(
        (entry) => entry.transferSize > 0,
      ).length, source);
    expect(downloads).toBeLessThanOrEqual(1);
    const bounds = await hero.boundingBox();
    expect(bounds!.width).toBeGreaterThanOrEqual(width - 18);
    await expect(hero.locator('.participant-copy')).toHaveCSS('animation-name', 'none');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(hero.locator('.participant-copy')).toHaveCSS('animation-name', 'cover-in');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const itinerary = page.getByRole('link', { name: 'Ver itinerario', exact: true });
    await expect(itinerary).toBeVisible();
    expect((await itinerary.boundingBox())!.y).toBeGreaterThanOrEqual(bounds!.y + bounds!.height);
    const pageWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(pageWidth).toBeLessThanOrEqual(width);
    await page.evaluate(async () => { await document.fonts.ready; });
    await page.screenshot({ path: test.info().outputPath(role + '-' + device + '.png') });
  }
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
        observedPaths.push(account, flight, charge, 'packing/' + uid + '/items/0-0',
          'luckyPasses/' + uid, 'familyPlayers/' + uid);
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
      const friday = { clue: 'Artículo de ropa rosa', morePlans: true };
      for (const target of ['tripDays/2027-03-26', 'calendarDrafts/2027-03-26']) {
        observedPaths.push(target);
        await setDoc(doc(db, target), friday);
      }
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
    await expect(page.getByRole('heading', { name: 'Hola, Clara Prueba', exact: true })).toBeVisible();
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
          /secretEvents|ledgerNotes|brideDrafts|adminDrafts|calendarDrafts|"allDescendants":true/.test(value),
        )
      )
        privateQueries.push(url.pathname);
    }
    page.on('request', inspect);
    await page.setViewportSize({ width: 390, height: 1010 });
    await page.goto('/vista/invitada/mesa');
    await expect(page).toHaveURL(/\/vista\/invitada$/);
    const banner = page.getByRole('region', { name: 'Vista de usuaria' });
    const select = banner.getByLabel('Participante');
    await expect(banner).toContainText('Vista previa de Invitada · Solo lectura');
    await expect(page.getByRole('heading', { name: 'Así se verá tu pase', exact: true })).toBeVisible();
    await expectTableUnavailable(page);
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
    await expect(page.getByRole('heading', { name: 'Hola, Alba Prueba', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Descubrir mi número' })).toHaveCount(0);
    await expect(page.getByText('Llegada a Las Vegas', { exact: true }).first()).toBeVisible();
    await capture(page, 'invitada.png');
    await page.goto('/vista/invitada/pase/' + ids[1] + '/mesa');
    await expect(page).toHaveURL('/vista/invitada/pase/' + ids[1]);
    await expect(page.getByRole('heading', { name: 'Hola, Alba Prueba' })).toBeVisible();
    await expectTableUnavailable(page);
    await bottom.getByRole('link', { name: 'Preparativos' }).click();
    await expect(page.getByLabel('Pasaporte', { exact: true })).toBeChecked();
    await expect(page.getByLabel('Pasaporte', { exact: true })).toBeDisabled();
    await bottom.getByRole('link', { name: 'Mi perfil' }).click();
    await expect(page.getByRole('button', { name: 'Guardar nombre' })).toHaveCount(0);
    await page.getByRole('link', { name: 'Mis cuentas', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Concepto de prueba 1' })).toBeVisible();
    await expect(page.getByText('Concepto de prueba 0')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /registrar|corregir|liquidar/i })).toHaveCount(0);
    await page.getByRole('link', { name: 'Volver a mi perfil' }).click();
    await bottom.getByRole('link', { name: 'Itinerario' }).click();
    const calendar = page.getByRole('table', { name: /Marzo 2027/i });
    await expect(calendar.getByRole('columnheader')).toHaveCount(7);
    await expect(calendar.getByRole('button')).toHaveCount(5);
    await expect(calendar.getByRole('button', { name: /jueves.*25/i })).toHaveAttribute('aria-pressed','true');
    await calendar.getByRole('button',{name:/domingo.*28/i}).click();
    await expect(page.getByText('Aún por revelar', { exact:true })).toBeVisible();
    await calendar.getByRole('button', { name:/viernes.*26/i }).click();
    await expect(page.getByRole('heading', { name: 'Pista del día' })).toBeVisible();
    await expect(page.getByText('Artículo de ropa rosa', {exact:true})).toBeVisible();
    await expect(page.getByText('Hay más planes para este día. Los iremos revelando.')).toBeVisible();
    await page.setViewportSize({ width: 1200, height: 950 });
    await expect(page.getByRole('link', { name: 'Ver boletos' })).toHaveAttribute(
      'href',
      'https://example.test/boletos',
    );
    await expect(page.locator('.agenda-lock')).toHaveCount(1);
    await expect(page.getByText('Actividad reservada de prueba')).toHaveCount(0);
    await capture(page, 'calendario.png');
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect(banner.getByRole('link', { name: 'Volver a mi panel' })).toBeInViewport();

    await banner.getByRole('link', { name: 'Novia', exact: true }).click();
    await expect(select).toHaveValue('');
    await page.goto('/vista/novia/mesa');
    await expect(page).toHaveURL(/\/vista\/novia$/);
    await expectTableUnavailable(page);
    await select.selectOption(ids[2]);
    await expect(banner).toContainText('Vista previa de Luna Prueba · Solo lectura');
    await page.goto('/vista/novia/pase/' + ids[2] + '/mesa');
    await expect(page).toHaveURL('/vista/novia/pase/' + ids[2]);
    await expect(page.getByRole('heading', { name: 'Vegas es tuya, Ana' })).toBeVisible();
    await expectTableUnavailable(page);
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
    await expect(page.getByRole('heading', { name: 'Hola, Clara Prueba', exact: true })).toBeVisible();
    for (const [viewer, role, name] of [[guest, 'invitada', names[1]], [bride, 'novia', names[2]]] as const) {
      await viewer.goto('/viaje/mesa');
      await expect(viewer).toHaveURL(/\/viaje$/);
      await expectTableUnavailable(viewer);
      await viewer.goto('/vista/invitada/pase/' + ids[1] + '/cuentas');
      await expect(viewer).toHaveURL(/\/viaje$/);
      await expect(viewer.getByRole('region', { name: 'Vista de usuaria' })).toHaveCount(0);
      await checkParticipantHome(viewer, role, name);
      await viewer.goto('/viaje/itinerario');
      await viewer.getByRole('button', {name:/viernes.*26/i}).click();
      const ticket = viewer.locator('.agenda-ticket').filter({ hasText: 'Magic Mike' });
      await expect(ticket).toContainText('19:30');
      await expect(ticket).toContainText('7:30 p. m. en Las Vegas');
      await expect(ticket.getByRole('link', { name: /Ver boletos/ })).toHaveAttribute(
        'target',
        '_blank',
      );
      await expect(viewer.getByText('Actividad reservada de prueba')).toHaveCount(0);
      if (role === 'invitada') {
        await viewer.setViewportSize({width:390,height:844});
        await capture(viewer, 'calendario-movil.png');
        await captureColorSweep(viewer);
      }
    }
    expect(await readDocuments()).toEqual(before);
  } finally {
    await Promise.all(otherContexts.map((context) => context.close()));
    await env.cleanup();
  }
});
