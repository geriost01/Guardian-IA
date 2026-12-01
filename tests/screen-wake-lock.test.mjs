import test from 'node:test';
import assert from 'node:assert/strict';
import { acquireScreenWakeLock } from '../src/screen-wake-lock.js';

function visibilityDocument(initial = 'visible') {
  const listeners = new Map();
  return {
    visibilityState: initial,
    addEventListener(name, callback) { listeners.set(name, callback); },
    removeEventListener(name, callback) { if (listeners.get(name) === callback) listeners.delete(name); },
    setVisibility(value) { this.visibilityState = value; listeners.get('visibilitychange')?.(); },
    hasListener(name) { return listeners.has(name); },
  };
}

function wakeLockApi() {
  const locks = [];
  return {
    locks,
    wakeLock: { async request(type) {
      assert.equal(type, 'screen');
      const listeners = new Map();
      const lock = {
        releases: 0,
        addEventListener(name, callback) { listeners.set(name, callback); },
        async release() { this.releases++; listeners.get('release')?.(); },
      };
      locks.push(lock);
      return lock;
    } },
  };
}

test('acquires and releases a screen wake lock around a long operation', async () => {
  const documentRef = visibilityDocument();
  const navigatorRef = wakeLockApi();
  const release = await acquireScreenWakeLock(navigatorRef, documentRef);

  assert.equal(navigatorRef.locks.length, 1);
  await release();
  assert.equal(navigatorRef.locks[0].releases, 1);
  assert.equal(documentRef.hasListener('visibilitychange'), false);
});

test('reacquires the wake lock when the page returns to the foreground', async () => {
  const documentRef = visibilityDocument('hidden');
  const navigatorRef = wakeLockApi();
  const release = await acquireScreenWakeLock(navigatorRef, documentRef);
  assert.equal(navigatorRef.locks.length, 0);

  documentRef.setVisibility('visible');
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(navigatorRef.locks.length, 1);

  documentRef.setVisibility('hidden');
  await navigatorRef.locks[0].release();
  documentRef.setVisibility('visible');
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(navigatorRef.locks.length, 2);
  await release();
  assert.equal(navigatorRef.locks[1].releases, 1);
});

test('continues without a wake lock when the browser API is missing or denied', async () => {
  const noApi = await acquireScreenWakeLock({}, visibilityDocument());
  await noApi();

  const denied = await acquireScreenWakeLock({ wakeLock: { request: async () => { throw Error('denied'); } } }, visibilityDocument());
  await denied();
});
