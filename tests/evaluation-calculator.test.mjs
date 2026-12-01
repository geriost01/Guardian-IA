import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answerWithCalculator, completionAccumulator, executeCalculation } from '../scripts/evaluation-calculator.mjs';

const call = expression => ({ id: 'calc-1', type: 'function', function: { name: 'calculate', arguments: JSON.stringify({ expression }) } });
test('experimental calculator evaluates generated arithmetic and rejects executable or malformed input', () => {
  assert.match(executeCalculation(call('8 + 12 + 9')).result, /= 29$/);
  for (const expression of ['import("x")', 'x=2', '2^10000', 'process.exit()', 'random()']) assert.ok(executeCalculation(call(expression)).error);
  assert.ok(executeCalculation({ ...call('1+1'), function: { name: 'calculate', arguments: '{' } }).error);
  assert.ok(executeCalculation({ ...call('1+1'), function: { name: 'writeFile', arguments: '{}' } }).error);
});

test('tool evaluation keeps original authors and returns computed evidence to the model', async () => {
  const messages = [{ role: 'system', content: 'Asistente' }, { role: 'user', content: 'Total de 8, 12 y 9?' }];
  const before = structuredClone(messages);
  let requests = 0;
  const result = await answerWithCalculator(messages, async options => {
    if (++requests === 1) return { choices: [{ message: { role: 'assistant', content: null, tool_calls: [call('8+12+9')] }, finish_reason: 'tool_calls' }] };
    assert.equal(options.messages.at(-1).role, 'tool');
    assert.equal(options.messages.at(-1).tool_call_id, 'calc-1');
    assert.match(JSON.parse(options.messages.at(-1).content).result, /= 29$/);
    return { choices: [{ message: { role: 'assistant', content: '29 en total.' }, finish_reason: 'stop' }] };
  });
  assert.deepEqual(messages, before);
  assert.equal(result.response.choices[0].message.content, '29 en total.');
  assert.equal(result.trace.length, 2);
});

test('tool evaluation bounds repeated requests and rejects incomplete calls', async () => {
  const messages = [{ role: 'system', content: 'Asistente' }, { role: 'user', content: 'Calcula.' }];
  let count = 0;
  await assert.rejects(answerWithCalculator(messages, async () => {
    count++;
    return { choices: [{ message: { role: 'assistant', tool_calls: [call('1+1')] }, finish_reason: 'tool_calls' }] };
  }), /excessive/);
  assert.equal(count, 4);
  await assert.rejects(answerWithCalculator(messages, async () => ({ choices: [{ message: { role: 'assistant', tool_calls: [call('1+1')] }, finish_reason: 'length' }] })), /Incomplete/);
});

test('streamed calculator arguments survive fragmented JSON without mixing calls', () => {
  const collector = completionAccumulator();
  collector.accept({ choices: [{ delta: { tool_calls: [{ index: 0, id: 'one', function: { name: 'calculate', arguments: '{"expression":' } }] } }] });
  collector.accept({ choices: [{ delta: { tool_calls: [{ index: 1, id: 'two', function: { name: 'calculate', arguments: '{"expression":"3+4"}' } }, { index: 0, function: { arguments: '"1+2"}' } }] }, finish_reason: 'tool_calls' }] });
  const result = collector.result();
  assert.equal(result.choices[0].finish_reason, 'tool_calls');
  assert.deepEqual(result.choices[0].message.tool_calls.map(x => executeCalculation(x).result), ['1 + 2 = 3', '3 + 4 = 7']);
  assert.throws(() => collector.accept({ choices: [{ delta: { tool_calls: [{ index: 4 }] } }] }), /Invalid/);
});
