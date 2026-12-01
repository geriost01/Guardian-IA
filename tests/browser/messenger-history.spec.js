import { test, expect } from "@playwright/test";
import { ROOM_ID } from "./shared-room-fixture.js";

test.use({ serviceWorkers: "block" });

test("large saved room histories render a bounded recent window offline", async ({ page }) => {
  const messageCount = test.info().project.name === "webkit-mobile" ? 500 : 100_000;
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.goto("/");
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true");

  await page.evaluate(async ({ roomId, messageCount }) => {
    const database = await new Promise((resolve, reject) => {
      const request = indexedDB.open("guardian-v2", 3);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const room = {
      id: "active", roomId, secret: "A".repeat(43), nickname: "Ana",
      deviceId: "22222222-2222-4222-8222-222222222222", cursor: messageCount,
    };
    const writeBatch = (start, end, initialize) => new Promise((resolve, reject) => {
      const transaction = database.transaction(["messenger-room", "messenger-room-messages"], "readwrite");
      if (initialize) transaction.objectStore("messenger-room").put(room);
      const store = transaction.objectStore("messenger-room-messages");
      for (let seq = start; seq <= end; seq++) {
        const clientMessageId = `history-${seq}`;
        store.put({ id: `${roomId}:${clientMessageId}`, roomId, clientMessageId,
          senderId: "33333333-3333-4333-8333-333333333333", senderName: "Beto",
          text: `Mensaje ${seq}`, createdAt: seq, seq, status: "sent" });
      }
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error || Error("No se pudo sembrar el historial local."));
    });
    for (let start = 1; start <= messageCount; start += 500) {
      await writeBatch(start, Math.min(messageCount, start + 499), start === 1);
    }
    database.close();
    Object.defineProperty(navigator, "onLine", { configurable: true, value: false });
  }, { roomId: ROOM_ID, messageCount });

  const started = await page.evaluate(() => performance.now());
  await page.locator("#messenger-button").click();
  await expect(page.locator("#messenger-room-active")).toBeVisible();
  const visible = page.locator("#messenger-room-messages article p");
  await expect(visible).toHaveCount(200, { timeout: 30_000 });
  await expect(visible.first()).toHaveText(`Mensaje ${messageCount - 199}`);
  await expect(visible.last()).toHaveText(`Mensaje ${messageCount}`);
  expect(await page.locator("#messenger-room-messages article").count()).toBe(200);
  const renderMilliseconds = await page.evaluate(startedAt => performance.now() - startedAt, started);
  console.log(`${test.info().project.name}: rendered 200 of ${messageCount} messages in ${Math.round(renderMilliseconds)} ms.`);
  expect(pageErrors).toEqual([]);
});
