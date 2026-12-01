import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculateClock } from '../scripts/evaluation-clock.mjs';

test('clock tool handles ordinary duration arithmetic with UTC rather than local DST', () => {
  assert.equal(calculateClock('07:48 + 26 minutes'), '07:48 + 26 minutes = 08:14; desplazamiento de dia: 0');
  assert.equal(calculateClock('19:10 - 1.5 horas'), '19:10 - 1.5 horas = 17:40; desplazamiento de dia: 0');
  assert.equal(calculateClock('14:25 - 13:50'), '14:25 - 13:50 = 35 minutos (mismo dia)');
  assert.equal(calculateClock('13:50 - 14:25'), '13:50 - 14:25 = -35 minutos (mismo dia)');
});

test('clock tool preserves day rollover and fractional minutes explicitly', () => {
  assert.equal(calculateClock('23:50 + 20 min'), '23:50 + 20 min = 00:10; desplazamiento de dia: 1');
  assert.equal(calculateClock('00:05 - 10 minutos'), '00:05 - 10 minutos = 23:55; desplazamiento de dia: -1');
  assert.equal(calculateClock('12:00 + 0.5 min'), '12:00 + 0.5 min = 12:00:30; desplazamiento de dia: 0');
});

test('clock tool rejects ambiguous, invalid or out-of-domain expressions', () => {
  for (const input of ['24:00 + 1 min', '10:99 + 1 min', '12:00 + 100000000 hours', '12:00 + 0.001 min', '12:00 + 10', '12:00 + 1 month', 'yesterday at noon', '12:00 + process.exit() hours']) {
    assert.equal(calculateClock(input), null, input);
  }
});
