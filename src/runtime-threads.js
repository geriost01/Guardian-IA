export function runtimeThreads(isolated, hardwareConcurrency) {
  if (!isolated) return 1;
  const available = Number.isFinite(hardwareConcurrency) && hardwareConcurrency >= 1
    ? Math.floor(hardwareConcurrency) : 2;
  // Six workers improved measured CPU throughput on a 6-core/12-thread host.
  // Keep the existing mobile limit; do not equate logical CPUs with fast cores.
  return Math.min(available, available >= 12 ? 6 : 4);
}
