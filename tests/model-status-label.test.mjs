import test from 'node:test';
import assert from 'node:assert/strict';
import { modelStatusLabel } from '../src/model-status-label.js';

test('shows that a saved model needs activation after a failed load', () => {
  assert.equal(modelStatusLabel({ installed: true }), 'Modelo guardado · activar');
});

test('keeps preparation status while an installed model is loading', () => {
  assert.equal(modelStatusLabel({ installed: true, busy: true }), 'Preparando modelo…');
});

test('shows the active model only after it is loaded', () => {
  assert.equal(modelStatusLabel({ modelName: 'Guardián', installed: true }), 'Guardián · en dispositivo');
});

test('shows the local library when no model has been downloaded', () => {
  assert.equal(modelStatusLabel(), 'Biblioteca local');
});
