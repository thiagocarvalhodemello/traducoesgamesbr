import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Database,
  Download,
  ExternalLink,
  FileText,
  GripVertical,
  Heart,
  History,
  Loader2,
  Lock,
  LogOut,
  MessageCircle,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import { usePortal } from '../../context/PortalContext';
import {
  REQUEST_STATUS_OPTIONS,
  type AdminTranslationRequest,
  type RequestStatus,
} from '../../types/requests';
import {
  deleteAdminRequest,
  getReceiptSignedUrl,
  getRequestsBackendMode,
  getSupabaseAdminUser,
  listAdminRequests,
  resetAutomaticOrder,
  saveManualRequestsOrder,
  signInSupabaseAdmin,
  signOutSupabaseAdmin,
  updateAdminRequest,
} from '../../services/requestsService';
import {
  exportRequestsToCsv,
  formatCurrencyBrl,
  formatDateTimePtBr,
} from '../../utils/formatters';

interface AdminRequestsTabProps {
  actorName: string;
}

export const AdminRequestsTab: React.FC<AdminRequestsTabProps> = ({
  actorName,
}) => {
  const { supabaseSettings } = usePortal();
  const backendMode = getRequestsBackendMode(supabaseSettings);

  const [sbAdminEmail, setSbAdminEmail] = useState<string | null>(null);
  const [sbAuthChecked, setSbAuthChecked] = useState(backendMode === 'local');
  const [sbLoginEmail, setSbLoginEmail] = useState('');
  const [sbLoginPassword, setSbLoginPassword] = useState('');
  const [sbLoginLoading, setSbLoginLoading] = useState(false);

  const [requests, setRequests] = useState<AdminTranslationRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('Todos');
  const [platformFilter, setPlatformFilter] = useState('Todas');
  const [donationFilter, setDonationFilter] = useState<
    'all' | 'confirmed' | 'awaiting' | 'free'
  >('all');

  // Editing & UI state
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editStatus, setEditStatus] = useState<RequestStatus>('Não iniciado');
  const [editProgress, setEditProgress] = useState<number>(0);
  const [editRejectionReason, setEditRejectionReason] = useState('');
  const [editAdminNotes, setEditAdminNotes] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [openAuditId, setOpenAuditId] = useState<string | null>(null);

  const loadRequests = useCallback(async () => {
    if (backendMode === 'supabase' && !sbAdminEmail) return;
    setLoading(true);
    setError(null);
    try {
      const rows = await listAdminRequests(supabaseSettings);
      setRequests(rows);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Erro ao listar pedidos no ADM.',
      );
    } finally {
      setLoading(false);
    }
  }, [backendMode, sbAdminEmail, supabaseSettings]);

  useEffect(() => {
    if (backendMode === 'local') {
      setSbAuthChecked(true);
      void loadRequests();
      return;
    }

    let active = true;
    setSbAuthChecked(false);
    getSupabaseAdminUser(supabaseSettings)
      .then((user) => {
        if (!active) return;
        setSbAdminEmail(user?.email ?? null);
        setSbAuthChecked(true);
      })
      .catch(() => {
        if (!active) return;
        setSbAdminEmail(null);
        setSbAuthChecked(true);
      });
    return () => {
      active = false;
    };
  }, [backendMode, supabaseSettings, loadRequests]);

  useEffect(() => {
    if (backendMode === 'supabase' && sbAdminEmail) {
      void loadRequests();
    }
  }, [backendMode, sbAdminEmail, loadRequests]);

  const handleSupabaseLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSbLoginLoading(true);
    setError(null);
    try {
      const user = await signInSupabaseAdmin(
        supabaseSettings,
        sbLoginEmail,
        sbLoginPassword,
      );
      setSbAdminEmail(user.email);
      setSbLoginPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha no login Supabase.');
    } finally {
      setSbLoginLoading(false);
    }
  };

  const handleSupabaseLogout = async () => {
    await signOutSupabaseAdmin(supabaseSettings);
    setSbAdminEmail(null);
    setRequests([]);
  };

  const openEditor = (item: AdminTranslationRequest) => {
    if (selectedId === item.id) {
      setSelectedId(null);
      return;
    }
    setSelectedId(item.id);
    setEditStatus(item.status);
    setEditProgress(item.progress);
    setEditRejectionReason(item.rejectionReason);
    setEditAdminNotes(item.adminNotes);
  };

  const handleSaveChanges = async (item: AdminTranslationRequest) => {
    setSavingId(item.id);
    setError(null);
    setNotice(null);
    try {
      const summaryParts: string[] = [];
      if (item.status !== editStatus) {
        summaryParts.push(`Status: "${item.status}" → "${editStatus}"`);
      }
      if (item.progress !== editProgress) {
        summaryParts.push(`Progresso: ${item.progress}% → ${editProgress}%`);
      }
      if (item.rejectionReason !== editRejectionReason) {
        summaryParts.push('Motivo atualizado');
      }
      if (item.adminNotes !== editAdminNotes) {
        summaryParts.push('Observações ADM atualizadas');
      }

      const updated = await updateAdminRequest(
        supabaseSettings,
        item,
        {
          status: editStatus,
          progress: editProgress,
          rejectionReason: editRejectionReason,
          adminNotes: editAdminNotes,
        },
        summaryParts.join(' | ') || 'Pedido revisado pelo ADM',
        actorName,
      );
      setRequests((prev) =>
        prev.map((r) => (r.id === updated.id ? updated : r)),
      );
      setNotice(`Pedido ${item.trackingCode} atualizado com sucesso.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar pedido.');
    } finally {
      setSavingId(null);
    }
  };

  const handleTogglePriority = async (item: AdminTranslationRequest) => {
    const confirming = item.donationStatus !== 'confirmed';
    const nextDonation = confirming ? 'confirmed' : 'awaiting_confirmation';
    setSavingId(item.id);
    setError(null);
    setNotice(null);
    try {
      const updated = await updateAdminRequest(
        supabaseSettings,
        item,
        { donationStatus: nextDonation },
        confirming
          ? 'Pix confirmado manualmente — pedido promovido para PRIORITÁRIO.'
          : 'Prioridade removida pelo ADM (voltou para aguardando confirmação).',
        actorName,
      );
      setRequests((prev) =>
        prev.map((r) => (r.id === updated.id ? updated : r)),
      );
      await loadRequests();
      setNotice(
        confirming
          ? `Pix confirmado para ${item.trackingCode}! Pedido movido para o topo prioritário.`
          : `Prioridade removida de ${item.trackingCode}.`,
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Erro ao alterar prioridade.',
      );
    } finally {
      setSavingId(null);
    }
  };

  const handleDelete = async (item: AdminTranslationRequest) => {
    if (
      !window.confirm(
        `Excluir definitivamente o pedido ${item.trackingCode} (${item.gameName})?`,
      )
    ) {
      return;
    }
    try {
      await deleteAdminRequest(supabaseSettings, item.id);
      setRequests((prev) => prev.filter((r) => r.id !== item.id));
      if (selectedId === item.id) setSelectedId(null);
      setNotice(`Pedido ${item.trackingCode} removido.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao remover pedido.');
    }
  };

  const handleMoveOrder = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= requests.length) return;
    const reordered = [...requests];
    [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
    setRequests(reordered);
    try {
      const saved = await saveManualRequestsOrder(
        supabaseSettings,
        reordered,
        actorName,
      );
      setRequests(saved);
      setNotice('Ordem manual da fila salva.');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Erro ao salvar ordem manual.',
      );
    }
  };

  const handleDropOnItem = async (targetId: string) => {
    if (!draggedId || draggedId === targetId) return;
    const fromIdx = requests.findIndex((r) => r.id === draggedId);
    const toIdx = requests.findIndex((r) => r.id === targetId);
    if (fromIdx < 0 || toIdx < 0) return;

    const reordered = [...requests];
    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(toIdx, 0, moved);
    setDraggedId(null);
    setRequests(reordered);

    try {
      const saved = await saveManualRequestsOrder(
        supabaseSettings,
        reordered,
        actorName,
      );
      setRequests(saved);
      setNotice('Ordem manual atualizada via arrastar e soltar.');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Erro ao reordenar fila.',
      );
    }
  };

  const handleResetAutomaticOrder = async () => {
    try {
      const refreshed = await resetAutomaticOrder(supabaseSettings);
      setRequests(refreshed);
      setNotice(
        'Ordenação automática restaurada (prioritários no topo por data e hora).',
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Erro ao restaurar ordenação.',
      );
    }
  };

  const handleOpenReceipt = async (receiptPath: string) => {
    try {
      const url = await getReceiptSignedUrl(supabaseSettings, receiptPath);
      if (url) {
        window.open(url, '_blank', 'noopener,noreferrer');
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Não foi possível abrir o comprovante.',
      );
    }
  };

  const platforms = useMemo(() => {
    const set = new Set<string>(['Todas']);
    requests.forEach((r) => {
      if (r.platform) set.add(r.platform);
    });
    return Array.from(set);
  }, [requests]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests.filter((r) => {
      if (statusFilter !== 'Todos' && r.status !== statusFilter) return false;
      if (platformFilter !== 'Todas' && r.platform !== platformFilter) return false;
      if (donationFilter === 'confirmed' && r.donationStatus !== 'confirmed') {
        return false;
      }
      if (
        donationFilter === 'awaiting' &&
        r.donationStatus !== 'awaiting_confirmation'
      ) {
        return false;
      }
      if (donationFilter === 'free' && r.requestType !== 'free') return false;
      if (!q) return true;
      return (
        r.trackingCode.toLowerCase().includes(q) ||
        r.gameName.toLowerCase().includes(q) ||
        r.requesterFullName.toLowerCase().includes(q) ||
        r.whatsapp.toLowerCase().includes(q)
      );
    });
  }, [requests, search, statusFilter, platformFilter, donationFilter]);

  const canDrag =
    !search &&
    statusFilter === 'Todos' &&
    platformFilter === 'Todas' &&
    donationFilter === 'all';

  if (backendMode === 'supabase' && !sbAuthChecked) {
    return (
      <div className="cyber-panel mt-6 flex items-center justify-center gap-2 rounded-2xl p-10 text-sm text-[#00f0ff]">
        <Loader2 className="h-5 w-5 animate-spin" />
        Verificando sessão no Supabase...
      </div>
    );
  }

  if (backendMode === 'supabase' && !sbAdminEmail) {
    return (
      <div className="cyber-panel mt-6 rounded-2xl p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#00f0ff]/50 bg-[#00f0ff]/10 text-[#00f0ff]">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-white">
              Autenticação do Banco de Pedidos (Supabase)
            </h2>
            <p className="text-xs text-slate-400">
              Por segurança (RLS), WhatsApp, e-mails e comprovantes ficam protegidos e exigem login do usuário ADM cadastrado no Supabase Auth.
            </p>
          </div>
        </div>

        <form
          onSubmit={handleSupabaseLogin}
          autoComplete="off"
          className="mt-5 grid max-w-xl gap-3 sm:grid-cols-2"
        >
          <input
            type="email"
            required
            value={sbLoginEmail}
            onChange={(e) => setSbLoginEmail(e.target.value)}
            placeholder="E-mail do ADM no Supabase"
            className="rounded-lg border border-[#00f0ff]/35 bg-[#07060f] px-3 py-2.5 text-sm text-white outline-none focus:border-[#00f0ff]"
          />
          <input
            type="password"
            required
            value={sbLoginPassword}
            onChange={(e) => setSbLoginPassword(e.target.value)}
            placeholder="Senha"
            className="rounded-lg border border-[#ff2a85]/45 bg-[#07060f] px-3 py-2.5 text-sm text-white outline-none focus:border-[#ff2a85]"
          />
          {error && (
            <div className="rounded-lg border border-[#ff2a85]/60 bg-[#ff2a85]/15 px-3 py-2 text-xs text-[#ffd0e4] sm:col-span-2">
              {error}
            </div>
          )}
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={sbLoginLoading}
              className="neon-btn-cyan inline-flex cursor-pointer items-center gap-2 rounded-xl px-5 py-2.5 font-display text-xs font-bold uppercase"
            >
              {sbLoginLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Database className="h-4 w-4" />
              )}
              Conectar na Fila Privada
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="mt-6 space-y-5">
      {/* Header / Actions */}
      <div className="cyber-panel rounded-2xl p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-lg font-bold text-white">
                Gerenciamento da Fila de Pedidos ({requests.length})
              </h2>
              <span
                className={`rounded-full px-2.5 py-0.5 font-mono-code text-[10px] font-bold ${
                  backendMode === 'supabase'
                    ? 'border border-[#39ff14]/50 bg-[#39ff14]/15 text-[#39ff14]'
                    : 'border border-[#ffe600]/50 bg-[#ffe600]/15 text-[#ffe600]'
                }`}
              >
                {backendMode === 'supabase'
                  ? `SUPABASE CONECTADO (${sbAdminEmail})`
                  : 'MODO LOCAL (NAVEGADOR)'}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Confirme recebimentos Pix, edite status/percentual, arraste para reordenar exceções ou exporte para CSV.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void loadRequests()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-[#07060f] px-3 py-2 font-mono-code text-xs text-slate-200 hover:border-[#00f0ff]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Atualizar
            </button>
            <button
              type="button"
              onClick={() => void handleResetAutomaticOrder()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-[#07060f] px-3 py-2 font-mono-code text-xs text-slate-200 hover:border-[#ffe600]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Ordem Automática
            </button>
            <button
              type="button"
              disabled={requests.length === 0}
              onClick={() => exportRequestsToCsv(filtered)}
              className="neon-btn-cyan inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-2 font-display text-xs font-bold uppercase disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              Exportar CSV
            </button>
            {backendMode === 'supabase' && sbAdminEmail && (
              <button
                type="button"
                onClick={() => void handleSupabaseLogout()}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-2 text-xs text-slate-400 hover:border-[#ff2a85] hover:text-white"
                title="Sair do Supabase"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Filters */}
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#00f0ff]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar jogo, #código, nome..."
              className="w-full rounded-lg border border-slate-700 bg-[#07060f] py-2 pr-3 pl-9 text-xs text-white outline-none focus:border-[#00f0ff]"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-700 bg-[#07060f] px-3 py-2 text-xs text-white outline-none focus:border-[#00f0ff]"
          >
            <option value="Todos">Todos os Status</option>
            {REQUEST_STATUS_OPTIONS.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <select
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value)}
            className="rounded-lg border border-slate-700 bg-[#07060f] px-3 py-2 text-xs text-white outline-none focus:border-[#00f0ff]"
          >
            {platforms.map((plat) => (
              <option key={plat} value={plat}>
                {plat === 'Todas' ? 'Todas Plataformas' : plat}
              </option>
            ))}
          </select>

          <select
            value={donationFilter}
            onChange={(e) =>
              setDonationFilter(
                e.target.value as 'all' | 'confirmed' | 'awaiting' | 'free',
              )
            }
            className="rounded-lg border border-slate-700 bg-[#07060f] px-3 py-2 text-xs text-white outline-none focus:border-[#00f0ff]"
          >
            <option value="all">Todas Modalidades</option>
            <option value="awaiting">Pix Aguardando Confirmação</option>
            <option value="confirmed">Prioritários Confirmados</option>
            <option value="free">Gratuitos</option>
          </select>
        </div>

        {notice && (
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-[#39ff14]/50 bg-[#39ff14]/10 px-3.5 py-2 text-xs text-[#d6ffd0]">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#39ff14]" />
            {notice}
          </div>
        )}
        {error && (
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-[#ff2a85]/60 bg-[#ff2a85]/15 px-3.5 py-2 text-xs text-[#ffd0e4]">
            <AlertTriangle className="h-4 w-4 shrink-0 text-[#ff2a85]" />
            {error}
          </div>
        )}
      </div>

      {/* Lista de Pedidos */}
      {loading ? (
        <div className="cyber-panel flex items-center justify-center gap-2 rounded-2xl p-10 text-sm text-[#00f0ff]">
          <Loader2 className="h-5 w-5 animate-spin" />
          Carregando pedidos...
        </div>
      ) : filtered.length === 0 ? (
        <div className="cyber-panel rounded-2xl p-10 text-center text-sm text-slate-400">
          Nenhum pedido encontrado com os filtros atuais.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item, idx) => {
            const isExpanded = selectedId === item.id;
            const auditExpanded = openAuditId === item.id;
            const waDigits = item.whatsapp.replace(/\D/g, '');
            return (
              <div
                key={item.id}
                draggable={canDrag}
                onDragStart={() => setDraggedId(item.id)}
                onDragOver={(e) => {
                  if (canDrag) e.preventDefault();
                }}
                onDrop={() => {
                  if (canDrag) void handleDropOnItem(item.id);
                }}
                className={`cyber-panel rounded-2xl p-4 transition ${
                  item.donationStatus === 'awaiting_confirmation'
                    ? 'border-[#ffe600]/65'
                    : item.isPriority
                      ? 'border-[#ff2a85]/60'
                      : 'border-slate-800'
                }`}
              >
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex min-w-0 items-start gap-3">
                    {canDrag && (
                      <div
                        className="mt-1 hidden cursor-grab text-slate-500 hover:text-[#00f0ff] sm:block"
                        title="Arraste para reordenar"
                      >
                        <GripVertical className="h-5 w-5" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono-code text-xs font-bold text-[#00f0ff]">
                          {item.trackingCode}
                        </span>
                        <span className="rounded border border-[#9d4edd]/50 bg-[#9d4edd]/15 px-2 py-0.5 font-mono-code text-[10px] text-[#e9d5ff]">
                          {item.platform}
                        </span>
                        <span className="font-display text-sm font-bold text-white">
                          {item.gameName}
                        </span>
                        {item.isPriority && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#ffe600]/60 bg-[#ff2a85]/20 px-2 py-0.5 font-mono-code text-[10px] font-bold text-[#ffe600]">
                            <Heart className="h-3 w-3 fill-[#ff2a85] text-[#ff2a85]" />
                            PRIORITÁRIO
                          </span>
                        )}
                        {item.donationStatus === 'awaiting_confirmation' && (
                          <span className="rounded-full border border-[#ffe600]/60 bg-[#ffe600]/15 px-2 py-0.5 font-mono-code text-[10px] font-bold text-[#ffe600]">
                            PIX AGUARDANDO CONFIRMAÇÃO
                            {item.donationAmount !== null
                              ? ` (${formatCurrencyBrl(item.donationAmount)})`
                              : ''}
                          </span>
                        )}
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-code text-[11px] text-slate-400">
                        <span>
                          Nome: <strong className="text-slate-200">{item.requesterFullName}</strong>{' '}
                          (público: {item.requesterDisplayName})
                        </span>
                        <span>• {formatDateTimePtBr(item.createdAt)}</span>
                        <span>• Status: <strong className="text-white">{item.status}</strong> ({item.progress}%)</span>
                      </div>
                    </div>
                  </div>

                  {/* Quick actions */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {item.requestType === 'priority_donation' && (
                      <button
                        type="button"
                        disabled={savingId === item.id}
                        onClick={() => void handleTogglePriority(item)}
                        className={`cursor-pointer rounded-lg border px-2.5 py-1.5 font-display text-[11px] font-bold uppercase ${
                          item.isPriority
                            ? 'border-slate-600 bg-[#07060f] text-slate-300 hover:border-[#ffe600]'
                            : 'border-[#39ff14]/60 bg-[#39ff14]/15 text-[#39ff14] hover:bg-[#39ff14]/25'
                        }`}
                      >
                        {item.isPriority ? 'Remover Prioridade' : 'Confirmar Pix → Prioritário'}
                      </button>
                    )}

                    {canDrag && (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleMoveOrder(idx, -1)}
                          className="cursor-pointer rounded border border-slate-700 p-1.5 text-slate-300 hover:border-[#00f0ff]"
                          title="Subir na fila"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleMoveOrder(idx, 1)}
                          className="cursor-pointer rounded border border-slate-700 p-1.5 text-slate-300 hover:border-[#00f0ff]"
                          title="Descer na fila"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        setOpenAuditId(auditExpanded ? null : item.id)
                      }
                      className="cursor-pointer rounded border border-slate-700 p-1.5 text-slate-300 hover:border-[#9d4edd]"
                      title="Histórico de alterações"
                    >
                      <History className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => openEditor(item)}
                      className="cursor-pointer rounded-lg border border-[#00f0ff]/50 bg-[#00f0ff]/10 px-3 py-1.5 font-display text-[11px] font-bold text-[#00f0ff] hover:bg-[#00f0ff]/25"
                    >
                      {isExpanded ? 'Fechar' : 'Gerenciar'}
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleDelete(item)}
                      className="cursor-pointer rounded border border-[#ff2a85]/45 p-1.5 text-[#ff2a85] hover:bg-[#ff2a85]/20"
                      title="Excluir pedido"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Expanded Audit Log */}
                {auditExpanded && (
                  <div className="mt-3 rounded-xl border border-[#9d4edd]/35 bg-[#07060f] p-3.5">
                    <p className="font-mono-code text-xs font-bold text-[#d8b4fe]">
                      Histórico de Alterações ({item.auditLog.length})
                    </p>
                    <ul className="mt-2 space-y-1.5 text-xs text-slate-300">
                      {item.auditLog.map((entry, aIdx) => (
                        <li key={aIdx} className="font-mono-code text-[11px]">
                          <span className="text-slate-500">
                            [{formatDateTimePtBr(entry.at)}]
                          </span>{' '}
                          <span className="text-[#00f0ff]">{entry.actor}:</span>{' '}
                          {entry.summary}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Expanded Editor */}
                {isExpanded && (
                  <div className="mt-4 space-y-4 border-t border-slate-800 pt-4">
                    {/* Private requester details */}
                    <div className="grid gap-3 rounded-xl border border-slate-800 bg-[#07060f]/90 p-3.5 text-xs sm:grid-cols-2 lg:grid-cols-4">
                      <div>
                        <span className="text-slate-500">WhatsApp (privado):</span>
                        <p className="mt-0.5 font-mono-code text-white">
                          {item.whatsapp || 'Não informado'}
                        </p>
                        {waDigits.length >= 10 && (
                          <a
                            href={`https://wa.me/55${waDigits}?text=${encodeURIComponent(`Olá ${item.requesterDisplayName}! Sobre seu pedido ${item.trackingCode} (${item.gameName}) no Thiago Games Traduções:`)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-1 inline-flex items-center gap-1 text-[11px] text-[#39ff14] underline"
                          >
                            <MessageCircle className="h-3 w-3" />
                            Avisar no WhatsApp
                          </a>
                        )}
                      </div>

                      <div>
                        <span className="text-slate-500">E-mail (privado):</span>
                        <p className="mt-0.5 break-all font-mono-code text-white">
                          {item.email || 'Não informado'}
                        </p>
                      </div>

                      <div>
                        <span className="text-slate-500">Doação / Pix:</span>
                        <p className="mt-0.5 font-mono-code text-[#ffe600]">
                          {item.requestType === 'priority_donation'
                            ? `${item.donationAmount !== null ? formatCurrencyBrl(item.donationAmount) : 'Valor N/D'} (${item.pixTxid || 'sem txid'})`
                            : 'Pedido gratuito'}
                        </p>
                      </div>

                      <div>
                        <span className="text-slate-500">Comprovante:</span>
                        {item.receiptPath ? (
                          <button
                            type="button"
                            onClick={() => void handleOpenReceipt(item.receiptPath)}
                            className="mt-0.5 inline-flex cursor-pointer items-center gap-1 font-mono-code text-[#00f0ff] underline"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            {item.receiptFileName || 'Abrir comprovante'}
                            <ExternalLink className="h-3 w-3" />
                          </button>
                        ) : (
                          <p className="mt-0.5 font-mono-code text-slate-500">
                            Não anexado
                          </p>
                        )}
                      </div>

                      {item.notes && (
                        <div className="sm:col-span-2 lg:col-span-4">
                          <span className="text-slate-500">Observações do usuário:</span>
                          <p className="mt-0.5 text-slate-200">{item.notes}</p>
                        </div>
                      )}
                    </div>

                    {/* Editable controls */}
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block font-mono-code text-xs text-slate-300">
                          Status do Pedido
                        </label>
                        <select
                          value={editStatus}
                          onChange={(e) =>
                            setEditStatus(e.target.value as RequestStatus)
                          }
                          className="w-full rounded-lg border border-slate-700 bg-[#07060f] px-3 py-2 text-sm text-white outline-none focus:border-[#00f0ff]"
                        >
                          {REQUEST_STATUS_OPTIONS.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="mb-1 flex justify-between font-mono-code text-xs text-slate-300">
                          <span>Percentual de Conclusão</span>
                          <span className="font-bold text-[#39ff14]">
                            {editProgress}%
                          </span>
                        </label>
                        <div className="flex items-center gap-3">
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={editProgress}
                            onChange={(e) => setEditProgress(Number(e.target.value))}
                            className="flex-1 accent-[#00f0ff]"
                          />
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={editProgress}
                            onChange={(e) =>
                              setEditProgress(
                                Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                              )
                            }
                            className="w-16 rounded-lg border border-slate-700 bg-[#07060f] px-2 py-1.5 text-center font-mono-code text-xs text-white"
                          />
                        </div>
                      </div>

                      {editStatus === 'Recusado/Inviável' && (
                        <div className="sm:col-span-2">
                          <label className="mb-1 block font-mono-code text-xs text-[#ff8dc0]">
                            Motivo da Recusa / Inviabilidade (exibido publicamente na fila)
                          </label>
                          <input
                            type="text"
                            value={editRejectionReason}
                            onChange={(e) => setEditRejectionReason(e.target.value)}
                            placeholder="Ex.: Compressão proprietária sem ferramentas de extração..."
                            className="w-full rounded-lg border border-[#ff2a85]/50 bg-[#07060f] px-3 py-2 text-sm text-white outline-none focus:border-[#ff2a85]"
                          />
                        </div>
                      )}

                      <div className="sm:col-span-2">
                        <label className="mb-1 block font-mono-code text-xs text-slate-300">
                          Anotações Internas do ADM (privadas)
                        </label>
                        <textarea
                          rows={2}
                          value={editAdminNotes}
                          onChange={(e) => setEditAdminNotes(e.target.value)}
                          placeholder="Notas internas de andamento, ROM base, contato..."
                          className="w-full rounded-lg border border-slate-700 bg-[#07060f] px-3 py-2 text-sm text-white outline-none focus:border-[#00f0ff]"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={savingId === item.id}
                        onClick={() => void handleSaveChanges(item)}
                        className="neon-btn-cyan inline-flex cursor-pointer items-center gap-2 rounded-xl px-5 py-2.5 font-display text-xs font-bold uppercase disabled:opacity-50"
                      >
                        {savingId === item.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Save className="h-4 w-4" />
                        )}
                        Salvar Alterações do Pedido
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
