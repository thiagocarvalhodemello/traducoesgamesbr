import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { SupabaseSettings } from '../types/portal';
import type {
  AdminTranslationRequest,
  CreateRequestInput,
  DonationStatus,
  PublicTranslationRequest,
  RequestAuditEntry,
  RequestStatus,
} from '../types/requests';
import { extractFirstName } from '../utils/formatters';
import { sortRequestsQueue } from '../utils/requestSorting';

const LOCAL_REQUESTS_KEY = 'tgt_requests_local_v1';
const LOCAL_FINGERPRINT_KEY = 'tgt_client_fp_v1';
const LOCAL_RATE_TIMESTAMPS_KEY = 'tgt_rate_limits_v1';
const LOCAL_SUPPORTED_IDS_KEY = 'tgt_supported_request_ids_v1';

const MAX_REQUESTS_PER_HOUR = 5;
const COOLDOWN_MS = 45 * 1000;

let cachedClientKey = '';
let cachedClient: SupabaseClient | null = null;

export function hasSupabaseConfig(settings: SupabaseSettings): boolean {
  return Boolean(settings.url.trim() && settings.anonKey.trim());
}

export function getRequestsBackendMode(
  settings: SupabaseSettings,
): 'supabase' | 'local' {
  return hasSupabaseConfig(settings) ? 'supabase' : 'local';
}

function getSupabaseClient(settings: SupabaseSettings): SupabaseClient {
  const url = settings.url.trim();
  const anonKey = settings.anonKey.trim();
  const key = `${url}::${anonKey}`;
  if (!cachedClient || cachedClientKey !== key) {
    cachedClient = createClient(url, anonKey);
    cachedClientKey = key;
  }
  return cachedClient;
}

