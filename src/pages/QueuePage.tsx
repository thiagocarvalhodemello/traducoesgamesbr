import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  ClipboardList,
  Clock,
  Heart,
  HelpCircle,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
  ThumbsUp,
  AlertTriangle,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import {
  REQUEST_STATUS_OPTIONS,
  type PublicTranslationRequest,
  type RequestStatus,
} from '../types/requests';
import {
  getRequestsBackendMode,
  getSupportedRequestIds,
  listPublicRequests,
  supportExistingRequest,
} from '../services/requestsService';
import { formatDateTimePtBr } from '../utils/formatters';

function getStatusBadgeClasses(status: RequestStatus): string {
  switch (status) {
    case 'Concluído':
      return 'border-[#39ff14]/60 bg-[#39ff14]/15 text-[#39ff14]';
    case 'Em andamento':
      return 'border-[#00f0ff]/60 bg-[#00f0ff]/15 text-[#00f0ff]';
    case 'Em análise':
      return 'border-[#ffe600]/60 bg-[#ffe600]/15 text-[#ffe600]';
    case 'Pausado':
      return 'border-amber-500/60 bg-amber-500/15 text-amber-300';
    case 'Interrompido':
      return 'border-orange-500/60 bg-orange-500/15 text-orange-300';
    case 'Recusado/Inviável':
      return 'border-[#ff2a85]/60 bg-[#ff2a85]/15 text-[#ff8dc0]';
    default:
      return 'border-slate-600 bg-slate-800/70 text-slate-300';
  }
}

