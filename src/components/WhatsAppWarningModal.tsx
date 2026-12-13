import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  MessageCircle,
  X,
} from 'lucide-react';
import type { WhatsAppGroupEntry } from '../types/portal';

interface WhatsAppWarningModalProps {
  open: boolean;
  groups: WhatsAppGroupEntry[];
  initialGroupId?: string;
  onClose: () => void;
}

export const WhatsAppWarningModal: React.FC<WhatsAppWarningModalProps> = ({
  open,
  groups,
  initialGroupId,
  onClose,
}) => {
  const navigate = useNavigate();
  const [selectedId, setSelectedId] = useState<string>('');

  useEffect(() => {
    if (!open) return;
    if (initialGroupId && groups.some((g) => g.id === initialGroupId)) {
      setSelectedId(initialGroupId);
      return;
    }
    const firstWithLink = groups.find((g) => g.inviteUrl.trim());
    setSelectedId(firstWithLink?.id || groups[0]?.id || '');
  }, [open, initialGroupId, groups]);

  if (!open) return null;

  const selectedGroup =
    groups.find((g) => g.id === selectedId) ?? groups[0] ?? null;
  const hasInviteUrl = Boolean(selectedGroup?.inviteUrl?.trim());

  const handleConfirmJoin = () => {
    if (selectedGroup?.inviteUrl?.trim()) {
      window.open(selectedGroup.inviteUrl.trim(), '_blank', 'noopener,noreferrer');
    }
    onClose();
  };

  const handleGoToRequests = () => {
    onClose();
    navigate('/fazer-pedido');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="whatsapp-warning-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
    >
      <div className="cyber-panel relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border-[#39ff14]/60 p-6 shadow-[0_0_40px_rgba(57,255,20,0.2)] sm:p-7">
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar aviso"
          className="absolute top-4 right-4 cursor-pointer rounded-lg border border-slate-700 bg-[#07060f] p-1.5 text-slate-400 transition hover:border-[#ff2a85] hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#ffe600]/60 bg-[#ffe600]/15 text-[#ffe600]">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <div>
            <span className="font-mono-code text-[11px] font-semibold tracking-wider text-[#39ff14] uppercase">
              Comunidade WhatsApp
            </span>
            <h2
              id="whatsapp-warning-title"
              className="font-display text-lg font-black text-white"
            >
              Escolha o Grupo & Leia o Aviso
            </h2>
          </div>
        </div>

        {/* Seletor de grupos */}
        {groups.length > 0 && (
          <div className="mt-5 space-y-2">
            <p className="font-mono-code text-xs font-semibold text-slate-300">
              Selecione qual grupo deseja entrar:
            </p>
            <div className="space-y-2">
              {groups.map((group) => {
                const selected = selectedGroup?.id === group.id;
                const activeLink = Boolean(group.inviteUrl?.trim());
                return (
                  <button
                    key={group.id}
                    type="button"
                    onClick={() => setSelectedId(group.id)}
                    className={`flex w-full cursor-pointer items-start justify-between gap-3 rounded-xl border p-3 text-left transition ${
                      selected
                        ? 'border-[#39ff14] bg-[#39ff14]/15 shadow-[0_0_16px_rgba(57,255,20,0.18)]'
                        : 'border-slate-700/80 bg-[#07060f]/80 hover:border-[#39ff14]/50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-sm font-bold text-white">
                          {group.name}
                        </span>
                        {!activeLink && (
                          <span className="rounded border border-[#ffe600]/50 bg-[#ffe600]/10 px-1.5 py-0.5 font-mono-code text-[10px] text-[#ffe600]">
                            Link pendente no ADM
                          </span>
                        )}
                      </div>
                      {group.description && (
                        <p className="mt-1 text-xs text-slate-300">
                          {group.description}
                        </p>
                      )}
                    </div>
                    {selected && (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#39ff14]" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Aviso obrigatório */}
        <div className="mt-4 rounded-xl border border-[#ffe600]/40 bg-[#ffe600]/10 p-4 text-sm leading-relaxed text-slate-100">
          Atenção: este grupo existe há 6 anos e é voltado para colecionismo e fãs de Retrogames, consoles físicos e jogos em emuladores. Não é um grupo focado em pedidos de tradução nem em traduções de jogos. Para solicitar traduções, utilize a página de pedidos do site.
        </div>

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xl border border-slate-700 bg-[#07060f] px-4 py-2.5 font-display text-xs font-bold text-slate-300 uppercase transition hover:border-slate-500 hover:text-white"
          >
            Cancelar
          </button>

          <button
            type="button"
            onClick={handleGoToRequests}
            className="neon-btn-cyan inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 font-display text-xs font-bold uppercase"
          >
            <ClipboardList className="h-4 w-4" />
            Ir para Pedidos
          </button>

          <button
            type="button"
            disabled={!hasInviteUrl}
            onClick={handleConfirmJoin}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#39ff14] bg-[#39ff14]/20 px-4 py-2.5 font-display text-xs font-bold text-white uppercase shadow-[0_0_18px_rgba(57,255,20,0.3)] transition hover:bg-[#39ff14]/35 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <MessageCircle className="h-4 w-4 text-[#39ff14]" />
            Entendi, entrar no grupo
          </button>
        </div>
      </div>
    </div>
  );
};
