import { test, expect } from "@playwright/test";
import { createRoomRelay, installRoomRelay, seedRoomApiBase, setSyntheticOffline } from "./shared-room-fixture.js";

test.use({ serviceWorkers: "block" });

async function preparePage(page, relay) {
  await installRoomRelay(page, relay);
  await page.addInitScript(() => {
    if (localStorage.getItem("guardian-room-test-offline") === "true") {
      Object.defineProperty(navigator, "onLine", { configurable: true, value: false });
    }
  });
  await page.goto("/");
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true");
  await seedRoomApiBase(page);
}

async function openMessages(page) {
  await page.locator("#messenger-button").click();
  await expect(page.locator("#messenger-dialog")).toBeVisible();
}

test("two friends join by link, queue offline across reload, and retry a lost send only once", async ({ browser }) => {
  const relay = createRoomRelay();
  const contextA = await browser.newContext();
  const contextB = await browser.newContext();
  const pageA = await contextA.newPage();
  const pageB = await contextB.newPage();
  const text = '<img src=x onerror="window.__guardianXss=1"> Hola, Beto';

  try {
    await preparePage(pageA, relay);
    await openMessages(pageA);
    await expect(pageA.locator("#messenger-room-start")).toBeVisible();
    await pageA.locator("#messenger-room-create-name").fill("Ana");
    await pageA.locator("#messenger-room-create").click();
    await expect(pageA.locator("#messenger-room-title")).toHaveText("Sala compartida · Ana");
    const invite = await pageA.locator("#messenger-room-invite-link").evaluate(element => element.value);
    expect(invite).toMatch(/#sala=/);

    await preparePage(pageB, relay);
    await pageB.goto(invite);
    await expect(pageB.locator("#messenger-dialog")).toBeVisible();
    await expect(pageB.locator("#messenger-room-invite")).toHaveValue(invite);
    await pageB.locator("#messenger-room-join-name").fill("Beto");
    await pageB.locator("#messenger-room-join").click();
    await expect(pageB.locator("#messenger-room-title")).toHaveText("Sala compartida · Beto");

    await setSyntheticOffline(pageA, true);
    await expect(pageA.locator("#messenger-room-status-active")).toContainText("Sin internet");
    await pageA.locator("#messenger-room-input").fill(text);
    await pageA.locator("#messenger-room-send-form button[type=submit]").click();
    const pendingA = pageA.locator("#messenger-room-messages article").filter({ hasText: text });
    await expect(pendingA).toHaveCount(1);
    await expect(pendingA).toContainText("Pendiente en este dispositivo");
    await expect(pageB.locator("#messenger-room-messages article").filter({ hasText: text })).toHaveCount(0);

    await pageA.reload();
    await expect(pageA.locator("body")).toHaveAttribute("data-ready", "true");
    await openMessages(pageA);
    await expect(pageA.locator("#messenger-room-active")).toBeVisible();
    const restoredA = pageA.locator("#messenger-room-messages article").filter({ hasText: text });
    await expect(restoredA).toHaveCount(1);
    await expect(restoredA).toContainText("Pendiente en este dispositivo");

    relay.dropNextSendResponse();
    await setSyntheticOffline(pageA, false);
    await expect.poll(() => relay.messageCount).toBe(1);
    await expect.poll(() => relay.sendAttempts).toBe(1);
    await expect(restoredA).toContainText("Pendiente en este dispositivo");

    await pageA.evaluate(() => window.dispatchEvent(new Event("online")));
    await expect.poll(() => relay.sendAttempts).toBe(2);
    await expect.poll(() => relay.messageCount).toBe(1);
    await expect(restoredA).toContainText("Enviado al servidor");

    const receivedB = pageB.locator("#messenger-room-messages article").filter({ hasText: text });
    await expect(receivedB).toHaveCount(1, { timeout: 12_000 });
    await expect(receivedB).toContainText("Hola, Beto");
    expect(await pageA.locator("#messenger-room-messages img").count()).toBe(0);
    expect(await pageA.evaluate(() => window.__guardianXss || null)).toBeNull();
  } finally {
    await contextA.close();
    await contextB.close();
  }
});
