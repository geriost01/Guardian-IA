import test from 'node:test';
import assert from 'node:assert/strict';
import { storageUsageDescription } from '../src/storage-usage-description.js';

test('describes web quota without calling a desktop browser a phone or Safari', () => {
  const text = storageUsageDescription({ usage: 100, available: 200, persistent: true }, value => `B${value}`);
  assert.match(text, /B100/);
  assert.match(text, /B200 de cuota disponible/);
  assert.match(text, /espacio libre total del equipo/);
  assert.match(text, /almacenamiento persistente/);
  assert.doesNotMatch(text, /teléfono|Safari|iPhone|iCloud/i);
});

test('explains when the browser does not report an available quota', () => {
  const text = storageUsageDescription({ usage: 100, available: null, persistent: false });
  assert.match(text, /datos de este sitio se guardan en este dispositivo/);
  assert.match(text, /no informa la cuota disponible/);
  assert.doesNotMatch(text, /teléfono|Safari|iPhone|iCloud/i);
});
