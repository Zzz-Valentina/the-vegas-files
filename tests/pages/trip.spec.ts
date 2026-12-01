import { test, expect, type Page } from '@playwright/test';
const prefix = '/the-vegas-files/';
const nav = (page: Page) => page.getByRole('navigation', { name: 'Navegación inferior' });
async function switchPass(page: Page, role: string) {
  await page.getByRole('button', { name: 'Modo demo' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: new RegExp('^' + role + ' ') })
    .click();
}
test('pases, maleta, perfil y publicaciones por audiencia permanecen en la pestaña', async ({
  page,
}) => {
  await page.goto(prefix + 'demo/administradora/invitadas/');
  const card = page.locator('.person').filter({ hasText: 'Lía Coral' });
  await card.getByRole('button', { name: 'Aprobar pase' }).click();
  await expect(card).toContainText('Aprobada');
  await card.getByText('Gestionar pase de muestra').click();
  await card.getByRole('button', { name: 'Desactivar' }).click();
  await expect(card).toContainText('Desactivada');
  await card.getByRole('button', { name: 'Reactivar pase' }).click();
  await nav(page).getByText('Avisos').click();
  await page.getByLabel('Destinatarias').selectOption('novia');
  await page.getByLabel('Título', { exact: true }).fill('Aviso ficticio a la novia');
  await page.getByLabel('Mensaje', { exact: true }).fill('Texto de prueba');
  await page.getByRole('button', { name: 'Añadir aviso local' }).click();
  await switchPass(page, 'Invitada');
  await nav(page).getByText('Mi perfil').click();
  await page.getByLabel('Nombre ficticio del pase').fill('Luna Prueba');
  await page.getByRole('button', { name: 'Guardar nombre' }).click();
  await expect(page.getByRole('heading', { name: 'Luna Prueba' })).toBeVisible();
  await page.getByRole('link', { name: /Hotel y avisos/ }).click();
  await expect(page.getByText('Aviso ficticio a la novia')).toHaveCount(0);
  await nav(page).getByText('Preparativos').click();
  const task = page.getByLabel('Pasaporte vigente');
  await task.uncheck();
  await nav(page).getByText('Mi perfil').click();
  await nav(page).getByText('Preparativos').click();
  await expect(task).not.toBeChecked();
  await switchPass(page, 'Novia');
  await nav(page).getByText('Mi perfil').click();
  await page.getByRole('link', { name: /Hotel y avisos/ }).click();
  await expect(page.getByRole('heading', { name: 'Aviso ficticio a la novia' })).toBeVisible();
  await page.reload();
  await expect(page.getByText('Aviso ficticio a la novia')).toHaveCount(0);
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0]);
});

test('registro y recuperación muestran ejemplos sin transmitir credenciales', async ({ page }) => {
  const writes: string[] = [];
  page.on('request', (req) => {
    if (req.method() !== 'GET') writes.push(req.url());
  });
  await page.goto(prefix + 'registro/');
  await expect(page.getByLabel('Correo de muestra')).not.toBeEditable();
  await page.getByRole('button', { name: 'Ver solicitud pendiente' }).click();
  await expect(page.getByRole('heading', { name: 'Cuenta pendiente' })).toBeVisible();
  await page.getByRole('link', { name: 'Volver al acceso' }).click();
  await page.getByRole('link', { name: 'Olvidé mi contraseña' }).click();
  await page.getByRole('button', { name: 'Probar recuperación' }).click();
  await expect(page.getByRole('status')).toContainText('No se envió ningún correo');
  expect(writes).toEqual([]);
});
