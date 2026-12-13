export type RequestType = 'free' | 'priority_donation';

export type DonationStatus = 'none' | 'awaiting_confirmation' | 'confirmed';

export type RequestStatus =
  | 'Não iniciado'
  | 'Em análise'
  | 'Em andamento'
  | 'Pausado'
  | 'Interrompido'
  | 'Concluído'
  | 'Recusado/Inviável';

export const REQUEST_STATUS_OPTIONS: RequestStatus[] = [
  'Não iniciado',
  'Em análise',
  'Em andamento',
  'Pausado',
  'Interrompido',
  'Concluído',
  'Recusado/Inviável',
];

export const REQUEST_PLATFORM_OPTIONS: string[] = [
  'PS1',
  'PS2',
  'SNES',
  'GBA',
  'PC',
  'Mega Drive',
  'Nintendo 64',
  'NES',
  'PSP',
  'Nintendo DS',
  'GameCube',
  'Dreamcast',
  'Nintendo Switch',
  'Outro',
];

export interface RequestAuditEntry {
  at: string;
  actor: string;
  summary: string;
}

export interface PublicTranslationRequest {
  id: string;
  trackingCode: string;
  requesterDisplayName: string;
  gameName: string;
  platform: string;
  requestType: RequestType;
  donationStatus: DonationStatus;
  isPriority: boolean;
  status: RequestStatus;
  progress: number;
  rejectionReason: string;
  supportersCount: number;
  manualOrder: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminTranslationRequest extends PublicTranslationRequest {
  requesterFullName: string;
  whatsapp: string;
  email: string;
  notes: string;
  donationAmount: number | null;
  pixTxid: string;
  receiptPath: string;
  receiptFileName: string;
  adminNotes: string;
  auditLog: RequestAuditEntry[];
}

export interface CreateRequestInput {
  requesterFullName: string;
  requesterNickname?: string;
  whatsapp?: string;
  email?: string;
  gameName: string;
  platform: string;
  notes?: string;
  requestType: RequestType;
  donationAmount?: number | null;
  pixTxid?: string;
  receiptFile?: File | null;
}
