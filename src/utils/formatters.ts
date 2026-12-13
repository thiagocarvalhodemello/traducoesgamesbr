import type { AdminTranslationRequest } from '../types/requests';

/**
 * Formata telefone brasileiro com máscara (00) 00000-0000 ou (00) 0000-0000.
 */
export function formatWhatsAppMask(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 11);
  if (digits.length === 0) return '';
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

export function extractFirstName(fullName: string): string {
  const first = fullName.trim().split(/\s+/)[0] ?? '';
  return first || 'Anônimo';
}

export function normalizeGameTitle(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function formatDateTimePtBr(iso: string): string {
  try {
    return new Date(iso).toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function formatCurrencyBrl(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

function escapeCsvCell(raw: string): string {
  const safe = raw.replace(/"/g, '""');
  return `"${safe}"`;
}

export function exportRequestsToCsv(requests: AdminTranslationRequest[]): void {
  const headers = [
    'Codigo',
    'DataPedido',
    'Jogo',
    'Plataforma',
    'Solicitante',
    'NomePublico',
    'WhatsApp',
    'Email',
    'Tipo',
    'StatusDoacao',
    'ValorDoacao',
    'Status',
    'Progresso%',
    'MotivoRecusa',
    'Apoios',
    'ObservacoesUsuario',
    'ObservacoesADM',
  ];

  const rows = requests.map((r) => [
    r.trackingCode,
    formatDateTimePtBr(r.createdAt),
    r.gameName,
    r.platform,
    r.requesterFullName,
    r.requesterDisplayName,
    r.whatsapp,
    r.email,
    r.requestType === 'priority_donation' ? 'Prioritario (Doacao)' : 'Gratuito',
    r.donationStatus,
    r.donationAmount !== null ? r.donationAmount.toFixed(2) : '',
    r.status,
    String(r.progress),
    r.rejectionReason,
    String(r.supportersCount),
    r.notes,
    r.adminNotes,
  ]);

  const csvContent =
    '\uFEFF' +
    [headers, ...rows]
      .map((row) => row.map((cell) => escapeCsvCell(String(cell ?? ''))).join(';'))
      .join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `pedidos-traducoes-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
