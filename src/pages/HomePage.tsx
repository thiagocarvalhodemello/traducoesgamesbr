import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Gamepad2,
  Github,
  MessageCircle,
  Search,
  Sparkles,
  Trophy,
  Cpu,
  Youtube,
  Filter,
  ClipboardList,
  ListOrdered,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { NewsCarousel } from '../components/NewsCarousel';
import { ProjectCard } from '../components/ProjectCard';
import { WhatsAppWarningModal } from '../components/WhatsAppWarningModal';
import { YouTubeChannelsModal } from '../components/YouTubeChannelsModal';

export const HomePage: React.FC = () => {
  const { config, whatsappGroups, youtubeChannels, loading } = usePortal();
  const [search, setSearch] = useState('');
  const [platformFilter, setPlatformFilter] = useState('Todas');
  const [statusFilter, setStatusFilter] = useState('Todos');
  const [waModalOpen, setWaModalOpen] = useState(false);
  const [ytModalOpen, setYtModalOpen] = useState(false);

  const visibleProjects = useMemo(() => {
    return [...config.projects]
      .filter((p) => p.visible)
      .sort((a, b) => {
        if (a.featured !== b.featured) return a.featured ? -1 : 1;
        return a.order - b.order;
      });
  }, [config.projects]);

  const platforms = useMemo(() => {
    const set = new Set<string>(['Todas']);
    visibleProjects.forEach((p) => {
      if (p.platform) set.add(p.platform);
    });
    return Array.from(set);
  }, [visibleProjects]);

  const statuses = useMemo(() => {
    const set = new Set<string>(['Todos']);
    visibleProjects.forEach((p) => {
      if (p.status) set.add(p.status);
    });
    return Array.from(set);
  }, [visibleProjects]);

  const filteredProjects = useMemo(() => {
    const query = search.trim().toLowerCase();
    return visibleProjects.filter((p) => {
      if (platformFilter !== 'Todas' && p.platform !== platformFilter) return false;
      if (statusFilter !== 'Todos' && p.status !== statusFilter) return false;
      if (!query) return true;
      return (
        p.displayName.toLowerCase().includes(query) ||
        p.repoName.toLowerCase().includes(query) ||
        p.platform.toLowerCase().includes(query) ||
        p.customSummary.toLowerCase().includes(query) ||
        p.tags.some((t) => t.toLowerCase().includes(query))
      );
    });
  }, [visibleProjects, platformFilter, statusFilter, search]);

  const completedCount = useMemo(
    () => visibleProjects.filter((p) => p.progress >= 100 || p.status === '100% Concluído').length,
    [visibleProjects],
  );

  const uniquePlatformsCount = Math.max(0, platforms.length - 1);

  return (
    <main className="relative overflow-hidden">
      {/* Hero Synthwave */}
      <section className="relative border-b border-[#00f0ff]/20 bg-gradient-to-b from-[#0d0724] via-[#07060f] to-[#07060f]">
        <div className="cyber-grid-bg pointer-events-none absolute inset-0 opacity-60" />
        <div className="pointer-events-none absolute -top-24 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-[#ff2a85]/15 blur-[120px]" />

        <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20">
          <div className="flex flex-col items-start gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-3xl">
              <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-[#39ff14]/50 bg-[#39ff14]/10 px-3.5 py-1.5 shadow-[0_0_20px_rgba(57,255,20,0.18)]">
                <MessageCircle className="h-4 w-4 text-[#39ff14]" />
                <span className="font-mono-code text-xs font-semibold tracking-wider text-[#39ff14] uppercase">
                  {whatsappGroups.length > 0
                    ? `${config.settings.whatsappRoleLabel}: ${whatsappGroups.map((g) => g.name).join(' • ')}`
                    : config.settings.whatsappRoleLabel}
                </span>
              </div>

              <h1 className="mt-5 font-display text-3xl font-black tracking-wide text-white sm:text-5xl lg:text-6xl">
                <span className="bg-gradient-to-r from-[#00f0ff] via-white to-[#ff2a85] bg-clip-text text-transparent">
                  {config.settings.siteName}
                </span>
              </h1>

              <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
                {config.settings.heroDescription}
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={() =>
                    document.getElementById('projetos')?.scrollIntoView({ behavior: 'smooth' })
                  }
                  className="neon-btn-cyan inline-flex cursor-pointer items-center gap-2 rounded-xl px-5 py-3 font-display text-xs font-bold tracking-wider uppercase sm:text-sm"
                >
                  <Gamepad2 className="h-4 w-4" />
                  Explorar Traduções
                </button>

                <Link
                  to="/fazer-pedido"
                  className="neon-btn-pink inline-flex items-center gap-2 rounded-xl px-5 py-3 font-display text-xs font-bold tracking-wider uppercase sm:text-sm"
                >
                  <ClipboardList className="h-4 w-4" />
                  Fazer Pedido
                </Link>

                <Link
                  to="/fila"
                  className="inline-flex items-center gap-2 rounded-xl border border-[#9d4edd]/60 bg-[#9d4edd]/15 px-4 py-3 font-display text-xs font-bold tracking-wider text-[#e9d5ff] uppercase transition hover:bg-[#9d4edd]/30 sm:text-sm"
                >
                  <ListOrdered className="h-4 w-4" />
                  Fila de Pedidos
                </Link>

                <button
                  type="button"
                  onClick={() =>
                    document
                      .getElementById('rodape-grupos')
                      ?.scrollIntoView({ behavior: 'smooth' })
                  }
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#39ff14]/60 bg-[#39ff14]/12 px-5 py-3 font-display text-xs font-bold tracking-wider text-[#39ff14] uppercase transition hover:bg-[#39ff14]/25 hover:text-white sm:text-sm"
                >
                  <MessageCircle className="h-4 w-4" />
                  Entrar no grupo
                </button>

                {config.settings.githubUsername && (
                  <a
                    href={`https://github.com/${config.settings.githubUsername}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-[#141030]/80 px-4 py-3 font-display text-xs font-bold tracking-wider text-slate-200 uppercase transition hover:border-[#00f0ff] hover:text-[#00f0ff]"
                  >
                    <Github className="h-4 w-4" />
                    GitHub
                  </a>
                )}
              </div>
            </div>

            {/* HUD Stat Grid */}
            <div className="grid w-full grid-cols-3 gap-3 lg:w-auto lg:min-w-[360px]">
              <div className="cyber-panel rounded-xl p-4 text-center">
                <Sparkles className="mx-auto h-5 w-5 text-[#00f0ff]" />
                <div className="mt-2 font-display text-2xl font-black text-white">
                  {visibleProjects.length}
                </div>
                <div className="font-mono-code text-[11px] text-slate-400 uppercase">
                  Projetos
                </div>
              </div>
              <div className="cyber-panel rounded-xl p-4 text-center">
                <Trophy className="mx-auto h-5 w-5 text-[#39ff14]" />
                <div className="mt-2 font-display text-2xl font-black text-[#39ff14]">
                  {completedCount}
                </div>
                <div className="font-mono-code text-[11px] text-slate-400 uppercase">
                  100% PT-BR
                </div>
              </div>
              <div className="cyber-panel rounded-xl p-4 text-center">
                <Cpu className="mx-auto h-5 w-5 text-[#ff2a85]" />
                <div className="mt-2 font-display text-2xl font-black text-[#ff8dc0]">
                  {uniquePlatformsCount}
                </div>
                <div className="font-mono-code text-[11px] text-slate-400 uppercase">
                  Consoles
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Carrossel de Novidades */}
      <NewsCarousel
        slides={config.carousel}
        intervalSeconds={config.settings.carouselIntervalSeconds}
      />

      {/* Catálogo de Projetos do GitHub */}
      <section id="projetos" className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="flex flex-col gap-4 border-b border-[#00f0ff]/20 pb-6 md:flex-row md:items-end md:justify-between">
          <div>
            <span className="font-mono-code text-xs font-semibold tracking-widest text-[#ff2a85] uppercase">
              // REPOSITÓRIOS SINCRONIZADOS COM GITHUB
            </span>
            <h2 className="mt-1 font-display text-2xl font-extrabold tracking-wide text-white sm:text-3xl">
              Catálogo de Traduções PT-BR
            </h2>
          </div>

          <div className="relative w-full md:w-80">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#00f0ff]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar jogo, console ou tag..."
              className="w-full rounded-xl border border-[#00f0ff]/35 bg-[#0d0a1f] py-2.5 pr-4 pl-10 text-sm text-white placeholder-slate-500 outline-none transition focus:border-[#00f0ff] focus:shadow-[0_0_15px_rgba(0,240,255,0.25)]"
            />
          </div>
        </div>

        {/* Filters */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono-code text-xs text-slate-400">
              <Filter className="h-3.5 w-3.5 text-[#00f0ff]" />
              Console:
            </span>
            {platforms.map((platform) => (
              <button
                key={platform}
                type="button"
                onClick={() => setPlatformFilter(platform)}
                className={`cursor-pointer rounded-lg border px-3 py-1 font-mono-code text-xs transition ${
                  platformFilter === platform
                    ? 'border-[#00f0ff] bg-[#00f0ff]/20 text-[#00f0ff] shadow-[0_0_12px_rgba(0,240,255,0.3)]'
                    : 'border-slate-700 bg-[#0d0a1f] text-slate-300 hover:border-[#00f0ff]/50'
                }`}
              >
                {platform}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {statuses.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`cursor-pointer rounded-lg border px-3 py-1 font-mono-code text-xs transition ${
                  statusFilter === st
                    ? 'border-[#ff2a85] bg-[#ff2a85]/20 text-[#ff8dc0] shadow-[0_0_12px_rgba(255,42,133,0.3)]'
                    : 'border-slate-700 bg-[#0d0a1f] text-slate-400 hover:border-[#ff2a85]/50'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {/* Grid */}
        {loading ? (
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-96 animate-pulse rounded-2xl border border-[#00f0ff]/20 bg-[#0d0a1f]"
              />
            ))}
          </div>
        ) : filteredProjects.length === 0 ? (
          <div className="cyber-panel mt-10 rounded-2xl p-10 text-center">
            <Gamepad2 className="mx-auto h-10 w-10 text-[#00f0ff]" />
            <h3 className="mt-3 font-display text-lg font-bold text-white">
              Nenhuma tradução encontrada
            </h3>
            <p className="mt-1.5 text-sm text-slate-400">
              Ajuste os filtros ou adicione novos repositórios do GitHub pelo Painel ADM.
            </p>
            <Link
              to="/admin"
              className="neon-btn-pink mt-5 inline-flex items-center gap-2 rounded-lg px-4 py-2 font-display text-xs font-bold uppercase"
            >
              Gerenciar no Painel ADM
            </Link>
          </div>
        ) : (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredProjects.map((project) => (
              <ProjectCard key={project.id} project={project} />
            ))}
          </div>
        )}
      </section>

      {/* Seção Comunidade Retrogamer */}
      <section id="comunidade" className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="relative overflow-hidden rounded-2xl border border-[#39ff14]/45 bg-gradient-to-br from-[#061c14] via-[#0d0a1f] to-[#1f0824] p-7 shadow-[0_0_45px_rgba(57,255,20,0.12)] sm:p-10">
          <div className="cyber-grid-bg pointer-events-none absolute inset-0 opacity-30" />
          <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="max-w-2xl space-y-3">
              <div className="inline-flex items-center gap-2 rounded border border-[#39ff14]/60 bg-[#39ff14]/15 px-3 py-1 font-pixel text-[10px] text-[#39ff14]">
                <MessageCircle className="h-3.5 w-3.5" />
                {config.settings.whatsappRoleLabel}
              </div>
              <h2 className="font-display text-2xl font-black tracking-wide text-white sm:text-3xl">
                {whatsappGroups.length > 0
                  ? whatsappGroups.map((g) => g.name).join(' & ')
                  : config.settings.whatsappGroupName}
              </h2>
              <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
                Espaço oficial da galera que respira videogame clássico em Porto Alegre, no Rio Grande do Sul e em todo o Brasil.
                Troca de ideias sobre consoles retrô, colecionismo, CRT, flashcarts e emuladores com a comunidade do{' '}
                <span className="font-semibold text-[#00f0ff]">{config.settings.siteName}</span>.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              {whatsappGroups.some((g) => g.inviteUrl.trim()) ? (
                <button
                  type="button"
                  onClick={() => setWaModalOpen(true)}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#39ff14] bg-[#39ff14]/20 px-6 py-3.5 font-display text-xs font-bold tracking-wider text-white uppercase shadow-[0_0_24px_rgba(57,255,20,0.35)] transition hover:bg-[#39ff14]/35"
                >
                  <MessageCircle className="h-4 w-4 text-[#39ff14]" />
                  Entrar no grupo
                </button>
              ) : (
                <Link
                  to="/admin"
                  className="inline-flex items-center gap-2 rounded-xl border border-[#39ff14]/60 bg-[#39ff14]/15 px-5 py-3 font-display text-xs font-bold tracking-wider text-[#39ff14] uppercase transition hover:bg-[#39ff14]/25 hover:text-white"
                >
                  <MessageCircle className="h-4 w-4" />
                  Configurar Links no Painel ADM
                </Link>
              )}

              {youtubeChannels.length === 1 && (
                <a
                  href={youtubeChannels[0].url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="neon-btn-pink inline-flex items-center gap-2 rounded-xl px-5 py-3 font-display text-xs font-bold tracking-wider uppercase"
                >
                  <Youtube className="h-4 w-4" />
                  {youtubeChannels[0].name || 'Canal YouTube'}
                </a>
              )}

              {youtubeChannels.length > 1 && (
                <button
                  type="button"
                  onClick={() => setYtModalOpen(true)}
                  className="neon-btn-pink inline-flex cursor-pointer items-center gap-2 rounded-xl px-5 py-3 font-display text-xs font-bold tracking-wider uppercase"
                >
                  <Youtube className="h-4 w-4" />
                  Canais YouTube ({youtubeChannels.length})
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      <WhatsAppWarningModal
        open={waModalOpen}
        groups={whatsappGroups}
        onClose={() => setWaModalOpen(false)}
      />

      <YouTubeChannelsModal
        open={ytModalOpen}
        channels={youtubeChannels}
        onClose={() => setYtModalOpen(false)}
      />
    </main>
  );
};
