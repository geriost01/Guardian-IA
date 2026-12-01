import { test, expect } from "@playwright/test";
import { createRoomRelay, installRoomRelay, seedRoomApiBase, ROOM_ID } from "./shared-room-fixture.js";

test.use({ serviceWorkers: "block" });

test("a delayed sync from a left room cannot leak messages into the next room", async ({ page }) => {
  const roomBId = "22222222-2222-4222-8222-000000000001";
  const relay = createRoomRelay();
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await installRoomRelay(page, relay);
  await page.goto("/");
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true");
  await seedRoomApiBase(page);
  await page.locator("#messenger-button").click();
  await page.locator("#messenger-room-create-name").fill("Ana");
  await page.locator("#messenger-room-create").click();
  await expect(page.locator("#messenger-room-title")).toHaveText("Sala compartida · Ana");
  await expect(page.locator("#messenger-room-create")).toBeEnabled();

  relay.seedMessage(ROOM_ID, { text: "Mensaje privado de la sala anterior" });
  const heldSync = relay.holdNextGet();
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await heldSync.started;

  await page.locator("#messenger-room-leave").click();
  await expect(page.locator("#messenger-room-start")).toBeVisible();
  await page.locator("#messenger-room-create-name").fill("Beto");
  await page.locator("#messenger-room-create").click();
  await expect(page.locator("#messenger-room-title")).toHaveText("Sala compartida · Beto");

  heldSync.release();
  await heldSync.completed;
  await page.waitForTimeout(100);
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect.poll(() => relay.getCountByRoom(roomBId), { timeout: 6000 }).toBeGreaterThan(0);
  await expect(page.locator("#messenger-room-status-active")).toContainText("Sala conectada");
  await expect(page.locator("#messenger-room-messages")).not.toContainText("Mensaje privado de la sala anterior");
  expect(pageErrors).toEqual([]);
});
