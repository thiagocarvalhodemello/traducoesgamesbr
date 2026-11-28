import React from 'react';
import { Tv, Youtube } from 'lucide-react';
import { getYouTubeEmbedUrl } from '../utils/youtube';

interface YouTubeEmbedProps {
  youtubeUrl: string;
  title: string;
}

export const YouTubeEmbed: React.FC<YouTubeEmbedProps> = ({ youtubeUrl, title }) => {
  const embedUrl = getYouTubeEmbedUrl(youtubeUrl);

  return (
    <div className="overflow-hidden rounded-2xl border border-[#ff2a85]/45 bg-[#0a0717] shadow-[0_0_32px_rgba(255,42,133,0.16)]">
      <div className="flex items-center justify-between border-b border-[#ff2a85]/25 bg-[#120c28] px-4 py-2.5">
        <div className="flex items-center gap-2">
          <Youtube className="h-4 w-4 text-[#ff2a85]" />
          <span className="font-mono-code text-xs font-semibold tracking-wider text-slate-200 uppercase">
            Demonstração da Tradução // YouTube
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#ff2a85]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#ffe600]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#39ff14]" />
        </div>
      </div>

      {embedUrl ? (
        <div className="relative aspect-video w-full bg-black">
          <iframe
            src={embedUrl}
            title={`Vídeo da tradução: ${title}`}
            className="h-full w-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            loading="lazy"
          />
        </div>
      ) : (
        <div className="cyber-grid-bg flex aspect-video w-full flex-col items-center justify-center p-6 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full border border-[#00f0ff]/40 bg-[#141030] text-[#00f0ff]">
            <Tv className="h-7 w-7" />
          </div>
          <p className="mt-4 font-display text-sm font-bold text-white sm:text-base">
            Nenhum vídeo do YouTube configurado para este projeto ainda
          </p>
          <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-400">
            Acesse o <span className="text-[#ff8dc0]">Painel ADM</span>, edite este projeto e cole a URL do vídeo do YouTube para exibir o gameplay da tradução aqui.
          </p>
        </div>
      )}
    </div>
  );
};
