import type { PatchFormat } from '../../types/portal';
import { applyBpsPatch, type PatchResult } from './bps';
import { applyIpsPatch } from './ips';
import { applyUpsPatch } from './ups';
import { applyXdeltaPatch } from './xdelta';

export type { PatchResult };

export function detectPatchFormat(
  patchBytes: Uint8Array,
  fileName = '',
): PatchFormat {
  if (patchBytes.length >= 4) {
    const sig4 = String.fromCharCode(
      patchBytes[0],
      patchBytes[1],
      patchBytes[2],
      patchBytes[3],
    );
    if (sig4 === 'BPS1') return 'bps';
    if (sig4 === 'UPS1') return 'ups';
    if (
      patchBytes[0] === 0xd6 &&
      patchBytes[1] === 0xc3 &&
      patchBytes[2] === 0xc4
    ) {
      return 'xdelta';
    }
  }

  if (patchBytes.length >= 5) {
    const sig5 = String.fromCharCode(
      patchBytes[0],
      patchBytes[1],
      patchBytes[2],
      patchBytes[3],
      patchBytes[4],
    );
    if (sig5 === 'PATCH') return 'ips';
  }

  const lower = fileName.toLowerCase();
  if (lower.endsWith('.bps')) return 'bps';
  if (lower.endsWith('.ips')) return 'ips';
  if (lower.endsWith('.ups')) return 'ups';
  if (
    lower.endsWith('.xdelta') ||
    lower.endsWith('.xdelta3') ||
    lower.endsWith('.vcdiff')
  ) {
    return 'xdelta';
  }

  throw new Error(
    'Formato de patch não reconhecido. Formatos aceitos: .bps, .xdelta, .xdelta3, .vcdiff, .ips e .ups.',
  );
}

export async function applyPatchToRom(params: {
  patchBytes: Uint8Array;
  patchFileName: string;
  romBytes: Uint8Array;
  autoStripSnesHeader?: boolean;
}): Promise<PatchResult & { format: PatchFormat }> {
  const { patchBytes, patchFileName, romBytes, autoStripSnesHeader = true } = params;
  const format = detectPatchFormat(patchBytes, patchFileName);

  if (format === 'bps') {
    return {
      ...applyBpsPatch(patchBytes, romBytes, autoStripSnesHeader),
      format,
    };
  }
  if (format === 'ips') {
    return {
      ...applyIpsPatch(patchBytes, romBytes, autoStripSnesHeader),
      format,
    };
  }
  if (format === 'ups') {
    return {
      ...applyUpsPatch(patchBytes, romBytes, autoStripSnesHeader),
      format,
    };
  }

  const xdeltaRes = await applyXdeltaPatch(
    patchBytes,
    romBytes,
    autoStripSnesHeader,
  );
  return { ...xdeltaRes, format };
}

function splitFileName(name: string): { base: string; ext: string } {
  const trimmed = name.trim();
  const dotIdx = trimmed.lastIndexOf('.');
  if (dotIdx <= 0) {
    return { base: trimmed, ext: '' };
  }
  return {
    base: trimmed.slice(0, dotIdx),
    ext: trimmed.slice(dotIdx),
  };
}

/**
 * Gera o nome final do arquivo traduzido garantindo extensão correta
 * (convertendo .smc -> .sfc se o cabeçalho de 512 bytes tiver sido removido).
 */
export function buildPatchedFileName(params: {
  romFileName: string;
  customOutputName?: string;
  suggestedAppHeaderName?: string;
  strippedSnesHeader?: boolean;
}): string {
  const {
    romFileName,
    customOutputName,
    suggestedAppHeaderName,
    strippedSnesHeader,
  } = params;

  const romParts = splitFileName(romFileName || 'jogo.bin');
  const effectiveExt =
    strippedSnesHeader && romParts.ext.toLowerCase() === '.smc'
      ? '.sfc'
      : romParts.ext;

  const cleanCustom = customOutputName?.trim();
  if (cleanCustom) {
    const customParts = splitFileName(cleanCustom);
    if (customParts.ext) {
      return cleanCustom;
    }
    return `${cleanCustom}${effectiveExt}`;
  }

  const cleanSuggested = suggestedAppHeaderName?.trim();
  if (cleanSuggested) {
    return cleanSuggested;
  }

  return `${romParts.base} [PT-BR]${effectiveExt}`;
}
