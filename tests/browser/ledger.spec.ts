import { randomBytes } from 'node:crypto';
import { test, expect } from '@playwright/test';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, getDocs, query, updateDoc, where } from 'firebase/firestore';
import { login, project, register } from './fixtures';

test('dos cuentas conservan sus saldos individuales tras corregir un abono desde otro dispositivo', async ({
  browser,
  page,
  request,
  baseURL,
}) => {
  const phone = { baseURL, viewport: { width: 390, height: 844 } };
  const [second, guestPage, bridePage] = await Promise.all([
    browser.newPage(phone),
    browser.newPage(phone),
    browser.newPage(phone),
  ]);
  const env = await initializeTestEnvironment({
    projectId: project,
    firestore: { host: '127.0.0.1', port: 8187 },
  });
  const suffix = randomBytes(5).toString('hex');
  const email = 'cuentas-' + suffix + '@example.test';
  const password = randomBytes(18).toString('hex');
  const participants = [
    {
      page: guestPage,
      role: 'invitada',
      email: 'invitada-' + suffix + '@example.test',
      name: 'Pase A ' + suffix,
    },
    {
      page: bridePage,
      role: 'novia',
      email: 'novia-' + suffix + '@example.test',
      name: 'Pase B ' + suffix,
    },
  ];
  const concept = 'Traslado compartido ' + suffix;
  const privateNote = 'Referencia reservada ' + suffix;
  const correctionReason = 'Transferencia confirmada ' + suffix;
  try {
    await Promise.all([
      register(page, request, 'Organizadora Prueba', email, password),
      ...participants.map((person) =>
        register(person.page, request, person.name, person.email, password),
      ),
    ]);
    const ids = new Map<string, string>();
    await env.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore();
      for (const person of [{ email, role: 'administradora' }, ...participants]) {
        const accounts = await getDocs(
          query(collection(db, 'accounts'), where('email', '==', person.email)),
        );
        expect(accounts.size).toBe(1);
        const account = accounts.docs[0];
        ids.set(person.email, account.id);
        await updateDoc(account.ref, { role: person.role, status: 'approved' });
      }
    });
    // The equal split gives the remaining cent to the lexicographically first UID.
    const [first, other] = participants
      .map((person) => ({ ...person, id: ids.get(person.email)! }))
      .sort((a, b) => (a.id < b.id ? -1 : 1));
    await expect(page.getByRole('heading', { name: 'Hola, Organizadora Prueba', exact: true })).toBeVisible();
    await login(second, email, password);
    await expect(second.getByRole('heading', { name: 'Hola, Organizadora Prueba', exact: true })).toBeVisible();
    await page.goto('/viaje/cuentas');
    await page.getByRole('button', { name: 'Registrar cargo' }).click();
    await page.getByLabel('Concepto', { exact: true }).fill(concept);
    await page.getByLabel('Importe total').fill('10,01');
    await page.getByLabel('Moneda').selectOption('EUR');
    await page.getByLabel(first.name, { exact: true }).check();
    await page.getByLabel(other.name, { exact: true }).check();
    await page.getByLabel(/Nota privada/).fill(privateNote);
    await page.getByRole('button', { name: 'Guardar movimiento' }).click();
    await page.getByLabel('Detalle individual').selectOption(other.id);
    await expect(page.locator('.ledger-charge')).toContainText(/5,00\s*EUR/);
    await second.goto('/viaje/cuentas');
    for (const device of [page, second]) {
      await device.getByLabel('Detalle individual').selectOption(first.id);
      const charge = device.locator('.ledger-charge').filter({ hasText: concept });
      await expect(charge).toContainText(/5,01\s*EUR/);
      await charge.getByRole('button', { name: 'Registrar abono' }).click();
      await device.getByLabel('Importe', { exact: true }).fill('3,00');
    }
    await page.getByRole('button', { name: 'Guardar movimiento' }).click();
    await expect(page.locator('.ledger-charge')).toContainText(/2,01\s*EUR/);
    await second.getByRole('button', { name: 'Guardar movimiento' }).click();
    await expect(second.getByRole('alert')).toContainText('La cuenta ha cambiado');
    await second.reload();
    await second.getByLabel('Detalle individual').selectOption(first.id);
    const edited = second.locator('.ledger-charge');
    await expect(edited).toContainText(/2,01\s*EUR/);
    await expect(edited).toContainText(privateNote);
    await expect(second.getByText('Historial individual · 2 movimientos')).toBeVisible();
    await edited.getByRole('button', { name: 'Corregir pago' }).click();
    await second.getByLabel('Importe', { exact: true }).fill('2,50');
    await second.getByLabel('Motivo de la corrección').fill(correctionReason);
    await second.getByRole('button', { name: 'Guardar movimiento' }).click();
    await expect(edited).toContainText(/2,51\s*EUR/);

    for (const participant of [first, other]) {
      await participant.page.goto('/viaje/cuentas');
      await participant.page.reload();
      const personalCharge = participant.page.locator('.ledger-charge');
      await expect(personalCharge).toHaveCount(1);
      await expect(personalCharge).toContainText(concept);
      await expect(personalCharge).toContainText(
        participant === first ? /2,51\s*EUR/ : /5,00\s*EUR/,
      );
      await expect(participant.page.getByText(privateNote, { exact: false })).toHaveCount(0);
      await expect(participant.page.getByRole('button', { name: 'Corregir pago' })).toHaveCount(0);
      await participant.page.locator('.ledger-history summary').click();
      const history = participant.page.locator('.ledger-history');
      if (participant === first) {
        await expect(history).toContainText('3 movimientos');
        await expect(history).toContainText(/3,00\s*EUR/);
        await expect(history).toContainText(/2,50\s*EUR/);
        await expect(history).toContainText(correctionReason);
      } else {
        await expect(history).toContainText('1 movimiento');
        await expect(history).not.toContainText(correctionReason);
      }

      const client = env
        .authenticatedContext(participant.id, {
          email: participant.email,
          email_verified: true,
        })
        .firestore();
      const ownDocs = await getDocs(collection(client, 'ledgers', participant.id, 'tripCharges'));
      expect(ownDocs.size).toBe(1);
      const payload = JSON.stringify(ownDocs.docs[0].data());
      expect(payload).not.toContain(privateNote);
      expect(payload).not.toContain(participant === first ? other.id : first.id);
    }
  } finally {
    await Promise.all([second.close(), guestPage.close(), bridePage.close()]);
    await env.cleanup();
  }
});
