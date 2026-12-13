import React from 'react';
import { ExternalLink, X, Youtube } from 'lucide-react';
import type { YouTubeChannelEntry } from '../types/portal';

interface YouTubeChannelsModalProps {
  open: boolean;
  channels: YouTubeChannelEntry[];
  onClose: () => void;
}

export const YouTubeChannelsModal: React.FC<YouTubeChannelsModalProps> = ({
  open,
  channels,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="youtube-channels-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
    >
      <div className="cyber-panel relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border-[#ff2a85]/60 p-6 shadow-[0_0_40px_rgba(255,42,133,0.22)] sm:p-7">
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar canais do YouTube"
          className="absolute top-4 right-4 cursor-pointer rounded-lg border border-slate-700 bg-[#07060f] p-1.5 text-slate-400 transition hover:border-[#ff2a85] hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#ff2a85]/60 bg-[#ff2a85]/15 text-[#ff2a85]">
            <Youtube className="h-6 w-6" />
          </div>
          <div>
            <span className="font-mono-code text-[11px] font-semibold tracking-wider text-[#ff8dc0] uppercase">
              YouTube Oficial
            </span>
            <h2
              id="youtube-channels-title"
              className="font-display text-lg font-black text-white"
            >
              Escolha o Canal para Acessar
            </h2>
          </div>
        </div>

        <div className="mt-5 space-y-3">
          {channels.map((channel) => (
            <a
              key={channel.id}
              href={channel.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onClose}
              className="flex items-center justify-between gap-3 rounded-xl border border-[#ff2a85]/35 bg-[#07060f]/90 p-4 transition hover:border-[#ff2a85] hover:bg-[#ff2a85]/10"
            >
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-white">
                  {channel.name || 'Canal YouTube'}
                </p>
                {channel.description && (
                  <p className="mt-1 text-xs text-slate-300">
                    {channel.description}
                  </p>
                )}
              </div>
              <span className="neon-btn-pink inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 font-display text-[11px] font-bold uppercase">
                Abrir
                <ExternalLink className="h-3.5 w-3.5" />
              </span>
            </a>
          ))}
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xl border border-slate-700 bg-[#07060f] px-4 py-2 font-display text-xs font-bold text-slate-300 uppercase hover:border-slate-500 hover:text-white"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
