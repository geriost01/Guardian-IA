import assert from 'node:assert/strict';

export function restoreEvaluation(previous, expected, scenarios) {
  for (const key of ['config', 'thinking', 'maxTokens', 'sourceHash', 'knowledgeSha256', 'harnessSha256', 'retrievalSha256', 'method']) {
    assert.deepEqual(previous[key], expected[key], `Evaluation changed: ${key}. Use a separate report.`);
  }
  assert(Array.isArray(previous.results), 'Missing evaluation results');
  assert(previous.results.length <= scenarios.length, 'Unexpected saved scenarios');
  previous.results.forEach((result, i) => {
    const scenario = scenarios[i];
    assert.equal(result.name, scenario.name, 'Scenario order changed');
    assert.equal(result.rubric, scenario.rubric, 'Rubric changed');
    assert(Array.isArray(result.turns) && result.turns.length <= scenario.prompts.length, 'Invalid saved turns');
    result.turns.forEach((turn, j) => {
      assert.equal(turn.prompt, scenario.prompts[j], 'Prompt changed');
      assert.equal(typeof turn.answer, 'string', 'Missing saved answer');
      assert(['stop', 'length'].includes(turn.finishReason), 'Unsupported saved finish reason');
      if (!turn.answer || turn.finishReason === 'length') assert.equal(j, result.turns.length - 1, 'Continued after a failed response');
    });
    if (i < previous.results.length - 1) {
      const last = result.turns.at(-1);
      assert(result.turns.length === scenario.prompts.length || last?.finishReason === 'length' || last?.answer === '', 'Skipped an unfinished scenario');
    }
  });
  return { ...expected, results: structuredClone(previous.results), errors: [...(previous.errors || [])] };
}

export function savedHistory(turns) {
  return turns.flatMap(turn => [
    { role: 'user', content: turn.prompt },
    { role: 'assistant', content: turn.answer },
  ]);
}
