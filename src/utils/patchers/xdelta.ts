import wasmUrl from 'xdelta3-wasm/dist/df58e7ef369c5c18.wasm?url';
import { crc32, hasSnesCopierHeader, hex8 } from './crc32';
import type { PatchResult } from './bps';

interface XdeltaWasmExports {
  malloc: (size: number) => number;
  free: (ptr: number) => void;
  xd3_decode_memory: (
    inputPtr: number,
    inputSize: number,
    sourcePtr: number,
    sourceSize: number,
    outputPtr: number,
    outputSizePtr: number,
    outputSizeMax: number,
    flags: number,
  ) => number;
  xd3_strerror: (code: number) => number;
  memory: WebAssembly.Memory;
}

export interface VcdiffMetadata {
  hasSecondaryCompressor: boolean;
  secondaryCompressorId: number | null;
  appHeaderText: string;
  suggestedFilename?: string;
  estimatedTargetSize: number;
}

const WASI_ERRNO_MAP: Record<number, string> = {
  0: 'SUCCESS',
  48: 'ENOMEM',
  51: 'ENOSPC',
};

let cachedExportsPromise: Promise<XdeltaWasmExports> | null = null;

async function getXdeltaExports(): Promise<XdeltaWasmExports> {
  if (!cachedExportsPromise) {
    cachedExportsPromise = (async () => {
      const response = await fetch(wasmUrl);
      if (!response.ok) {
        throw new Error('Não foi possível carregar o módulo WebAssembly xdelta3.');
      }

      let instance: WebAssembly.Instance;
      if (typeof WebAssembly.instantiateStreaming === 'function') {
        try {
          const result = await WebAssembly.instantiateStreaming(response.clone(), {});
          instance = result.instance;
        } catch {
          const bytes = await response.arrayBuffer();
          const result = await WebAssembly.instantiate(bytes, {});
          instance = result.instance;
        }
      } else {
        const bytes = await response.arrayBuffer();
        const result = await WebAssembly.instantiate(bytes, {});
        instance = result.instance;
      }

      return instance.exports as unknown as XdeltaWasmExports;
    })();
  }
  return cachedExportsPromise;
}

function readVcdiffVarint(
  data: Uint8Array,
  posRef: { pos: number },
): number | null {
  let value = 0;
  for (let i = 0; i < 9; i++) {
    if (posRef.pos >= data.length) return null;
    const byte = data[posRef.pos++];
    value = value * 128 + (byte & 0x7f);
    if ((byte & 0x80) === 0) {
      return value;
    }
  }
  return null;
}

/**
 * Lê cabeçalho e janelas RFC 3284 (VCDIFF / xdelta3) para estimar o tamanho total
 * do arquivo traduzido e extrair possível nome sugerido do VCD_APPHEADER.
 */
export function inspectVcdiffHeader(patch: Uint8Array): VcdiffMetadata {
  if (
    patch.length < 5 ||
    patch[0] !== 0xd6 ||
    patch[1] !== 0xc3 ||
    patch[2] !== 0xc4
  ) {
    throw new Error('O arquivo selecionado não possui assinatura VCDIFF/xdelta3 válida.');
  }

  const hdrIndicator = patch[4];
  const posRef = { pos: 5 };

  let hasSecondaryCompressor = false;
  let secondaryCompressorId: number | null = null;
  if ((hdrIndicator & 0x01) !== 0) {
    hasSecondaryCompressor = true;
    secondaryCompressorId = patch[posRef.pos++] ?? null;
  }

  if ((hdrIndicator & 0x02) !== 0) {
    const codeTableLen = readVcdiffVarint(patch, posRef);
    if (codeTableLen !== null) {
      posRef.pos += codeTableLen;
    }
  }

  let appHeaderText = '';
  let suggestedFilename: string | undefined;
  if ((hdrIndicator & 0x04) !== 0) {
    const appLen = readVcdiffVarint(patch, posRef);
    if (appLen !== null && posRef.pos + appLen <= patch.length) {
      appHeaderText = new TextDecoder('utf-8', { fatal: false }).decode(
        patch.subarray(posRef.pos, posRef.pos + appLen),
      );
      posRef.pos += appLen;

      // xdelta3 costuma gravar "<nome_alvo>//<nome_origem>/" no appheader
      const primaryPart = appHeaderText.split('//')[0]?.trim() ?? '';
      const basePart = primaryPart.split(/[/\\]/).pop()?.trim() ?? '';
      if (basePart && /\.[a-z0-9]{1,8}$/i.test(basePart)) {
        suggestedFilename = basePart;
      }
    }
  }

  // Varre todas as janelas VCDIFF para somar o tamanho exato da saída
  let estimatedTargetSize = 0;
  let windowsParsed = 0;
  while (posRef.pos < patch.length) {
    const winIndicator = patch[posRef.pos++];
    if (winIndicator === undefined) break;

    // Bit 0 = VCD_SOURCE, Bit 1 = VCD_TARGET
    if ((winIndicator & 0x03) !== 0) {
      const segLen = readVcdiffVarint(patch, posRef);
      const segPos = readVcdiffVarint(patch, posRef);
      if (segLen === null || segPos === null) break;
    }

    const deltaEncodingLen = readVcdiffVarint(patch, posRef);
    if (deltaEncodingLen === null) break;
    const windowEnd = posRef.pos + deltaEncodingLen;
    if (windowEnd > patch.length) break;

    const targetWinLen = readVcdiffVarint(patch, posRef);
    if (targetWinLen === null) break;
    estimatedTargetSize += targetWinLen;
    windowsParsed++;

    posRef.pos = windowEnd;
  }

  return {
    hasSecondaryCompressor,
    secondaryCompressorId,
    appHeaderText,
    suggestedFilename,
    estimatedTargetSize: windowsParsed > 0 ? estimatedTargetSize : 0,
  };
}

