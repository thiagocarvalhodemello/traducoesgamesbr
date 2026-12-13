import QRCode from 'qrcode';

export interface PixPayloadInput {
  pixKey: string;
  merchantName: string;
  merchantCity: string;
  amount?: number;
  txid?: string;
  description?: string;
}

function normalizeAscii(text: string, maxLen: number, fallback: string): string {
  const cleaned = text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9 .,-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
  const value = cleaned || fallback;
  return value.slice(0, maxLen);
}

function normalizeTxid(txid?: string): string {
  const cleaned = (txid ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 25);
  return cleaned || '***';
}

function tlv(id: string, value: string): string {
  const len = String(value.length).padStart(2, '0');
  return `${id}${len}${value}`;
}

/**
 * Calcula CRC-16/CCITT-FALSE (polinômio 0x1021, inicial 0xFFFF)
 * exigido pelo padrão BR Code / Pix do Banco Central.
 */
function crc16Ccitt(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/**
 * Gera string Pix Copia e Cola no padrão oficial EMVCo / BR Code (estático).
 */
export function generatePixBrCode({
  pixKey,
  merchantName,
  merchantCity,
  amount,
  txid,
  description,
}: PixPayloadInput): string {
  const cleanKey = pixKey.trim();
  if (!cleanKey) {
    throw new Error('Chave Pix não configurada.');
  }

  const gui = tlv('00', 'br.gov.bcb.pix');
  const keyField = tlv('01', cleanKey);
  const descField = description?.trim()
    ? tlv('02', normalizeAscii(description, 40, 'DOACAO'))
    : '';
  const merchantAccountInfo = tlv('26', `${gui}${keyField}${descField}`);

  const formattedAmount =
    typeof amount === 'number' && Number.isFinite(amount) && amount > 0
      ? tlv('54', amount.toFixed(2))
      : '';

  const additionalData = tlv('62', tlv('05', normalizeTxid(txid)));

  const body =
    tlv('00', '01') +
    merchantAccountInfo +
    tlv('52', '0000') +
    tlv('53', '986') +
    formattedAmount +
    tlv('58', 'BR') +
    tlv('59', normalizeAscii(merchantName, 25, 'THIAGO GAMES')) +
    tlv('60', normalizeAscii(merchantCity, 15, 'PORTO ALEGRE')) +
    additionalData +
    '6304';

  return `${body}${crc16Ccitt(body)}`;
}

export async function generatePixQrDataUrl(brCode: string): Promise<string> {
  return QRCode.toDataURL(brCode, {
    width: 280,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#07060f',
      light: '#ffffff',
    },
  });
}
