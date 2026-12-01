import { test, expect } from '@playwright/test';

test('explicit Spanish arithmetic phrasing uses the exact local calculator', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#empty')).toBeVisible();
  await page.locator('#input').fill('¿Cuánto es 17 más 28?');
  await page.getByRole('button', { name: 'Enviar mensaje', exact: true }).click();
  await expect(page.locator('.assistant .message-body').last()).toHaveText('17 + 28 = 45');
  await page.locator('#input').fill('y eso dividido entre 2?');
  await page.getByRole('button', { name: 'Enviar mensaje', exact: true }).click();
  await expect(page.locator('.assistant .message-body').last()).toHaveText('45 / 2 = 22.5');
  await page.locator('#input').fill('y eso más 1');
  await page.getByRole('button', { name: 'Enviar mensaje', exact: true }).click();
  await expect(page.locator('.assistant .message-body').last()).toHaveText('22.5 + 1 = 23.5');
  await page.locator('#input').fill('¿Cuánto es cinco más siete?');
  await page.getByRole('button', { name: 'Enviar mensaje', exact: true }).click();
  await expect(page.locator('.assistant .message-body').last()).toHaveText('5 + 7 = 12');
  await page.locator('#input').fill('¿Cuánto es 3 menos -2?');
  await page.getByRole('button', { name: 'Enviar mensaje', exact: true }).click();
  await expect(page.locator('.assistant .message-body').last()).toHaveText('3 - -2 = 5');
});

test('explicit English arithmetic phrasing uses the exact local calculator', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#empty')).toBeVisible();
  await page.locator('#input').fill("What's 2 times 3?");
  await page.getByRole('button', { name: 'Enviar mensaje', exact: true }).click();
  await expect(page.locator('.assistant .message-body').last()).toHaveText('2 * 3 = 6');
  await page.locator('#input').fill('and that divided by 2');
  await page.getByRole('button', { name: 'Enviar mensaje', exact: true }).click();
  await expect(page.locator('.assistant .message-body').last()).toHaveText('6 / 2 = 3');
  await page.locator('#input').fill('and that plus 4');
  await page.getByRole('button', { name: 'Enviar mensaje', exact: true }).click();
  await expect(page.locator('.assistant .message-body').last()).toHaveText('3 + 4 = 7');
  await page.locator('#input').fill("What's twenty-one divided by seven?");
  await page.getByRole('button', { name: 'Enviar mensaje', exact: true }).click();
  await expect(page.locator('.assistant .message-body').last()).toHaveText('21 / 7 = 3');
  await page.locator('#input').fill('What is -3 minus 2?');
  await page.getByRole('button', { name: 'Enviar mensaje', exact: true }).click();
  await expect(page.locator('.assistant .message-body').last()).toHaveText('-3 - 2 = -5');
});