function readCString(memory: WebAssembly.Memory, ptr: number): string {
  const bytes = new Uint8Array(memory.buffer);
  let end = ptr;
  while (end < bytes.length && bytes[end] !== 0) {
    end++;
  }
  return new TextDecoder().decode(bytes.subarray(ptr, end));
}

/**
 * Aplica patches .xdelta / .xdelta3 / .vcdiff usando xdelta3 compilado em WebAssembly.
 */
export async function applyXdeltaPatch(
  patch: Uint8Array,
  originalRom: Uint8Array,
  autoStripSnesHeader = true,
): Promise<PatchResult> {
  const meta = inspectVcdiffHeader(patch);
  const exports = await getXdeltaExports();

  const tryDecode = (source: Uint8Array): Uint8Array => {
    const baseOutputEstimate =
      meta.estimatedTargetSize > 0
        ? meta.estimatedTargetSize + 1024
        : Math.max(source.length + patch.length * 4, source.length * 2 + 1024 * 1024);

    let maxOutputSize = baseOutputEstimate;

    for (let attempt = 0; attempt < 3; attempt++) {
      const totalNeeded =
        patch.byteLength + source.byteLength + maxOutputSize + 1024 * 1024;
      if (totalNeeded > 1_500_000_000) {
        throw new Error(
          'Este arquivo é grande demais para o limite de memória do navegador (~1.5 GB). Baixe o patch e aplique no PC com o xdelta3/DeltaPatcher.',
        );
      }

      const inputPtr = exports.malloc(patch.byteLength);
      const sourcePtr = exports.malloc(source.byteLength);
      const outputPtr = exports.malloc(maxOutputSize);
      const outputSizePtr = exports.malloc(4);

      if (!inputPtr || !sourcePtr || !outputPtr || !outputSizePtr) {
        if (inputPtr) exports.free(inputPtr);
        if (sourcePtr) exports.free(sourcePtr);
        if (outputPtr) exports.free(outputPtr);
        if (outputSizePtr) exports.free(outputSizePtr);
        throw new Error(
          'Memória WebAssembly insuficiente para processar esta ROM/ISO no navegador.',
        );
      }

      try {
        // Sempre cria views novas após malloc, pois memory.grow() invalida buffers antigos
        new Uint8Array(exports.memory.buffer, inputPtr, patch.byteLength).set(patch);
        new Uint8Array(exports.memory.buffer, sourcePtr, source.byteLength).set(source);

        const ret = exports.xd3_decode_memory(
          inputPtr,
          patch.byteLength,
          sourcePtr,
          source.byteLength,
          outputPtr,
          outputSizePtr,
          maxOutputSize,
          0,
        );

        if (ret === 51 /* ENOSPC */) {
          maxOutputSize *= 2;
          continue;
        }

        if (ret !== 0) {
          const codeLabel =
            WASI_ERRNO_MAP[ret] || readCString(exports.memory, exports.xd3_strerror(ret));
          throw new Error(
            `Não foi possível aplicar o patch xdelta (${codeLabel}). Verifique se a ROM/ISO original corresponde à versão esperada.`,
          );
        }

        const view = new DataView(exports.memory.buffer);
        const finalSize = view.getUint32(outputSizePtr, true);
        const result = new Uint8Array(finalSize);
        result.set(new Uint8Array(exports.memory.buffer, outputPtr, finalSize));
        return result;
      } finally {
        exports.free(inputPtr);
        exports.free(sourcePtr);
        exports.free(outputPtr);
        exports.free(outputSizePtr);
      }
    }

    throw new Error('O buffer de saída excedeu o tamanho máximo suportado.');
  };

  let source = originalRom;
  let strippedHeader = false;

  try {
    const output = tryDecode(source);
    return {
      output,
      strippedHeader,
      sourceCrc: hex8(crc32(source)),
      targetCrc: hex8(crc32(output)),
      suggestedFilename: meta.suggestedFilename,
    };
  } catch (firstErr) {
    if (autoStripSnesHeader && hasSnesCopierHeader(originalRom)) {
      source = originalRom.subarray(512);
      strippedHeader = true;
      const output = tryDecode(source);
      return {
        output,
        strippedHeader,
        sourceCrc: hex8(crc32(source)),
        targetCrc: hex8(crc32(output)),
        suggestedFilename: meta.suggestedFilename,
      };
    }
    throw firstErr;
  }
}
