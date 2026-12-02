import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { codeFor } from './fixtures';

test('la invitada confirma en otro navegador y continúa en la pestaña del registro', async ({
  browser,
  page,
  request,
}) => {
  const email = 'correo-' + randomUUID() + '@example.test';
  await page.goto('/registro');
  await page.getByLabel('Nombre', { exact: true }).fill('Invitada de prueba');
  await page.getByLabel('Correo electrónico').fill(email);
  await page.getByLabel('Contraseña', { exact: true }).fill(randomUUID());
  await page.getByRole('button', { name: 'Solicitar registro' }).click();
  await expect(page.getByRole('heading', { name: 'Verifica tu correo' })).toBeVisible();
  const code = await codeFor(request, email, 'VERIFY_EMAIL');
  const link = new URL('/auth/accion', page.url());
  link.search = new URLSearchParams({
    oobCode: code,
    mode: 'resetPassword',
    apiKey: '',
  }).toString();
  const other = await browser.newContext();
  try {
    const mail = await other.newPage();
    await mail.goto(link.href);
    await expect(mail.getByRole('heading', { name: 'Enlace no válido' })).toBeVisible();
    link.searchParams.set('mode', 'verifyEmail');
    await mail.goto(new URL('/auth/accion', link).href);
    const formLink = mail.getByLabel('Enlace del correo');
    await formLink.fill('https://otro-proyecto.firebaseapp.com/__/auth/action' + link.search);
    await mail.getByRole('button', { name: 'Comprobar enlace' }).click();
    await expect(mail.getByRole('status')).toContainText('The Vegas Files');
    await formLink.fill(
      'https://demo-vegas-files-test.firebaseapp.com/__/auth/action' + link.search,
    );
    await mail.getByRole('button', { name: 'Comprobar enlace' }).click();
    expect(new URL(mail.url()).search).toBe('');
    await expect(mail.getByRole('button', { name: 'Confirmar mi correo' })).toBeVisible();
    await page.getByRole('button', { name: 'Ya verifiqué mi correo' }).click();
    await expect(page.getByRole('heading', { name: 'Verifica tu correo' })).toBeVisible();
    await mail.getByRole('button', { name: 'Confirmar mi correo' }).click();
    await expect(mail.getByRole('heading', { name: 'Correo verificado' })).toBeVisible();
    await expect(mail.getByRole('link', { name: 'Ir al acceso' })).toBeVisible();
    await mail.goto(link.href);
    await expect(mail.getByRole('heading', { name: 'Enlace no válido' })).toBeVisible();
    await page.getByRole('button', { name: 'Ya verifiqué mi correo' }).click();
    await expect(page.getByRole('heading', { name: 'Cuenta pendiente' })).toBeVisible();
  } finally {
    await other.close();
  }
});

test('los enlaces incompletos y caducados explican cómo recuperar el acceso', async ({ page }) => {
  await page.goto('/auth/accion?mode=verifyEmail');
  await expect(page.getByRole('heading', { name: 'Enlace no válido' })).toBeVisible();
  await page.route('**/accounts:resetPassword?*', (route) =>
    route.fulfill({
      status: 400,
      json: { error: { code: 400, message: 'EXPIRED_OOB_CODE' } },
    }),
  );
  await page.goto('/auth/accion?mode=resetPassword&oobCode=prueba-caducada');
  await expect(page.getByRole('heading', { name: 'El enlace ha caducado' })).toBeVisible();
  await page.getByRole('link', { name: 'Solicitar otro enlace' }).click();
  await expect(page.getByRole('heading', { name: 'Recupera tu acceso' })).toBeVisible();
});
