import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mathRequest } from '../src/math-request.js';
import { solveMath } from '../src/math-core.js';

test('English explicit math commands use the same exact local engines', () => {
  assert.match(solveMath(mathRequest('Solve the equation: 3*x+2=20')), /Solutions for[\s\S]*x = 6/);
  assert.match(solveMath(mathRequest('Solve the system: x+y=8; x-y=2')), /System solution[\s\S]*x = 5[\s\S]*y = 3/);
  assert.equal(solveMath(mathRequest('Convert 108 km/h to m/s')), '108 km/h = 30 m / s');
  assert.equal(solveMath(mathRequest('Simplify 3*x+4*x')), '7 * x');
  assert.equal(solveMath(mathRequest('Evaluate det([1,2;3,4])')), 'det([[1, 2], [3, 4]]) = -2');
  assert.match(solveMath(mathRequest('Differentiate x^3')), /Derivative with respect to x:[\s\S]*3 \* x \^ 2/);
  assert.equal(solveMath(mathRequest('Factorise x^2-4')), '(-2+x)*(2+x)');
});

test('English uncertainty and nonfinite results stay in English', () => {
  assert.match(solveMath(mathRequest('Solve x=x')), /every value/);
  assert.equal(solveMath(mathRequest('Solve 2=3')), 'The equality is false.');
  assert.match(solveMath(mathRequest('Calculate log(0)')), /no finite result/);
  assert.match(solveMath(mathRequest('Resuelve x=x')), /cualquier valor/);
});

test('natural conversations and executable expressions never become fabricated calculations', () => {
  for (const input of ['What is friendship?', 'I solve puzzles for fun', 'A derivative is a rate of change']) assert.equal(mathRequest(input), null);
  for (const input of ['Solve my relationship problem', 'Calculate the price of my house', 'Evaluate import("evil")', 'Calculate round(2,1000000000)', 'Solve x^1000=1']) assert.equal(solveMath(mathRequest(input)), null);
});
