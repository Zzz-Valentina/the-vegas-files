import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, doc, getDoc, getDocs, query, updateDoc, where } from 'firebase/firestore';
import { login, project, register } from './fixtures';

test('dos sesiones descubren un único número de la suerte que persiste al volver al pase', async ({
  browser, page, request, baseURL,
}) => {
  const second = await browser.newPage({
    baseURL, viewport: { width: 390, height: 844 }, reducedMotion: 'reduce',
  });
  const email = 'pilar-' + randomUUID() + '@example.test';
  const password = randomUUID();
  const env = await initializeTestEnvironment({
    projectId: project, firestore: { host: '127.0.0.1', port: 8187 },
  });
  try {
    await register(page, request, 'Pilar de la Vega', email, password);
    let uid = '';
    await env.withSecurityRulesDisabled(async (context) => {
      const accounts = await getDocs(query(collection(context.firestore(), 'accounts'), where('email', '==', email)));
      const account = accounts.docs[0];
      uid = account.id;
      await updateDoc(account.ref, { status: 'approved' });
    });
    await login(second, email, password);
    const discover = page.getByRole('button', { name: 'Descubrir mi número' });
    const secondDiscover = second.getByRole('button', { name: 'Descubrir mi número' });
    await Promise.all([expect(discover).toBeEnabled(), expect(secondDiscover).toBeEnabled()]);
    await expect(page.getByRole('button', { name: 'Omitir animación' })).toHaveCount(0);
    // Both clients start with the same unassigned pass.
    const buttons = await Promise.all([discover.elementHandle(), secondDiscover.elementHandle()]);
    await Promise.all(buttons.map(button => button.evaluate(el => (el as HTMLButtonElement).click())));
    const number = page.locator('.lucky-medallion');
    await expect(number).toHaveText(/^(?:[1-9]|[12][0-9]|3[0-6])$/);
    const result = await number.innerText();
    await expect(second.locator('.lucky-medallion')).toHaveText(result);
    await page.reload();
    await expect(number).toHaveText(result);
    await env.withSecurityRulesDisabled(async (context) => {
      expect((await getDoc(doc(context.firestore(), 'luckyPasses', uid))).get('number')).toBe(Number(result));
    });
  } finally {
    await Promise.all([second.close(), env.cleanup()]);
  }
});
