export function loadDialogueCases(text) {
  const cases = JSON.parse(text);
  if (!Array.isArray(cases) || !cases.length) throw Error('Expected a nonempty scenario array');
  const ids = new Set(), prompts = new Set();
  for (const scenario of cases) {
    if (!scenario || typeof scenario.id !== 'string' || !scenario.id.trim() || ids.has(scenario.id)) throw Error('Invalid or duplicate scenario id');
    ids.add(scenario.id);
    if (!Array.isArray(scenario.turns) || !scenario.turns.length) throw Error('Expected nonempty turns');
    for (const turn of scenario.turns) {
      if (!turn || typeof turn.prompt !== 'string' || !turn.prompt.trim() || typeof turn.criterion !== 'string' || !turn.criterion.trim() || prompts.has(turn.prompt)) throw Error('Invalid or duplicate turn');
      prompts.add(turn.prompt);
    }
  }
  return cases;
}