export const QueuePage: React.FC = () => {
  const { supabaseSettings } = usePortal();
  const backendMode = getRequestsBackendMode(supabaseSettings);

  const [requests, setRequests] = useState<PublicTranslationRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('Todos');
  const [platformFilter, setPlatformFilter] = useState('Todas');
  const [priorityOnly, setPriorityOnly] = useState(false);

  const [supportedIds, setSupportedIds] = useState<string[]>(getSupportedRequestIds);
  const [supportingId, setSupportingId] = useState<string | null>(null);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await listPublicRequests(supabaseSettings);
      setRequests(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Erro ao carregar a fila de pedidos.',
      );
    } finally {
      setLoading(false);
    }
  }, [supabaseSettings]);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  const platforms = useMemo(() => {
    const set = new Set<string>(['Todas']);
    requests.forEach((r) => {
      if (r.platform) set.add(r.platform);
    });
    return Array.from(set);
  }, [requests]);

  const stats = useMemo(() => {
    return {
      total: requests.length,
      inProgress: requests.filter((r) => r.status === 'Em andamento').length,
      completed: requests.filter((r) => r.status === 'Concluído').length,
      priority: requests.filter((r) => r.isPriority).length,
    };
  }, [requests]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests.filter((r) => {
      if (statusFilter !== 'Todos' && r.status !== statusFilter) return false;
      if (platformFilter !== 'Todas' && r.platform !== platformFilter) return false;
      if (priorityOnly && !r.isPriority) return false;
      if (!q) return true;
      return (
        r.trackingCode.toLowerCase().includes(q) ||
        r.gameName.toLowerCase().includes(q) ||
        r.platform.toLowerCase().includes(q) ||
        r.requesterDisplayName.toLowerCase().includes(q)
      );
    });
  }, [requests, search, statusFilter, platformFilter, priorityOnly]);

  const handleSupport = async (id: string) => {
    setSupportingId(id);
    try {
      const nextCount = await supportExistingRequest(supabaseSettings, id);
      setSupportedIds((prev) => [...prev, id]);
      setRequests((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, supportersCount: nextCount } : item,
        ),
      );
    } catch {
      // ignore duplicate click
    } finally {
      setSupportingId(null);
    }
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-[#00f0ff]/20 pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <span className="font-mono-code text-xs font-semibold tracking-widest text-[#00f0ff] uppercase">
            // TRANSPARÊNCIA E ACOMPANHAMENTO EM TEMPO REAL
          </span>
          <h1 className="mt-1 font-display text-3xl font-black text-white sm:text-4xl">
            Fila de Pedidos
          </h1>
          <p className="mt-1.5 text-sm text-slate-300">
            Pedidos com doação confirmada ficam no topo independente do valor; dentro de cada grupo vale a ordem por data e hora.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => void loadQueue()}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-700 bg-[#141030] px-4 py-2.5 font-display text-xs font-bold text-slate-200 uppercase hover:border-[#00f0ff]"
          >
            <RefreshCw className="h-4 w-4" />
            Atualizar
          </button>
          <Link
            to="/fazer-pedido"
            className="neon-btn-pink inline-flex items-center gap-2 rounded-xl px-5 py-2.5 font-display text-xs font-bold uppercase"
          >
            <ClipboardList className="h-4 w-4" />
            Fazer Pedido
          </Link>
        </div>
      </div>

      {/* Contadores no topo */}
      <section className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="cyber-panel rounded-xl p-4">
          <p className="font-mono-code text-xs text-slate-400">Total na Fila</p>
          <p className="mt-1 font-display text-2xl font-black text-white">
            {stats.total}
          </p>
        </div>
        <div className="cyber-panel rounded-xl p-4">
          <p className="flex items-center gap-1.5 font-mono-code text-xs text-[#00f0ff]">
            <Clock className="h-3.5 w-3.5" />
            Em Andamento
          </p>
          <p className="mt-1 font-display text-2xl font-black text-[#00f0ff]">
            {stats.inProgress}
          </p>
        </div>
        <div className="cyber-panel rounded-xl p-4">
          <p className="flex items-center gap-1.5 font-mono-code text-xs text-[#39ff14]">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Concluídos
          </p>
          <p className="mt-1 font-display text-2xl font-black text-[#39ff14]">
            {stats.completed}
          </p>
        </div>
        <div className="cyber-panel rounded-xl p-4">
          <p className="flex items-center gap-1.5 font-mono-code text-xs text-[#ff8dc0]">
            <Heart className="h-3.5 w-3.5 text-[#ff2a85]" />
            Prioritários
          </p>
          <p className="mt-1 font-display text-2xl font-black text-[#ff8dc0]">
            {stats.priority}
          </p>
        </div>
      </section>

      {/* Como funciona */}
      <details className="cyber-panel mt-6 rounded-2xl p-4 sm:p-5">
        <summary className="flex cursor-pointer items-center gap-2 font-display text-sm font-bold text-[#00f0ff]">
          <HelpCircle className="h-4 w-4" />
          Como funciona a ordenação, status e doações?
        </summary>
        <div className="mt-3 space-y-2 text-xs leading-relaxed text-slate-300">
          <p>
            • <strong>Regra de ordenação:</strong> pedidos com doação via Pix confirmada pelo ADM recebem o selo de prioridade e ficam no topo da fila, independentemente do valor doado. Dentro de cada grupo (prioritários / gratuitos), vale a ordem por data e hora de envio.
          </p>
          <p>
            • <strong>Doações voluntárias:</strong> ajudam a custear IA e cotas técnicas, sem garantia de prazo, entrega ou resultado.
          </p>
          <p>
            • <strong>Privacidade:</strong> nenhum número de WhatsApp, e-mail ou comprovante é exibido nesta página.
          </p>
        </div>
      </details>

      {backendMode === 'local' && (
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-[#ffe600]/40 bg-[#ffe600]/10 px-4 py-2.5 text-xs text-[#ffe600]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Exibindo pedidos salvos localmente neste navegador (conecte o Supabase no Painel ADM para fila pública compartilhada).
          </span>
        </div>
      )}

      {/* Filtros e Busca */}
      <section className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 lg:max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#00f0ff]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por código (#0001), jogo ou solicitante..."
            className="w-full rounded-xl border border-[#00f0ff]/35 bg-[#0d0a1f] py-2.5 pr-4 pl-10 text-sm text-white placeholder-slate-500 outline-none focus:border-[#00f0ff]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-700 bg-[#0d0a1f] px-3 py-2 text-xs text-white outline-none focus:border-[#00f0ff]"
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
            className="rounded-xl border border-slate-700 bg-[#0d0a1f] px-3 py-2 text-xs text-white outline-none focus:border-[#00f0ff]"
          >
            {platforms.map((plat) => (
              <option key={plat} value={plat}>
                {plat === 'Todas' ? 'Todas Plataformas' : plat}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setPriorityOnly((p) => !p)}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2 font-mono-code text-xs transition ${
              priorityOnly
                ? 'border-[#ff2a85] bg-[#ff2a85]/20 text-[#ff8dc0]'
                : 'border-slate-700 bg-[#0d0a1f] text-slate-300 hover:border-[#ff2a85]/50'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Só Prioritários
          </button>
        </div>
      </section>

      {/* Lista */}
      {loading ? (
        <div className="cyber-panel mt-8 flex items-center justify-center gap-3 rounded-2xl p-10 text-sm text-[#00f0ff]">
          <Loader2 className="h-5 w-5 animate-spin" />
          Carregando fila de pedidos...
        </div>
      ) : error ? (
        <div className="mt-8 rounded-2xl border border-[#ff2a85]/60 bg-[#ff2a85]/10 p-6 text-sm text-[#ffd0e4]">
          {error}
        </div>
      ) : filtered.length === 0 ? (
        <div className="cyber-panel mt-8 rounded-2xl p-10 text-center">
          <ClipboardList className="mx-auto h-10 w-10 text-[#00f0ff]" />
          <h2 className="mt-3 font-display text-lg font-bold text-white">
            Nenhum pedido encontrado na fila
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Seja o primeiro a sugerir uma tradução para o portal!
          </p>
          <Link
            to="/fazer-pedido"
            className="neon-btn-pink mt-5 inline-flex items-center gap-2 rounded-xl px-5 py-2.5 font-display text-xs font-bold uppercase"
          >
            Fazer Primeiro Pedido
          </Link>
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {filtered.map((item, idx) => {
            const clampedProgress = Math.max(0, Math.min(100, item.progress));
            const supported = supportedIds.includes(item.id);
            return (
              <article
                key={item.id}
                className={`cyber-panel rounded-2xl p-5 transition ${
                  item.isPriority
                    ? 'border-[#ff2a85]/65 shadow-[0_0_24px_rgba(255,42,133,0.16)]'
                    : 'border-[#00f0ff]/25'
                }`}
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-code text-xs font-bold text-slate-500">
                        #{idx + 1} na fila
                      </span>
                      <span className="rounded border border-[#00f0ff]/50 bg-[#07060f] px-2 py-0.5 font-mono-code text-xs font-bold text-[#00f0ff]">
                        {item.trackingCode}
                      </span>
                      <span className="rounded border border-[#9d4edd]/50 bg-[#9d4edd]/15 px-2 py-0.5 font-pixel text-[9px] text-[#e9d5ff]">
                        {item.platform}
                      </span>

                      {item.isPriority && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#ffe600]/70 bg-[#ff2a85]/25 px-2.5 py-0.5 font-mono-code text-[11px] font-bold text-[#ffe600]">
                          <Heart className="h-3 w-3 fill-[#ff2a85] text-[#ff2a85]" />
                          PRIORIDADE • DOAÇÃO
                        </span>
                      )}

                      {!item.isPriority &&
                        item.donationStatus === 'awaiting_confirmation' && (
                          <span className="rounded-full border border-[#ffe600]/45 bg-[#ffe600]/10 px-2.5 py-0.5 font-mono-code text-[10px] text-[#ffe600]">
                            Pix aguardando confirmação
                          </span>
                        )}
                    </div>

                    <h2 className="mt-2.5 font-display text-lg font-extrabold text-white sm:text-xl">
                      {item.gameName}
                    </h2>

                    <div className="mt-1 flex flex-wrap items-center gap-3 font-mono-code text-xs text-slate-400">
                      <span>
                        Solicitante:{' '}
                        <strong className="text-slate-200">
                          {item.requesterDisplayName}
                        </strong>
                      </span>
                      <span>•</span>
                      <span>Enviado em: {formatDateTimePtBr(item.createdAt)}</span>
                    </div>

                    {item.status === 'Recusado/Inviável' && item.rejectionReason && (
                      <div className="mt-3 rounded-lg border border-[#ff2a85]/45 bg-[#ff2a85]/10 px-3 py-2 text-xs text-[#ffd0e4]">
                        <strong>Motivo:</strong> {item.rejectionReason}
                      </div>
                    )}
                  </div>

                  {/* Status, Progresso & Apoio */}
                  <div className="flex flex-col gap-3 lg:w-72 lg:shrink-0">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center rounded-full border px-3 py-0.5 text-xs font-semibold ${getStatusBadgeClasses(item.status)}`}
                      >
                        {item.status}
                      </span>
                      <span className="font-mono-code text-xs font-bold text-[#00f0ff]">
                        {clampedProgress}%
                      </span>
                    </div>

                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#00f0ff] via-[#9d4edd] to-[#39ff14]"
                        style={{ width: `${clampedProgress}%` }}
                      />
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={supported || supportingId === item.id}
                        onClick={() => void handleSupport(item.id)}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1 font-mono-code text-xs transition ${
                          supported
                            ? 'border-[#39ff14]/45 bg-[#39ff14]/15 text-[#39ff14]'
                            : 'cursor-pointer border-slate-700 bg-[#07060f] text-slate-300 hover:border-[#00f0ff] hover:text-[#00f0ff]'
                        }`}
                      >
                        <ThumbsUp className="h-3.5 w-3.5" />
                        {supported
                          ? `Apoiado (${item.supportersCount})`
                          : `Apoiar (${item.supportersCount})`}
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
};
