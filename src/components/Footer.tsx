import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Gamepad2,
  Github,
  MessageCircle,
  Youtube,
  Lock,
  ShieldCheck,
  ClipboardList,
  ListOrdered,
  FileText,
  Wrench,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { WhatsAppWarningModal } from './WhatsAppWarningModal';
import { YouTubeChannelsModal } from './YouTubeChannelsModal';

export const Footer: React.FC = () => {
  const { config, whatsappGroups, youtubeChannels, adminSession } = usePortal();
  const { settings } = config;
  const [waModalOpen, setWaModalOpen] = useState(false);
  const [selectedGroupId, setSelectedGroupId] = useState<string | undefined>(undefined);
  const [ytModalOpen, setYtModalOpen] = useState(false);

  const openGroupModal = (groupId?: string) => {
    setSelectedGroupId(groupId);
    setWaModalOpen(true);
  };

  return (
    <>
      <footer className="mt-20 border-t border-[#00f0ff]/25 bg-[#05040b] text-slate-400">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
          <div className="grid gap-8 md:grid-cols-3">
            {/* Brand & Navigation */}
            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <Gamepad2 className="h-6 w-6 text-[#00f0ff]" />
                <span className="font-display text-base font-extrabold tracking-wider text-white">
                  {settings.siteName}
                </span>
              </div>
              <p className="text-sm leading-relaxed text-slate-400">
                {settings.tagline}
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <Link
                  to="/fazer-pedido"
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#00f0ff]/40 bg-[#00f0ff]/10 px-2.5 py-1.5 font-mono-code text-xs text-[#00f0ff] transition hover:bg-[#00f0ff]/20"
                >
                  <ClipboardList className="h-3.5 w-3.5" />
                  Fazer Pedido
                </Link>
                <Link
                  to="/fila"
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#9d4edd]/50 bg-[#9d4edd]/10 px-2.5 py-1.5 font-mono-code text-xs text-[#d8b4fe] transition hover:bg-[#9d4edd]/20"
                >
                  <ListOrdered className="h-3.5 w-3.5" />
                  Fila de Pedidos
                </Link>
                <Link
                  to="/patcher"
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#ff2a85]/45 bg-[#ff2a85]/10 px-2.5 py-1.5 font-mono-code text-xs text-[#ff8dc0] transition hover:bg-[#ff2a85]/20"
                >
                  <Wrench className="h-3.5 w-3.5" />
                  Aplicar Patch
                </Link>
                <Link
                  to="/termos"
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-[#141030] px-2.5 py-1.5 font-mono-code text-xs text-slate-300 transition hover:border-[#00f0ff]"
                >
                  <FileText className="h-3.5 w-3.5" />
                  Termos & Privacidade
                </Link>
              </div>
            </div>

            {/* WhatsApp Community Groups */}
            <div
              id="rodape-grupos"
              className="rounded-xl border border-[#39ff14]/35 bg-[#39ff14]/5 p-5 shadow-[0_0_24px_rgba(57,255,20,0.08)]"
            >
              <div className="flex items-center gap-2 font-mono-code text-xs font-semibold tracking-wider text-[#39ff14] uppercase">
                <MessageCircle className="h-4 w-4" />
                {settings.whatsappRoleLabel}
              </div>

              {whatsappGroups.length > 0 ? (
                <div className="mt-2.5 space-y-2.5">
                  {whatsappGroups.map((group) => (
                    <div
                      key={group.id}
                      className="rounded-lg border border-[#39ff14]/25 bg-[#07060f]/75 p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-display text-sm font-bold text-white">
                          {group.name}
                        </p>
                        <button
                          type="button"
                          onClick={() => openGroupModal(group.id)}
                          className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded border border-[#39ff14]/60 bg-[#39ff14]/15 px-2.5 py-1 font-display text-[11px] font-bold text-[#39ff14] transition hover:bg-[#39ff14]/25 hover:text-white"
                        >
                          <MessageCircle className="h-3 w-3" />
                          Entrar
                        </button>
                      </div>
                      {group.description && (
                        <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
                          {group.description}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-xs text-slate-300">
                  Comunidade de colecionismo e fãs de Retrogames, consoles físicos e emuladores.
                </p>
              )}

              {whatsappGroups.length > 1 && (
                <button
                  type="button"
                  onClick={() => openGroupModal()}
                  className="mt-3 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-md border border-[#39ff14]/60 bg-[#39ff14]/15 px-3.5 py-2 font-display text-xs font-bold text-[#39ff14] transition hover:bg-[#39ff14]/25 hover:text-white"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  Escolher Grupo para Entrar
                </button>
              )}
            </div>

            {/* Quick Links */}
            <div className="flex flex-col justify-between gap-4 md:items-end">
              <div className="flex flex-wrap items-center gap-3 md:justify-end">
                {settings.githubUsername && (
                  <a
                    href={`https://github.com/${settings.githubUsername}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-md border border-slate-700 bg-[#141030] px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-[#00f0ff] hover:text-[#00f0ff]"
                  >
                    <Github className="h-4 w-4" />
                    GitHub @{settings.githubUsername}
                  </a>
                )}

                {youtubeChannels.length === 1 && (
                  <a
                    href={youtubeChannels[0].url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-md border border-slate-700 bg-[#141030] px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-[#ff2a85] hover:text-[#ff2a85]"
                  >
                    <Youtube className="h-4 w-4 text-[#ff2a85]" />
                    {youtubeChannels[0].name || 'YouTube'}
                  </a>
                )}

                {youtubeChannels.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setYtModalOpen(true)}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-[#ff2a85]/45 bg-[#ff2a85]/10 px-3 py-2 text-xs font-medium text-[#ff99c8] transition hover:border-[#ff2a85] hover:text-white"
                  >
                    <Youtube className="h-4 w-4 text-[#ff2a85]" />
                    Canais YouTube ({youtubeChannels.length})
                  </button>
                )}

                <Link
                  to="/admin"
                  className={`inline-flex items-center gap-2 rounded-md px-3 py-2 text-xs font-medium transition ${
                    adminSession
                      ? 'border border-[#39ff14]/60 bg-[#39ff14]/15 text-[#39ff14] shadow-[0_0_12px_rgba(57,255,20,0.22)] hover:bg-[#39ff14]/25'
                      : 'border border-[#ff2a85]/40 bg-[#ff2a85]/10 text-[#ff99c8] hover:border-[#ff2a85] hover:text-white'
                  }`}
                >
                  {adminSession ? (
                    <>
                      <ShieldCheck className="h-3.5 w-3.5" />
                      ADM Ativo
                    </>
                  ) : (
                    <>
                      <Lock className="h-3.5 w-3.5" />
                      Painel ADM
                    </>
                  )}
                </Link>
              </div>
              <p className="font-mono-code text-xs text-slate-500">
                Publicado via GitHub Actions • © {new Date().getFullYear()} {settings.siteName}
              </p>
            </div>
          </div>

          {/* Aviso obrigatório de propriedade intelectual */}
          <div className="mt-8 rounded-xl border border-[#00f0ff]/30 bg-[#0d0a1f]/90 px-4 py-3 text-center">
            <p className="font-body text-xs font-semibold tracking-wide text-slate-100 sm:text-sm">
              Todos os jogos, nomes e marcas citados pertencem aos seus respectivos proprietários.
            </p>
          </div>
        </div>
      </footer>

      <WhatsAppWarningModal
        open={waModalOpen}
        groups={whatsappGroups}
        initialGroupId={selectedGroupId}
        onClose={() => setWaModalOpen(false)}
      />

      <YouTubeChannelsModal
        open={ytModalOpen}
        channels={youtubeChannels}
        onClose={() => setYtModalOpen(false)}
      />
    </>
  );
};
