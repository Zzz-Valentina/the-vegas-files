import { expect, type Page, type APIRequestContext } from '@playwright/test';

export const project = 'demo-vegas-files-test';
export const authEmulator = 'http://127.0.0.1:9197';
export const identity = authEmulator + '/identitytoolkit.googleapis.com/v1/accounts:';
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
  const verified = await request.post(identity + 'update?key=demo', { data: { oobCode } });
  expect(verified.ok()).toBe(true);
  await page.getByRole('button', { name: 'Ya verifiqué mi correo' }).click();
  await expect(page.getByRole('heading', { name: 'Cuenta pendiente' })).toBeVisible();
}
export async function login(page: Page, email: string, password: string) {
  await page.goto('/acceso');
  await page.getByLabel('Correo electrónico').fill(email);
  await page.getByLabel('Contraseña', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
}
