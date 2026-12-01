import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mathRequest } from '../src/math-request.js';
import { solveMath } from '../src/math-core.js';

function answer(input) {
  const request = mathRequest(input);
  return request && solveMath(request);
}

test('explicit Spanish and English arithmetic is evaluated exactly', () => {
  assert.equal(answer('¿Cuánto es 17 más 28?'), '17 + 28 = 45');
  assert.equal(answer('cuanto son 15 dividido entre 4'), '15 / 4 = 3.75');
  assert.equal(answer("What's 2 times 3?"), '2 * 3 = 6');
  assert.equal(answer('How much is 9 minus 12?'), '9 - 12 = -3');
  assert.equal(answer('¿Cuánto es 3 menos -2?'), '3 - -2 = 5');
  assert.equal(answer('What is -3 minus 2?'), '-3 - 2 = -5');
});

test('explicit percentage arithmetic supports both languages and decimal commas', () => {
  assert.equal(answer('¿Cuánto es 20 por ciento de 150?'), '20 * 150 / 100 = 30');
  assert.equal(answer('What is 12.5 percent of 80?'), '12.5 * 80 / 100 = 10');
  assert.equal(answer('Cuánto da 2,5 más 3?'), '2.5 + 3 = 5.5');
});

test('common number words in Spanish and English use the exact offline calculator', () => {
  assert.equal(answer('¿Cuánto es cinco más siete?'), '5 + 7 = 12');
  assert.equal(answer('¿Cuánto da treinta y cinco menos dos?'), '35 - 2 = 33');
  assert.equal(answer("What's twenty-one divided by seven?"), '21 / 7 = 3');
  assert.equal(answer('What is twenty percent of fifty?'), '20 * 50 / 100 = 10');
  assert.equal(answer('HOW MUCH IS EIGHT TIMES SIX?'), '8 * 6 = 48');
  assert.equal(mathRequest('What is one of the best books?'), null);
});

test('clear Spanish and English math follow-ups use only the immediately supplied exact result', () => {
  const previousResult = 45;
  assert.equal(solveMath(mathRequest('y eso dividido entre 2?', { previousResult })), '45 / 2 = 22.5');
  assert.equal(solveMath(mathRequest('ese resultado más 5', { previousResult })), '45 + 5 = 50');
  assert.equal(solveMath(mathRequest('and that multiplied by 3', { previousResult })), '45 * 3 = 135');
  assert.equal(solveMath(mathRequest('now divide by 2', { previousResult })), '45 / 2 = 22.5');
  assert.equal(mathRequest('y eso dividido entre 2?', { previousResult: NaN }), null);
  assert.equal(mathRequest('¿por qué dio 45?', { previousResult }), null);
  assert.equal(mathRequest('divide eso entre 2'), null);
});

test('ordinary questions and incomplete phrases remain for the language model', () => {
  assert.equal(mathRequest('What is a good amount of water to drink?'), null);
  assert.equal(mathRequest('Cuánto debo guardar cada mes?'), null);
  assert.equal(answer('Calculate the best route home'), null);
  assert.equal(mathRequest('What is 20 percent of the population?'), null);
});
