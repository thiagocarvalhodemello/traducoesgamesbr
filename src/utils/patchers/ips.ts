import { crc32, hasSnesCopierHeader, hex8 } from './crc32';
import type { PatchResult } from './bps';

/**
 * Aplica patches no formato IPS (International Patching System) com suporte a hunks RLE
 * e truncamento opcional após o marcador EOF.
 */
export function applyIpsPatch(
  patch: Uint8Array,
  originalRom: Uint8Array,
  autoStripSnesHeader = true,
): PatchResult {
  if (patch.length < 8) {
    throw new Error('Arquivo de patch IPS inválido.');
  }

  const header = String.fromCharCode(
    patch[0],
    patch[1],
    patch[2],
    patch[3],
    patch[4],
  );
  if (header !== 'PATCH') {
    throw new Error('O arquivo selecionado não possui assinatura IPS ("PATCH") válida.');
  }

  let source = originalRom;
  let strippedHeader = false;
  if (autoStripSnesHeader && hasSnesCopierHeader(source)) {
    source = source.subarray(512);
    strippedHeader = true;
  }

  interface Hunk {
    offset: number;
    rle: boolean;
    length: number;
    data: Uint8Array;
    rleByte: number;
  }

  const hunks: Hunk[] = [];
  let maxLength = source.length;
  let pos = 5;
  let truncateTo: number | null = null;

  while (pos + 3 <= patch.length) {
    if (
      patch[pos] === 0x45 &&
      patch[pos + 1] === 0x4f &&
      patch[pos + 2] === 0x46
    ) {
      pos += 3;
      if (pos + 3 <= patch.length) {
        truncateTo =
          (patch[pos] << 16) | (patch[pos + 1] << 8) | patch[pos + 2];
      }
      break;
    }

    const offset =
      (patch[pos] << 16) | (patch[pos + 1] << 8) | patch[pos + 2];
    pos += 3;
    if (pos + 2 > patch.length) {
      throw new Error('Patch IPS truncado ao ler tamanho do bloco.');
    }
    const size = (patch[pos] << 8) | patch[pos + 1];
    pos += 2;

    if (size === 0) {
      if (pos + 3 > patch.length) {
        throw new Error('Patch IPS truncado em bloco RLE.');
      }
      const rleLen = (patch[pos] << 8) | patch[pos + 1];
      const rleByte = patch[pos + 2];
      pos += 3;
      hunks.push({
        offset,
        rle: true,
        length: rleLen,
        data: new Uint8Array(0),
        rleByte,
      });
      maxLength = Math.max(maxLength, offset + rleLen);
    } else {
      if (pos + size > patch.length) {
        throw new Error('Patch IPS truncado nos dados do bloco.');
      }
      const data = patch.subarray(pos, pos + size);
      pos += size;
      hunks.push({
        offset,
        rle: false,
        length: size,
        data,
        rleByte: 0,
      });
      maxLength = Math.max(maxLength, offset + size);
    }
  }

  const targetLength = truncateTo !== null ? truncateTo : maxLength;
  const output = new Uint8Array(Math.max(targetLength, maxLength));
  output.set(source.subarray(0, Math.min(source.length, output.length)));

  for (const hunk of hunks) {
    if (hunk.rle) {
      output.fill(hunk.rleByte, hunk.offset, hunk.offset + hunk.length);
    } else {
      output.set(hunk.data, hunk.offset);
    }
  }

  const finalBytes =
    truncateTo !== null ? output.subarray(0, truncateTo) : output;

  return {
    output: finalBytes,
    strippedHeader,
    sourceCrc: hex8(crc32(source)),
    targetCrc: hex8(crc32(finalBytes)),
  };
}
