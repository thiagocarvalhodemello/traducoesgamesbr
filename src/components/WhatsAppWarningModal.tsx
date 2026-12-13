import React from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, MessageCircle, ClipboardList, X } from 'lucide-react';

interface WhatsAppWarningModalProps {
  open: boolean;
  inviteUrl: string;
  groupName: string;
  onClose: () => void;
}

export const WhatsAppWarningModal: React.FC<WhatsAppWarningModalProps> = ({
  open,
  inviteUrl,
  groupName,
  onClose,
}) => {
  const navigate = useNavigate();

  if (!open) return null;

  const handleConfirmJoin = () => {
    if (inviteUrl) {
      window.open(inviteUrl, '_blank', 'noopener,noreferrer');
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
      <div className="cyber-panel relative w-full max-w-lg rounded-2xl border-[#39ff14]/60 p-6 shadow-[0_0_40px_rgba(57,255,20,0.2)] sm:p-7">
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
              Aviso antes de entrar • {groupName}
            </span>
            <h2
              id="whatsapp-warning-title"
              className="font-display text-lg font-black text-white"
            >
              Sobre o Grupo no WhatsApp
            </h2>
          </div>
        </div>

        <div className="mt-5 rounded-xl border border-[#ffe600]/40 bg-[#ffe600]/10 p-4 text-sm leading-relaxed text-slate-100">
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

          {inviteUrl && (
            <button
              type="button"
              onClick={handleConfirmJoin}
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#39ff14] bg-[#39ff14]/20 px-4 py-2.5 font-display text-xs font-bold text-white uppercase shadow-[0_0_18px_rgba(57,255,20,0.3)] transition hover:bg-[#39ff14]/35"
            >
              <MessageCircle className="h-4 w-4 text-[#39ff14]" />
              Entendi, entrar no grupo
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
