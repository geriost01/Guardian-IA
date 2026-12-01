export function recoverInterruptedActivation(diagnostic, failure, modelId, now = Date.now()) {
  if (failure?.modelId === modelId) return { diagnostic, failure, interrupted: false };
  if (diagnostic?.outcome !== 'running') return { diagnostic, failure, interrupted: false };

  const recoveredDiagnostic = {
    ...diagnostic,
    outcome: 'interrupted',
    errorName: 'Interrupted',
    updatedAt: new Date(now).toISOString(),
  };
  return {
    diagnostic: recoveredDiagnostic,
    failure: { modelId, at: now, reason: 'interrupted' },
    interrupted: true,
  };
}
