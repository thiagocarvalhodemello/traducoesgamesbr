import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Github, Youtube, Sparkles } from 'lucide-react';
import type { ProjectEntry } from '../types/portal';
import { resolveAssetUrl } from '../utils/assetUrl';
import { extractYouTubeId } from '../utils/youtube';

interface ProjectCardProps {
  project: ProjectEntry;
}

function getStatusClasses(status: ProjectEntry['status']): string {
  switch (status) {
    case '100% Concluído':
      return 'border-[#39ff14]/60 bg-[#39ff14]/15 text-[#39ff14]';
    case 'Em Revisão':
      return 'border-[#ffe600]/60 bg-[#ffe600]/15 text-[#ffe600]';
    case 'Beta Aberto':
      return 'border-[#00f0ff]/60 bg-[#00f0ff]/15 text-[#00f0ff]';
    case 'Em Progresso':
      return 'border-[#ff2a85]/60 bg-[#ff2a85]/15 text-[#ff8dc0]';
    default:
      return 'border-slate-500/60 bg-slate-700/25 text-slate-300';
  }
}

export const ProjectCard: React.FC<ProjectCardProps> = ({ project }) => {
  const hasVideo = Boolean(extractYouTubeId(project.youtubeUrl));
  const clampedProgress = Math.max(0, Math.min(100, project.progress));

  return (
    <article className="cyber-card group flex flex-col overflow-hidden">
      {/* Cover media */}
      <div className="relative aspect-[16/9] w-full overflow-hidden border-b border-[#00f0ff]/20 bg-[#090716]">
        {project.coverImageUrl ? (
          <img
            src={resolveAssetUrl(project.coverImageUrl)}
            alt={project.displayName}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="cyber-grid-bg flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#160b2e] via-[#0d0a1f] to-[#081b2e] p-4 text-center">
            <span className="font-pixel text-xs text-[#00f0ff]">{project.platform}</span>
            <span className="mt-2 font-display text-lg font-bold text-white">
              {project.displayName}
            </span>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0d0a1f] via-transparent to-transparent opacity-80" />

        {/* Platform + Demo badge */}
        <div className="absolute top-3 left-3 flex flex-wrap items-center gap-2">
          <span className="rounded border border-[#00f0ff]/70 bg-[#07060f]/85 px-2.5 py-1 font-pixel text-[9px] text-[#00f0ff] backdrop-blur">
            {project.platform}
          </span>
          {project.isDemo && (
            <span className="rounded border border-[#ffe600]/60 bg-[#07060f]/85 px-2 py-0.5 font-mono-code text-[10px] font-semibold text-[#ffe600]">
              EXEMPLO
            </span>
          )}
        </div>

        {/* YouTube / Featured indicators */}
        <div className="absolute top-3 right-3 flex items-center gap-1.5">
          {project.featured && (
            <span
              title="Projeto em destaque"
              className="inline-flex items-center gap-1 rounded border border-[#ffe600]/60 bg-[#07060f]/85 px-2 py-1 text-[10px] font-bold text-[#ffe600]"
            >
              <Sparkles className="h-3 w-3" />
            </span>
          )}
          {hasVideo && (
            <span
              title="Possui vídeo de demonstração no YouTube"
              className="inline-flex items-center gap-1 rounded border border-[#ff2a85]/70 bg-[#07060f]/85 px-2 py-1 font-mono-code text-[10px] font-semibold text-[#ff2a85]"
            >
              <Youtube className="h-3.5 w-3.5" />
              VÍDEO
            </span>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getStatusClasses(project.status)}`}
          >
            {project.status}
          </span>
          <span className="font-mono-code text-xs font-semibold text-[#00f0ff]">
            {clampedProgress}%
          </span>
        </div>

        {/* Neon progress bar */}
        <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800/90">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#00f0ff] via-[#9d4edd] to-[#ff2a85] shadow-[0_0_10px_rgba(0,240,255,0.65)] transition-all duration-500"
            style={{ width: `${clampedProgress}%` }}
          />
        </div>

        <h3 className="mt-3.5 font-display text-lg font-bold tracking-wide text-white transition group-hover:text-[#00f0ff]">
          {project.displayName}
        </h3>

        <div className="mt-1 flex items-center gap-1.5 font-mono-code text-xs text-slate-400">
          <Github className="h-3.5 w-3.5 text-[#9d4edd]" />
          <span className="truncate">
            {project.repoOwner}/{project.repoName}
          </span>
        </div>

        <p className="mt-3 line-clamp-3 flex-1 text-sm leading-relaxed text-slate-300">
          {project.customSummary || 'Projeto de tradução conectado diretamente ao GitHub.'}
        </p>

        {project.tags.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {project.tags.slice(0, 4).map((tag) => (
              <span
                key={tag}
                className="rounded border border-slate-700/80 bg-[#07060f]/75 px-2 py-0.5 font-mono-code text-[10px] text-slate-300"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}

        <Link
          to={`/projeto/${project.id}`}
          className="neon-btn-cyan mt-5 inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 font-display text-xs font-bold tracking-wider uppercase"
        >
          Ver Projeto & Tradução
          <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
        </Link>
      </div>
    </article>
  );
};