export function getClientFingerprint(): string {
  try {
    let existing = localStorage.getItem(LOCAL_FINGERPRINT_KEY);
    if (!existing) {
      existing = `fp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(LOCAL_FINGERPRINT_KEY, existing);
    }
    return existing;
  } catch {
    return 'fp_browser';
  }
}

function enforceLocalRateLimit(): void {
  try {
    const now = Date.now();
    const raw = localStorage.getItem(LOCAL_RATE_TIMESTAMPS_KEY);
    const parsed = raw ? (JSON.parse(raw) as number[]) : [];
    const withinHour = parsed.filter((ts) => now - ts < 60 * 60 * 1000);

    const latest = withinHour[withinHour.length - 1];
    if (latest && now - latest < COOLDOWN_MS) {
      const waitSec = Math.ceil((COOLDOWN_MS - (now - latest)) / 1000);
      throw new Error(
        `Aguarde ${waitSec}s antes de enviar outro pedido (proteção anti-spam).`,
      );
    }

    if (withinHour.length >= MAX_REQUESTS_PER_HOUR) {
      throw new Error(
        'Limite de 5 pedidos por hora atingido neste navegador. Tente novamente mais tarde.',
      );
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('anti-spam')) throw err;
    if (err instanceof Error && err.message.includes('Limite de')) throw err;
  }
}

function recordLocalRateTimestamp(): void {
  try {
    const now = Date.now();
    const raw = localStorage.getItem(LOCAL_RATE_TIMESTAMPS_KEY);
    const parsed = raw ? (JSON.parse(raw) as number[]) : [];
    const withinHour = parsed.filter((ts) => now - ts < 60 * 60 * 1000);
    withinHour.push(now);
    localStorage.setItem(LOCAL_RATE_TIMESTAMPS_KEY, JSON.stringify(withinHour));
  } catch {
    // ignore storage errors
  }
}

function readLocalRequests(): AdminTranslationRequest[] {
  try {
    const raw = localStorage.getItem(LOCAL_REQUESTS_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as AdminTranslationRequest[];
  } catch {
    return [];
  }
}

function writeLocalRequests(items: AdminTranslationRequest[]): void {
  localStorage.setItem(LOCAL_REQUESTS_KEY, JSON.stringify(items));
}

function toPublicRequest(item: AdminTranslationRequest): PublicTranslationRequest {
  return {
    id: item.id,
    trackingCode: item.trackingCode,
    requesterDisplayName: item.requesterDisplayName,
    gameName: item.gameName,
    platform: item.platform,
    requestType: item.requestType,
    donationStatus: item.donationStatus,
    isPriority: item.donationStatus === 'confirmed',
    status: item.status,
    progress: item.progress,
    rejectionReason: item.rejectionReason,
    supportersCount: item.supportersCount,
    manualOrder: item.manualOrder,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}

interface SupabasePublicRow {
  id: string;
  tracking_code: string;
  requester_display_name: string;
  game_name: string;
  platform: string;
  request_type: 'free' | 'priority_donation';
  donation_status: DonationStatus;
  is_priority: boolean;
  status: RequestStatus;
  progress: number;
  rejection_reason: string;
  supporters_count: number;
  manual_order: number | null;
  created_at: string;
  updated_at: string;
}

interface SupabaseAdminRow extends SupabasePublicRow {
  requester_full_name: string;
  whatsapp: string;
  email: string;
  notes: string;
  donation_amount: number | string | null;
  pix_txid: string;
  receipt_path: string;
  receipt_file_name: string;
  admin_notes: string;
  audit_log: RequestAuditEntry[] | null;
}

function mapPublicRow(row: SupabasePublicRow): PublicTranslationRequest {
  return {
    id: row.id,
    trackingCode: row.tracking_code,
    requesterDisplayName: row.requester_display_name,
    gameName: row.game_name,
    platform: row.platform,
    requestType: row.request_type,
    donationStatus: row.donation_status,
    isPriority: Boolean(row.is_priority || row.donation_status === 'confirmed'),
    status: row.status,
    progress: Number(row.progress ?? 0),
    rejectionReason: row.rejection_reason ?? '',
    supportersCount: Number(row.supporters_count ?? 1),
    manualOrder: row.manual_order ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapAdminRow(row: SupabaseAdminRow): AdminTranslationRequest {
  return {
    ...mapPublicRow(row),
    isPriority: row.donation_status === 'confirmed',
    requesterFullName: row.requester_full_name,
    whatsapp: row.whatsapp ?? '',
    email: row.email ?? '',
    notes: row.notes ?? '',
    donationAmount:
      row.donation_amount !== null && row.donation_amount !== undefined
        ? Number(row.donation_amount)
        : null,
    pixTxid: row.pix_txid ?? '',
    receiptPath: row.receipt_path ?? '',
    receiptFileName: row.receipt_file_name ?? '',
    adminNotes: row.admin_notes ?? '',
    auditLog: Array.isArray(row.audit_log) ? row.audit_log : [],
  };
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Falha ao ler arquivo de comprovante.'));
    reader.readAsDataURL(file);
  });
}

export function getSupportedRequestIds(): string[] {
  try {
    const raw = localStorage.getItem(LOCAL_SUPPORTED_IDS_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export async function listPublicRequests(
  settings: SupabaseSettings,
): Promise<PublicTranslationRequest[]> {
  if (!hasSupabaseConfig(settings)) {
    return sortRequestsQueue(readLocalRequests().map(toPublicRequest));
  }

  const supabase = getSupabaseClient(settings);
  const { data, error } = await supabase
    .from('public_requests_queue')
    .select('*')
    .order('created_at', { ascending: true });

  if (error) {
    throw new Error(`Erro ao carregar fila de pedidos: ${error.message}`);
  }

  const mapped = ((data ?? []) as SupabasePublicRow[]).map(mapPublicRow);
  return sortRequestsQueue(mapped);
}

export async function createTranslationRequest(
  settings: SupabaseSettings,
  input: CreateRequestInput,
): Promise<PublicTranslationRequest> {
  enforceLocalRateLimit();

  const fullName = input.requesterFullName.trim();
  const displayName =
    input.requesterNickname?.trim() || extractFirstName(fullName);
  const fingerprint = getClientFingerprint();

  if (!hasSupabaseConfig(settings)) {
    const existing = readLocalRequests();
    const nextNumber = existing.length + 1;
    const trackingCode = `#${String(nextNumber).padStart(4, '0')}`;
    const now = new Date().toISOString();

    let receiptDataUrl = '';
    let receiptFileName = '';
    if (input.receiptFile) {
      receiptFileName = input.receiptFile.name;
      if (input.receiptFile.size <= 1_500_000) {
        receiptDataUrl = await fileToDataUrl(input.receiptFile);
      }
    }

    const newItem: AdminTranslationRequest = {
      id:
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `req_${Date.now()}`,
      trackingCode,
      requesterFullName: fullName,
      requesterDisplayName: displayName,
      whatsapp: (input.whatsapp ?? '').trim(),
      email: (input.email ?? '').trim(),
      gameName: input.gameName.trim(),
      platform: input.platform.trim(),
      notes: (input.notes ?? '').trim(),
      requestType: input.requestType,
      donationStatus:
        input.requestType === 'priority_donation'
          ? 'awaiting_confirmation'
          : 'none',
      isPriority: false,
      donationAmount:
        input.requestType === 'priority_donation'
          ? (input.donationAmount ?? null)
          : null,
      pixTxid: input.pixTxid ?? '',
      receiptPath: receiptDataUrl,
      receiptFileName,
      status: 'Não iniciado',
      progress: 0,
      rejectionReason: '',
      adminNotes: '',
      supportersCount: 1,
      manualOrder: null,
      auditLog: [
        {
          at: now,
          actor: 'Sistema',
          summary:
            input.requestType === 'priority_donation'
              ? 'Pedido prioritário enviado (aguardando confirmação do Pix pelo ADM).'
              : 'Pedido gratuito registrado na fila.',
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    writeLocalRequests([...existing, newItem]);
    recordLocalRateTimestamp();
    return toPublicRequest(newItem);
  }

  const supabase = getSupabaseClient(settings);

  let receiptPath = '';
  let receiptFileName = '';
  if (input.receiptFile) {
    receiptFileName = input.receiptFile.name;
    const safeName = input.receiptFile.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storagePath = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}_${safeName}`;
    const { error: uploadError } = await supabase.storage
      .from('receipts')
      .upload(storagePath, input.receiptFile, {
        cacheControl: '3600',
        upsert: false,
      });
    if (uploadError) {
      throw new Error(
        `Erro ao enviar comprovante para o servidor: ${uploadError.message}`,
      );
    }
    receiptPath = storagePath;
  }

  const { data, error } = await supabase.rpc('submit_translation_request', {
    p_requester_full_name: fullName,
    p_requester_display_name: displayName,
    p_whatsapp: (input.whatsapp ?? '').trim(),
    p_email: (input.email ?? '').trim(),
    p_game_name: input.gameName.trim(),
    p_platform: input.platform.trim(),
    p_notes: (input.notes ?? '').trim(),
    p_request_type: input.requestType,
    p_donation_amount:
      input.requestType === 'priority_donation'
        ? (input.donationAmount ?? null)
        : null,
    p_pix_txid: input.pixTxid ?? '',
    p_receipt_path: receiptPath,
    p_receipt_file_name: receiptFileName,
    p_client_fingerprint: fingerprint,
  });

  if (error) {
    throw new Error(error.message);
  }

  recordLocalRateTimestamp();
  return mapPublicRow(data as SupabasePublicRow);
}

export async function supportExistingRequest(
  settings: SupabaseSettings,
  requestId: string,
): Promise<number> {
  const supported = getSupportedRequestIds();
  if (supported.includes(requestId)) {
    throw new Error('Você já apoiou este pedido.');
  }

  let nextCount = 0;

  if (!hasSupabaseConfig(settings)) {
    const items = readLocalRequests();
    const updated = items.map((item) => {
      if (item.id === requestId) {
        nextCount = item.supportersCount + 1;
        return {
          ...item,
          supportersCount: nextCount,
          updatedAt: new Date().toISOString(),
        };
      }
      return item;
    });
    if (nextCount === 0) {
      throw new Error('Pedido não encontrado.');
    }
    writeLocalRequests(updated);
  } else {
    const supabase = getSupabaseClient(settings);
    const { data, error } = await supabase.rpc('increment_request_supporters', {
      p_request_id: requestId,
    });
    if (error) throw new Error(error.message);
    nextCount = Number(data ?? 0);
  }

  try {
    localStorage.setItem(
      LOCAL_SUPPORTED_IDS_KEY,
      JSON.stringify([...supported, requestId]),
    );
  } catch {
    // ignore storage errors
  }

  return nextCount;
}

// =============================================================================
// ADMIN AUTH & MANAGEMENT
// =============================================================================

export async function signInSupabaseAdmin(
  settings: SupabaseSettings,
  email: string,
  password: string,
): Promise<{ email: string }> {
  const supabase = getSupabaseClient(settings);
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error) {
    throw new Error(`Falha ao autenticar no Supabase: ${error.message}`);
  }
  return { email: data.user?.email ?? email.trim() };
}

export async function signOutSupabaseAdmin(
  settings: SupabaseSettings,
): Promise<void> {
  if (!hasSupabaseConfig(settings)) return;
  const supabase = getSupabaseClient(settings);
  await supabase.auth.signOut();
}

export async function getSupabaseAdminUser(
  settings: SupabaseSettings,
): Promise<{ email: string } | null> {
  if (!hasSupabaseConfig(settings)) return null;
  const supabase = getSupabaseClient(settings);
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  return { email: data.user.email ?? 'ADM' };
}

export async function listAdminRequests(
  settings: SupabaseSettings,
): Promise<AdminTranslationRequest[]> {
  if (!hasSupabaseConfig(settings)) {
    return sortRequestsQueue(readLocalRequests());
  }

  const supabase = getSupabaseClient(settings);
  const { data, error } = await supabase
    .from('translation_requests')
    .select('*')
    .order('created_at', { ascending: true });

  if (error) {
    throw new Error(`Erro ao carregar pedidos (ADM): ${error.message}`);
  }

  return sortRequestsQueue(((data ?? []) as SupabaseAdminRow[]).map(mapAdminRow));
}

export async function updateAdminRequest(
  settings: SupabaseSettings,
  currentItem: AdminTranslationRequest,
  patch: Partial<{
    status: RequestStatus;
    progress: number;
    rejectionReason: string;
    adminNotes: string;
    donationStatus: DonationStatus;
    manualOrder: number | null;
  }>,
  auditSummary: string,
  actor: string,
): Promise<AdminTranslationRequest> {
  const now = new Date().toISOString();
  const nextAudit: RequestAuditEntry[] = [
    ...currentItem.auditLog,
    { at: now, actor, summary: auditSummary },
  ];

  if (!hasSupabaseConfig(settings)) {
    const items = readLocalRequests();
    let updatedItem: AdminTranslationRequest | null = null;
    const nextList = items.map((item) => {
      if (item.id !== currentItem.id) return item;
      const mergedDonation = patch.donationStatus ?? item.donationStatus;
      updatedItem = {
        ...item,
        ...patch,
        donationStatus: mergedDonation,
        isPriority: mergedDonation === 'confirmed',
        auditLog: nextAudit,
        updatedAt: now,
      };
      return updatedItem;
    });
    if (!updatedItem) {
      throw new Error('Pedido não encontrado.');
    }
    writeLocalRequests(nextList);
    return updatedItem;
  }

  const supabase = getSupabaseClient(settings);
  const dbPatch: Record<string, unknown> = {
    audit_log: nextAudit,
  };
  if (patch.status !== undefined) dbPatch.status = patch.status;
  if (patch.progress !== undefined) dbPatch.progress = patch.progress;
  if (patch.rejectionReason !== undefined)
    dbPatch.rejection_reason = patch.rejectionReason;
  if (patch.adminNotes !== undefined) dbPatch.admin_notes = patch.adminNotes;
  if (patch.donationStatus !== undefined)
    dbPatch.donation_status = patch.donationStatus;
  if (patch.manualOrder !== undefined) dbPatch.manual_order = patch.manualOrder;

  const { data, error } = await supabase
    .from('translation_requests')
    .update(dbPatch)
    .eq('id', currentItem.id)
    .select('*')
    .single();

  if (error) {
    throw new Error(`Erro ao atualizar pedido: ${error.message}`);
  }

  return mapAdminRow(data as SupabaseAdminRow);
}

export async function saveManualRequestsOrder(
  settings: SupabaseSettings,
  orderedItems: AdminTranslationRequest[],
  actor: string,
): Promise<AdminTranslationRequest[]> {
  const now = new Date().toISOString();

  if (!hasSupabaseConfig(settings)) {
    const orderMap = new Map<string, number>();
    orderedItems.forEach((item, idx) => orderMap.set(item.id, idx + 1));
    const updated = readLocalRequests().map((item) => {
      const nextPos = orderMap.get(item.id);
      if (nextPos === undefined) return item;
      return {
        ...item,
        manualOrder: nextPos,
        auditLog: [
          ...item.auditLog,
          { at: now, actor, summary: `Ordem manual ajustada (#${nextPos}).` },
        ],
        updatedAt: now,
      };
    });
    writeLocalRequests(updated);
    return sortRequestsQueue(updated);
  }

  const supabase = getSupabaseClient(settings);
  await Promise.all(
    orderedItems.map((item, idx) =>
      supabase
        .from('translation_requests')
        .update({ manual_order: idx + 1 })
        .eq('id', item.id),
    ),
  );
  return listAdminRequests(settings);
}

