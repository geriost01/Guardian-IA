import test from 'node:test';
import assert from 'node:assert/strict';
import { responseTokenLimit } from '../src/response-budget.js';

test('limits output when the user explicitly asks for a short reply in Spanish or English', () => {
  assert.equal(responseTokenLimit('kien vende arepas? responde cortico'), 80);
  assert.equal(responseTokenLimit('What does he do? Keep it short.'), 80);
  assert.equal(responseTokenLimit('Explícalo brevemente, por favor.'), 80);
  assert.equal(responseTokenLimit('What does this mean? Answer in one sentence.'), 80);
  assert.equal(responseTokenLimit('I need a short answer.'), 80);
  assert.equal(responseTokenLimit('Dame una respuesta corta.'), 80);
  assert.equal(responseTokenLimit('Respóndeme en dos frases.'), 80);
});

test('caps short single requests while preserving the full budget for multipart or detailed requests', () => {
  assert.equal(responseTokenLimit('¿Cómo funciona esto?'), 96);
  assert.equal(responseTokenLimit('oye tengo arroz y huevo nomas q puedo hacer?'), 96);
  assert.equal(responseTokenLimit('Explain “keep it short” in Spanish.'), 96);
  assert.equal(responseTokenLimit('¿Cómo funciona esto? ¿Y qué necesito para empezar?'), 700);
  assert.equal(responseTokenLimit('Compara las ventajas y desventajas de estas opciones.'), 700);
  assert.equal(responseTokenLimit('Explica paso a paso aunque sea largo.'), 700);
  assert.equal(responseTokenLimit('Dame una respuesta extensa con ejemplos y contexto.'), 700);
});

test('uses a tighter budget for answer-only requests and the existing voice budget for speech', () => {
  assert.equal(responseTokenLimit('Solo la respuesta: ¿cuánto es 8 × 7?'), 80);
  assert.equal(responseTokenLimit('What is the result? Just the answer.'), 80);
  assert.equal(responseTokenLimit('Cuéntame una historia larga.', { voice: true }), 200);
});
