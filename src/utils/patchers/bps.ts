import { crc32, hasSnesCopierHeader, hex8 } from './crc32';

export interface PatchResult {
  output: Uint8Array;
  strippedHeader: boolean;
  sourceCrc: string;
  targetCrc: string;
  suggestedFilename?: string;
}

/**
 * Aplica patches no formato BPS1 (Beat Patching System) com validação completa de CRC32
 * e remoção automática de cabeçalho de copiadora de 512 bytes (SNES .smc).
 */
export function applyBpsPatch(
  patch: Uint8Array,
  originalRom: Uint8Array,
  autoStripSnesHeader = true,
): PatchResult {
  if (patch.length < 16) {
    throw new Error('Arquivo de patch BPS inválido ou truncado.');
  }

  const magic = String.fromCharCode(patch[0], patch[1], patch[2], patch[3]);
  if (magic !== 'BPS1') {
    throw new Error('O arquivo selecionado não possui assinatura BPS1 válida.');
  }

  const dv = new DataView(patch.buffer, patch.byteOffset + patch.length - 12, 12);
  const expectedSourceCrc = dv.getUint32(0, true);
  const expectedTargetCrc = dv.getUint32(4, true);
  const expectedPatchCrc = dv.getUint32(8, true);

  const actualPatchCrc = crc32(patch.subarray(0, patch.length - 4));
  if (actualPatchCrc !== expectedPatchCrc) {
    throw new Error(
      `O arquivo de patch BPS está corrompido (CRC32 ${hex8(actualPatchCrc)}, esperado ${hex8(expectedPatchCrc)}).`,
    );
  }

  let pos = 4;
  const readVarint = (): number => {
    let data = 0;
    let shift = 1;
    for (;;) {
      if (pos >= patch.length - 12) {
        throw new Error('Cabeçalho BPS corrompido.');
      }
      const x = patch[pos++];
      data += (x & 0x7f) * shift;
      if (x & 0x80) return data;
      shift *= 128;
      data += shift;
    }
  };

  const readSigned = (): number => {
    const raw = readVarint();
    return raw & 1 ? -Math.floor(raw / 2) : Math.floor(raw / 2);
  };

  const sourceSize = readVarint();
  const targetSize = readVarint();
  const metadataSize = readVarint();
  pos += metadataSize;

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
      `ROM original incompatível: CRC32 ${hex8(actualSourceCrc)}, esperado ${hex8(expectedSourceCrc)}. Verifique se a região/revisão da ROM está correta e sem modificações.`,
    );
  }

  const target = new Uint8Array(targetSize);
  let outputOffset = 0;
  let sourceRelativeOffset = 0;
  let targetRelativeOffset = 0;
  const end = patch.length - 12;

  while (pos < end) {
    const data = readVarint();
    const command = data & 3;
    const length = Math.floor(data / 4) + 1;

    if (command === 0) {
      target.set(source.subarray(outputOffset, outputOffset + length), outputOffset);
      outputOffset += length;
    } else if (command === 1) {
      target.set(patch.subarray(pos, pos + length), outputOffset);
      pos += length;
      outputOffset += length;
    } else if (command === 2) {
      sourceRelativeOffset += readSigned();
      target.set(
        source.subarray(sourceRelativeOffset, sourceRelativeOffset + length),
        outputOffset,
      );
      sourceRelativeOffset += length;
      outputOffset += length;
    } else {
      targetRelativeOffset += readSigned();
      for (let i = 0; i < length; i++) {
        target[outputOffset++] = target[targetRelativeOffset++];
      }
    }
  }

  if (outputOffset !== targetSize) {
    throw new Error('O tamanho final gerado pelo patch BPS não confere com o esperado.');
  }

  const actualTargetCrc = crc32(target);
  if (actualTargetCrc !== expectedTargetCrc) {
    throw new Error(
      `Falha na verificação final do arquivo traduzido (CRC32 ${hex8(actualTargetCrc)}, esperado ${hex8(expectedTargetCrc)}).`,
    );
  }

  return {
    output: target,
    strippedHeader,
    sourceCrc: hex8(actualSourceCrc),
    targetCrc: hex8(actualTargetCrc),
  };
}
