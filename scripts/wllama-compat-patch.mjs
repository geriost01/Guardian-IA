import { readFile } from 'node:fs/promises';

export function patchWllama(source, kind = 'esm') {
  const replacements = [
    // wasm32 pointers arrive as signed i32 values above the 2 GiB boundary.
    ['getHeapU8().set(bytes, out_ptr);', 'getHeapU8().set(bytes, isCompat ? out_ptr >>> 0 : out_ptr);'],
    [kind === 'runtime' ? 'const loadedCtxInfo:' : 'const loadedCtxInfo =',
      'if (!loadResult.success) throw new Error("El motor no pudo cargar el modelo. La descarga se conserva.");\n      ' + (kind === 'runtime' ? 'const loadedCtxInfo:' : 'const loadedCtxInfo =')],
  ];
  for (const [before, after] of kind === 'worker' ? replacements.slice(0, 1) : kind === 'runtime' ? replacements.slice(1) : replacements) {
    if (source.split(before).length !== 2) throw Error('Wllama patch no longer matches the pinned runtime; review before building.');
    source = source.replace(before, after);
  }
  // The same signed wasm32 ABI applies to request/response pointers, not only
  // model reads. Long dialogues can move these allocations above 2 GiB.
  if (kind !== 'runtime') {
    for (const [pointer, count] of [['inputPtr', 2], ['outputPtr', 1]]) {
      const before = `Number(${pointer})`;
      if (source.split(before).length !== count + 1) throw Error('Wllama action pointer patch no longer matches the pinned runtime.');
      source = source.replaceAll(before, `(isCompat ? Number(${pointer}) >>> 0 : Number(${pointer}))`);
    }
  }
  return source;
}

export const wllamaCompatPatch = {
  name: 'guardian-wllama-compat',
  setup(build) {
    const applied = new Set();
    build.onLoad({ filter: /[\\/]wllama[\\/](esm[\\/]index\.js|src[\\/]wllama\.ts|src[\\/]workers-code[\\/]generated\.ts)$/ }, async ({ path }) => {
      const kind = path.endsWith('generated.ts') ? 'worker' : path.endsWith('wllama.ts') ? 'runtime' : 'esm';
      applied.add(kind);
      return { contents: patchWllama(await readFile(path, 'utf8'), kind), loader: path.endsWith('.ts') ? 'ts' : 'js' };
    });
    build.onEnd(() => {
      if (!applied.has('esm') && !(applied.has('worker') && applied.has('runtime'))) {
        return { errors: [{ text: 'Both Guardian Wllama corrections must be present in the final bundle.' }] };
      }
    });
  },
};
