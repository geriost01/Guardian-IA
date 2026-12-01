import test from 'node:test';
import assert from 'node:assert/strict';
import { activationProgressText } from '../src/activation-progress.js';

test('activation status names the preparation stage and advances its elapsed time', () => {
  assert.equal(activationProgressText({ phase: 'storage', elapsedSeconds: 8 }), 'Abriendo el modelo guardado · 8 s');
  assert.equal(activationProgressText({ phase: 'preparing', elapsedSeconds: 46 }), 'Preparando el modelo para el motor · 46 s');
  assert.equal(activationProgressText({ phase: 'checking', elapsedSeconds: 49 }), 'Comprobando el motor disponible · 49 s');
  assert.equal(activationProgressText({ phase: 'saving', elapsedSeconds: 81 }), 'Finalizando la activación · 81 s');
});

test('activation status reports actual CPU/GPU attempt time without inventing a percentage', () => {
  assert.equal(activationProgressText({ phase: 'runtime', backend: 'cpu', elapsedSeconds: 320, attemptElapsedSeconds: 320, deadlineSeconds: 720 }),
    'Activando motor CPU · 320 / 720 s · 320 s total · Mantén Guardián en pantalla');
  assert.equal(activationProgressText({ phase: 'runtime', backend: 'gpu', elapsedSeconds: 35, attemptElapsedSeconds: 35 }),
    'Activando motor GPU · 35 s · 35 s total · Mantén Guardián en pantalla');
  assert.equal(activationProgressText({ phase: 'storage', loaded: 25, total: 100, elapsedSeconds: 12 }), 'Preparando archivo local · 25 % · 12 s');
});
