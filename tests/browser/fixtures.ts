import { expect, type Page, type APIRequestContext } from '@playwright/test';

export const project = 'demo-vegas-files-test';
export const authEmulator = 'http://127.0.0.1:9197';
export async function expectTableUnavailable(page: Page) {
  await expect(page.locator('a[href$="/mesa"], a[href$="/mesa/"]')).toHaveCount(0);
  await expect(page.getByRole('link', { name: /La mesa/i })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: /La mesa familiar|Preguntas de la familia/i })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /La mesa|Confirmar apuesta|Revisar apuesta|Enviar a revisión/i })).toHaveCount(0);
}
export async function codeFor(request: APIRequestContext, email: string, kind: string) {
  let code = '';
  await expect
    .poll(async () => {
      const r = await request.get(authEmulator + '/emulator/v1/projects/' + project + '/oobCodes');
      const data = await r.json();
      code =
        data.oobCodes.findLast(
          (c: { email: string; requestType: string }) =>
            c.email === email && c.requestType === kind,
        )?.oobCode || '';
      return !!code;
    })
    .toBe(true);
  return code;
}
export async function register(
  page: Page,
  request: APIRequestContext,
  name: string,
  email: string,
  password: string,
) {
  await page.goto('/registro');
  await page.getByLabel('Nombre', { exact: true }).fill(name);
  await page.getByLabel('Correo electrónico').fill(email);
  await page.getByLabel('Contraseña', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Solicitar registro' }).click();
  await expect(page.getByRole('heading', { name: 'Verifica tu correo' })).toBeVisible();
  const oobCode = await codeFor(request, email, 'VERIFY_EMAIL');
  await page.goto('/auth/accion?mode=verifyEmail&apiKey=&oobCode=' + encodeURIComponent(oobCode));
  await page.getByRole('button', { name: 'Confirmar mi correo' }).click();
  await expect(page.getByRole('heading', { name: 'Correo verificado' })).toBeVisible();
  await page.getByRole('link', { name: 'Ver mi pase' }).click();
  await expect(page.getByRole('heading', { name: 'Cuenta pendiente' })).toBeVisible();
}
export async function login(page: Page, email: string, password: string) {
  await page.goto('/acceso');
  await page.getByLabel('Correo electrónico').fill(email);
  await page.getByLabel('Contraseña', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
}
