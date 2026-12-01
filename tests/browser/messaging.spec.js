import { test, expect } from "@playwright/test";

test.use({ serviceWorkers: "block" });

test("the main Messages flow opens without a login or password", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true");
  await page.locator("#messenger-button").click();

  await expect(page.locator("#messenger-dialog")).toBeVisible();
  await expect(page.locator("#messenger-room-start")).toBeVisible();
  await expect(page.locator("#messenger-room-create")).toBeVisible();
  await expect(page.locator("#messenger-room-join")).toBeVisible();
  await expect(page.locator("#messenger-classic")).toBeHidden();
  await expect(page.locator("#messenger-password")).toBeHidden();
  await expect(page.locator("#messenger-room-status")).toContainText("No necesitas una cuenta ni contraseña");
});

test("an invalid invitation is rejected without creating or replacing a room", async ({ page }) => {
  await page.goto("/#sala=mal-enlace");
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true");
  await expect(page.locator("#messenger-dialog")).toBeVisible();
  await page.locator("#messenger-room-join").click();

  await expect(page.locator("#messenger-room-status")).toContainText("El enlace de Guardián no es válido");
  await expect(page.locator("#messenger-room-start")).toBeVisible();
  await expect(page.locator("#messenger-room-active")).toBeHidden();
  expect(await page.locator("#messenger-room-messages article").count()).toBe(0);
});
