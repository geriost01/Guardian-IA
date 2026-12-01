# Pinned Qwen3 model layout

These headers describe five valid GGUF shards of the existing Qwen3-4B
Instruct-2507 Q4_K_M download. They contain metadata, not replacement weights.
`src/model-shards.js` combines them with slices of the verified local model.
The original download remains unchanged and does not need to be downloaded again.

Source SHA-256:
`2fde00ce69dd4899c70d020845e2638353015bba0fdf161b3eb965f2bca4464e`

Generation uses the official llama.cpp `llama-gguf-split` executable (b10809):

```powershell
.local/llama-b10809/llama-gguf-split.exe --split-max-size 512M .local/qwen3-4b-q4.gguf .local/qwen3-split/guardian
python scripts/prepare-model-layout.py
```

The generator requires the official `gguf` Python package. It verifies the source
hash, every tensor's identity, shape and type, and the byte-for-byte SHA-256 of
each reconstructed shard against the official split output. All 398 tensors
are retained. Regenerate this layout when changing model or quantization.

Both the shard layout and the unsigned wasm32 pointer correction in
`scripts/wllama-compat-patch.mjs` are necessary. Splitting alone still stalls
when a destination pointer crosses 2 GiB. The patch is applied at build time,
fails on unexpected upstream changes, and never edits node_modules.

Full-model regression check: run the local runtime-comparison server with
`CLIENT_ENTRY=scripts/activation-probe-client.js`, `PORT=4224`, and
`PATCH_POINTERS=1`, then `node scripts/check-compat-activation.mjs`.
This checks WebKit desktop, not a physical iPhone.
