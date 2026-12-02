import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, doc, getDoc, getDocs, updateDoc } from 'firebase/firestore';
import { login, project, register } from './fixtures';

async function checkBalance(page: Page, available: number, inPlay: number) {
  const amounts = page.getByRole('region', { name: 'Saldo de fichas' }).locator('strong');
  await expect(amounts).toHaveText([String(available), String(inPlay)]);
}

test('el número de la suerte, una predicción y sus fichas se conservan entre dispositivos', async ({
  browser, page, request, baseURL,
}, info) => {
  test.setTimeout(150000);
  const mobile = { baseURL, viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' as const };
  const admin = await browser.newPage(mobile);
  const second = await browser.newPage(mobile);
  const suffix = randomUUID();
  const guestName = 'Pilar de la Vega';
  const email = 'pilar-' + suffix + '@example.test';
  const adminEmail = 'gestora-' + suffix + '@example.test';
  const password = randomUUID();
  const env = await initializeTestEnvironment({
    projectId: project, firestore: { host: '127.0.0.1', port: 8187 },
  });
  const prompt = '¿De qué color será la primera maleta en la cinta el jueves?';
  const questionCard = (p: Page) => p.locator('.game-question').filter({ hasText: prompt });
  try {
    await Promise.all([
      register(page, request, guestName, email, password),
      register(admin, request, 'Clara de la Vega', adminEmail, randomUUID()),
    ]);
    let uid = '';
    await env.withSecurityRulesDisabled(async (context) => {
      const users = (await getDocs(collection(context.firestore(), 'accounts'))).docs;
      const guest = users.find((s) => s.get('email') === email)!;
      uid = guest.id;
      const manager = users.find((s) => s.get('email') === adminEmail)!;
      await Promise.all([updateDoc(guest.ref, { status: 'approved' }),
        updateDoc(manager.ref, { status: 'approved', role: 'administradora' })]);
    });
    await login(second, email, password);
    const discover = page.getByRole('button', { name: 'Descubrir mi número' });
    const skip = second.getByRole('button', { name: 'Omitir animación' });
    await Promise.all([expect(discover).toBeEnabled(), expect(skip).toBeEnabled()]);
    // Both clients start with the same unassigned pass.
    const [firstButton, secondButton] = await Promise.all([discover.elementHandle(), skip.elementHandle()]);
    await Promise.all([firstButton, secondButton].map((button) => button.evaluate((el: HTMLElement) => el.click())));
    const number = page.locator('.lucky-medallion');
    await expect(number).toHaveText(/^(?:[1-9]|[12][0-9]|3[0-6])$/);
    const result = await number.innerText();
    await expect(second.locator('.lucky-medallion')).toHaveText(result);
    await page.reload();
    await expect(number).toHaveText(result);
    await page.getByRole('link', { name: /La mesa familiar/ }).click();
    await second.getByRole('navigation', { name: 'Navegación inferior' }).getByRole('link', { name: 'La mesa' }).click();
    await admin.goto('/viaje/mas');
    await admin.getByRole('link', { name: /La mesa familiar/ }).click();
    await Promise.all([page, second, admin].map(p => checkBalance(p, 100, 0)));
    await expect(page.getByRole('heading', { name: 'Tus propuestas: 0/2' })).toBeVisible();
    const slot = page.locator('.proposal-slot').first();
    await slot.locator('summary').click();
    await slot.getByLabel('Pregunta', { exact: true }).fill(prompt);
    await slot.getByLabel('Respuestas, una por línea').fill('Rosa\nMorada\nOtro color');
    await slot.getByLabel('¿Cómo se decidirá el resultado?').fill('Cuenta el color principal de la primera maleta de nuestro grupo que aparezca en la cinta.');
    const future = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
    await slot.getByLabel('Cierre · hora de Las Vegas').fill(future + 'T18:00');
    await slot.getByRole('button', { name: 'Enviar a revisión' }).click();
    await expect(second.getByRole('heading', { name: 'Tus propuestas: 1/2' })).toBeVisible();
    await expect(questionCard(second)).toHaveCount(0);
    const review = admin.locator('.game-review').filter({ hasText: prompt });
    await review.getByRole('button', { name: 'Aprobar y publicar' }).click();
    const question = questionCard(page);
    await expect(question.getByRole('heading', { name: prompt })).toBeVisible();
    await page.evaluate(async () => { await document.fonts.ready; window.scrollTo(0, 0); });
    await page.screenshot({ path: info.outputPath('mesa-movil.png') });
    for (const p of [page, second]) {
      const card = questionCard(p);
      await card.getByLabel('Tu respuesta').selectOption({ label: 'Rosa' });
      await card.getByRole('button', { name: '10', exact: true }).click();
      await card.getByRole('button', { name: 'Revisar apuesta' }).click();
      await expect(card).toContainText('Si aciertas, recibirás 20 fichas en total.');
    }
    const confirms = await Promise.all([page, second].map(p => questionCard(p)
      .getByRole('button', { name: 'Confirmar apuesta' }).elementHandle()));
    await Promise.all(confirms.map((button) => button.evaluate((el: HTMLElement) => el.click())));
    await Promise.all([page, second].map(p => checkBalance(p, 90, 10)));
    await expect(page.locator('.game-ranking li').filter({ hasText: guestName }).locator('b')).toHaveText('100');
    const managed = questionCard(admin);
    await managed.getByText('Gestionar pregunta', { exact: true }).click();
    await managed.getByRole('button', { name: 'Cerrar apuestas ahora' }).click();
    await expect(question).toContainText('Apuestas cerradas');
    await managed.getByLabel('Resultado', { exact: true }).selectOption({ label: 'Rosa' });
    await managed.getByRole('button', { name: 'Revisar resultado' }).click();
    await managed.getByRole('button', { name: 'Confirmar resultado' }).click();
    await Promise.all([page, second].map(p => checkBalance(p, 110, 0)));
    await expect(page.getByText('¡Acertaste! Premio de 20 fichas en total.')).toBeVisible();
    await managed.getByRole('button', { name: 'Comprobar liquidación' }).click();
    await expect(managed.getByRole('status')).toContainText('Todas las apuestas están liquidadas.');
    await second.reload();
    await checkBalance(second, 110, 0);
    await env.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore();
      expect((await getDoc(doc(db, 'luckyPasses', uid))).get('number')).toBe(Number(result));
      expect((await getDocs(collection(db, 'familyPlayers', uid, 'familyBets'))).size).toBe(1);
    });
  } catch (error) {
    await info.attach('Mesa de la organizadora', {
      body: await admin.locator('main').innerText(),
      contentType: 'text/plain',
    });
    throw error;
  } finally {
    await Promise.all([admin.close(), second.close(), env.cleanup()]);
  }
});