export async function resetAutomaticOrder(
  settings: SupabaseSettings,
): Promise<AdminTranslationRequest[]> {
  if (!hasSupabaseConfig(settings)) {
    const updated = readLocalRequests().map((item) => ({
      ...item,
      manualOrder: null,
    }));
    writeLocalRequests(updated);
    return sortRequestsQueue(updated);
  }

  const supabase = getSupabaseClient(settings);
  const { error } = await supabase
    .from('translation_requests')
    .update({ manual_order: null })
    .not('manual_order', 'is', null);

  if (error) {
    throw new Error(`Erro ao restaurar ordenação automática: ${error.message}`);
  }
  return listAdminRequests(settings);
}

export async function deleteAdminRequest(
  settings: SupabaseSettings,
  requestId: string,
): Promise<void> {
  if (!hasSupabaseConfig(settings)) {
    const filtered = readLocalRequests().filter((item) => item.id !== requestId);
    writeLocalRequests(filtered);
    return;
  }

  const supabase = getSupabaseClient(settings);
  const { error } = await supabase
    .from('translation_requests')
    .delete()
    .eq('id', requestId);

  if (error) {
    throw new Error(`Erro ao excluir pedido: ${error.message}`);
  }
}

export async function getReceiptSignedUrl(
  settings: SupabaseSettings,
  receiptPath: string,
): Promise<string | null> {
  if (!receiptPath) return null;
  if (receiptPath.startsWith('data:')) return receiptPath;
  if (!hasSupabaseConfig(settings)) return null;

  const supabase = getSupabaseClient(settings);
  const { data, error } = await supabase.storage
    .from('receipts')
    .createSignedUrl(receiptPath, 300);

  if (error) {
    throw new Error(`Não foi possível abrir o comprovante: ${error.message}`);
  }
  return data.signedUrl;
}
