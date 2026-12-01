import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../messaging/worker/src/index.js';
import { MODELS } from '../src/catalog.js';

const origin = 'https://guardian-534.pages.dev';
const allowedOrigins = `${origin},https://rough-resonance-17b6.yilberel.workers.dev`;
const signedUrl = 'https://us.aws.cdn.hf.co/xet-bridge-us/public-model?token=temporary';

test('model resume endpoint returns a fresh signed URL without following Hugging Face redirect', async () => {
  const originalFetch = globalThis.fetch;
  let upstreamRequest;
  globalThis.fetch = async (input, options) => {
    upstreamRequest = { url:String(input), ...options };
    return new Response(null, { status:302, headers:{location:signedUrl} });
  };
  try {
    const request = new Request(`https://rough-resonance-17b6.yilberel.workers.dev/v1/model-resume?offset=625000000`, {
      headers:{origin},
    });
    const response = await worker.fetch(request, { ALLOWED_ORIGINS:allowedOrigins });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.equal(response.headers.get('access-control-allow-origin'), origin);
    assert.deepEqual(await response.json(), { url:signedUrl, offset:625000000 });
    assert.equal(upstreamRequest.url, MODELS.find(model => model.id === 'qwen3-4b').url);
    assert.equal(upstreamRequest.headers.Range, `bytes=625000000-`);
    assert.equal(upstreamRequest.redirect, 'manual');
    assert.equal(upstreamRequest.cache, 'no-store');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('model resume endpoint rejects invalid offsets before contacting the host', async () => {
  const originalFetch = globalThis.fetch;
  let called = false;
  globalThis.fetch = async () => { called = true; throw Error('Unexpected fetch'); };
  try {
    const request = new Request('https://rough-resonance-17b6.yilberel.workers.dev/v1/model-resume?offset=-1', {
      headers:{origin},
    });
    const response = await worker.fetch(request, { ALLOWED_ORIGINS:allowedOrigins });
    assert.equal(response.status, 400);
    assert.equal(called, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('model resume endpoint rejects redirects to untrusted hosts', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(null, {
    status:302,
    headers:{location:'https://attacker.example/download'},
  });
  try {
    const request = new Request('https://rough-resonance-17b6.yilberel.workers.dev/v1/model-resume?offset=250000000', {
      headers:{origin},
    });
    const response = await worker.fetch(request, { ALLOWED_ORIGINS:allowedOrigins });
    assert.equal(response.status, 502);
    assert.match((await response.json()).message, /destino no autorizado/i);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
