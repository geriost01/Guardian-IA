import test from "node:test";
import assert from "node:assert/strict";
import { collectSyncPages } from "../src/messaging/sync-pages.js";

test("sync collects consecutive pages and advances the cursor without skipping events", async () => {
  const cursors = [];
  const result = await collectSyncPages(async cursor => {
    cursors.push(cursor);
    if (cursor === 0) return { events: [{ id: 2 }, { id: 4 }], cursor: 4, hasMore: true };
    if (cursor === 4) return { events: [{ id: 7 }], cursor: 7, hasMore: false };
    throw new Error("unexpected cursor");
  }, 0, 3);

  assert.deepEqual(cursors, [0, 4]);
  assert.deepEqual(result.events.map(event => event.id), [2, 4, 7]);
  assert.equal(result.cursor, 7);
  assert.equal(result.hasMore, false);
  assert.equal(result.pages, 2);
});

test("sync bounds each run to five pages and reports remaining backlog", async () => {
  const cursors = [];
  const result = await collectSyncPages(async cursor => {
    cursors.push(cursor);
    return { events: [{ id: cursor + 1 }], cursor: cursor + 1, hasMore: true };
  }, 0, 100);

  assert.deepEqual(cursors, [0, 1, 2, 3, 4]);
  assert.equal(result.events.length, 5);
  assert.equal(result.cursor, 5);
  assert.equal(result.hasMore, true);
  assert.equal(result.pages, 5);
});

test("sync rejects malformed pages and invalid event ordering", async t => {
  const invalidPages = [
    { events: [{ id: 2 }, { id: 2 }], cursor: 2, hasMore: false },
    { events: [{ id: 3 }], cursor: 2, hasMore: false },
    { events: [], cursor: 0, hasMore: true },
    { events: [{ id: 0 }], cursor: 0, hasMore: false },
  ];
  for (const page of invalidPages) {
    await t.test(JSON.stringify(page), async () => {
      await assert.rejects(collectSyncPages(async () => page, 0), TypeError);
    });
  }
  await assert.rejects(collectSyncPages(async () => null, 0), TypeError);
  await assert.rejects(collectSyncPages(async () => ({}), 0), TypeError);
});
