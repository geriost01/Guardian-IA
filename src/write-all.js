export function writeAll(handle, bytes, offset) {
  let consumed = 0;
  while (consumed < bytes.byteLength) {
    const written = handle.write(bytes.subarray(consumed), { at: offset + consumed });
    if (!Number.isInteger(written) || written <= 0 || written > bytes.byteLength - consumed) {
      throw Error('No se pudo guardar la descarga completa. Comprueba el espacio disponible.');
    }
    consumed += written;
  }
  return offset + consumed;
}
