import { crc32, hasSnesCopierHeader, hex8 } from './crc32';
import type { PatchResult } from './bps';

/**
 * Aplica patches no formato UPS1 (Universal Patching System) com validação CRC32.
 */
export function applyUpsPatch(
  patch: Uint8Array,
  originalRom: Uint8Array,
  autoStripSnesHeader = true,
): PatchResult {
  if (patch.length < 18) {
    throw new Error('Arquivo de patch UPS inválido.');
  }

  const magic = String.fromCharCode(patch[0], patch[1], patch[2], patch[3]);
  if (magic !== 'UPS1') {
    throw new Error('O arquivo selecionado não possui assinatura UPS1 válida.');
  }

  const dv = new DataView(patch.buffer, patch.byteOffset + patch.length - 12, 12);
  const expectedSourceCrc = dv.getUint32(0, true);
  const expectedTargetCrc = dv.getUint32(4, true);
  const expectedPatchCrc = dv.getUint32(8, true);

  const actualPatchCrc = crc32(patch.subarray(0, patch.length - 4));
  if (actualPatchCrc !== expectedPatchCrc) {
    throw new Error('O arquivo de patch UPS está corrompido (CRC32 inválido).');
  }

  let pos = 4;
  const readVarint = (): number => {
    let result = 0;
    let shift = 1;
    for (;;) {
      if (pos >= patch.length - 12) {
        throw new Error('Patch UPS truncado.');
      }
      const x = patch[pos++];
      result += (x & 0x7f) * shift;
      if (x & 0x80) break;
      shift *= 128;
      result += shift;
    }
    return result;
  };

  const sourceSize = readVarint();
  const targetSize = readVarint();

  let source = originalRom;
  let strippedHeader = false;
  if (
    autoStripSnesHeader &&
    source.length !== sourceSize &&
    hasSnesCopierHeader(source) &&
    source.length - 512 === sourceSize
  ) {
    source = source.subarray(512);
    strippedHeader = true;
  }

  if (source.length !== sourceSize) {
    throw new Error(
      `Tamanho da ROM incompatível: o arquivo tem ${source.length.toLocaleString('pt-BR')} bytes, mas o patch espera ${sourceSize.toLocaleString('pt-BR')} bytes.`,
    );
  }

  const actualSourceCrc = crc32(source);
  if (actualSourceCrc !== expectedSourceCrc) {
    throw new Error(
      `ROM original incompatível: CRC32 ${hex8(actualSourceCrc)}, esperado ${hex8(expectedSourceCrc)}.`,
    );
  }

  const output = new Uint8Array(targetSize);
  output.set(source.subarray(0, Math.min(source.length, targetSize)));

  const end = patch.length - 12;
  let outOffset = 0;

  while (pos < end) {
    const skip = readVarint();
    outOffset += skip;
    while (pos < end) {
      const xorByte = patch[pos++];
      if (xorByte === 0) {
        outOffset++;
        break;
      }
      if (outOffset < output.length) {
        output[outOffset] ^= xorByte;
      }
      outOffset++;
    }
  }

  const actualTargetCrc = crc32(output);
  if (actualTargetCrc !== expectedTargetCrc) {
    throw new Error(
      `Falha na verificação final UPS (CRC32 ${hex8(actualTargetCrc)}, esperado ${hex8(expectedTargetCrc)}).`,
    );
  }

  return {
    output,
    strippedHeader,
    sourceCrc: hex8(actualSourceCrc),
    targetCrc: hex8(actualTargetCrc),
  };
}
