import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  Download,
  ExternalLink,
  FileCode2,
  GitCommit,
  GitFork,
  Github,
  AlertCircle,
  Loader2,
  Package,
  Scale,
  Settings,
  Star,
  Wrench,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import type { GitHubCommit, GitHubRelease, GitHubRepoData } from '../types/portal';
import {
  fetchRepoCommits,
  fetchRepoDetails,
  fetchRepoReadme,
  fetchRepoReleases,
} from '../utils/githubApi';
import { getDemoRepoData } from '../utils/demoData';
import { resolveAssetUrl } from '../utils/assetUrl';
import { YouTubeEmbed } from '../components/YouTubeEmbed';
import { MarkdownRenderer } from '../components/MarkdownRenderer';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

function formatDatePtBr(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

export const ProjectPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { config, loading: portalLoading, adminSession } = usePortal();

  const project = useMemo(
    () => config.projects.find((p) => p.id === id),
    [config.projects, id],
  );

  const [repo, setRepo] = useState<GitHubRepoData | null>(null);
  const [releases, setReleases] = useState<GitHubRelease[]>([]);
  const [commits, setCommits] = useState<GitHubCommit[]>([]);
  const [readme, setReadme] = useState('');
  const [ghLoading, setGhLoading] = useState(false);
  const [ghError, setGhError] = useState<string | null>(null);

  useEffect(() => {
    if (!project) return;

    if (project.isDemo) {
      const demo = getDemoRepoData(project);
      setRepo(demo.repo);
      setReleases(demo.releases);
      setCommits(demo.commits);
      setReadme(demo.readme);
      setGhError(null);
      setGhLoading(false);
      return;
    }

    let cancelled = false;
    setGhLoading(true);
    setGhError(null);

    const token = adminSession?.mode === 'github' ? adminSession.token : undefined;

    (async () => {
      try {
        const repoData = await fetchRepoDetails(
          project.repoOwner,
          project.repoName,
          token,
        );
        if (cancelled) return;
        setRepo(repoData);

        const [rels, coms, md] = await Promise.all([
          fetchRepoReleases(project.repoOwner, project.repoName, token).catch(() => []),
          fetchRepoCommits(project.repoOwner, project.repoName, token).catch(() => []),
          fetchRepoReadme(
            project.repoOwner,
            project.repoName,
            repoData.default_branch,
            token,
          ).catch(() => ''),
        ]);

        if (cancelled) return;
        setReleases(rels);
        setCommits(coms);
        setReadme(md);
      } catch (err) {
        if (!cancelled) {
          setGhError(
            err instanceof Error
              ? err.message
              : 'Erro ao consultar dados do repositório no GitHub.',
          );
        }
      } finally {
        if (!cancelled) setGhLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [project, adminSession]);

  if (portalLoading) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-5xl items-center justify-center px-4">
        <div className="flex items-center gap-3 font-display text-sm text-[#00f0ff]">
          <Loader2 className="h-5 w-5 animate-spin" />
          Carregando dados da tradução...
        </div>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <div className="cyber-panel rounded-2xl p-10">
          <p className="font-pixel text-sm text-[#ff2a85]">ERROR 404 // ROM NOT FOUND</p>
          <h1 className="mt-4 font-display text-2xl font-bold text-white">
            Projeto de tradução não encontrado
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            Este projeto pode ter sido removido ou teve seu identificador alterado no Painel ADM.
          </p>
          <Link
            to="/"
            className="neon-btn-cyan mt-6 inline-flex items-center gap-2 rounded-lg px-5 py-2.5 font-display text-xs font-bold uppercase"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar ao Portal
          </Link>
        </div>
      </div>
    );
  }

  const clampedProgress = Math.max(0, Math.min(100, project.progress));
  const githubRepoUrl =
    repo?.html_url || `https://github.com/${project.repoOwner}/${project.repoName}`;

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      {/* Top Breadcrumb */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-2 font-display text-xs font-semibold tracking-wider text-[#00f0ff] uppercase transition hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar ao Catálogo
        </Link>

        <div className="flex flex-wrap items-center gap-3">
          {!project.isDemo && (
            <Link
              to={`/patcher?projeto=${project.id}`}
              className="neon-btn-pink inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 font-display text-xs font-bold uppercase"
            >
              <Wrench className="h-3.5 w-3.5" />
              Aplicar Patch no Navegador
            </Link>
          )}
          {adminSession && (
            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#ff2a85]/50 bg-[#ff2a85]/15 px-3 py-1.5 font-display text-xs font-bold text-[#ff8dc0] transition hover:bg-[#ff2a85]/25 hover:text-white"
            >
              <Settings className="h-3.5 w-3.5" />
              Editar no ADM
            </Link>
          )}
          <a
            href={githubRepoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="neon-btn-cyan inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 font-display text-xs font-bold uppercase"
          >
            <Github className="h-4 w-4" />
            Abrir no GitHub
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>

      {project.isDemo && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#ffe600]/45 bg-[#ffe600]/10 px-4 py-3 text-xs text-[#ffe600]">
          <span>
            <strong>Projeto de Exemplo:</strong> Este item demonstra o layout completo da página. Conecte seus repositórios reais do GitHub no Painel ADM.
          </span>
          <Link to="/admin" className="underline underline-offset-2 hover:text-white">
            Configurar no Painel ADM →
          </Link>
        </div>
      )}

      {/* Hero Header Card */}
      <section className="cyber-panel overflow-hidden rounded-2xl">
        <div className="grid gap-6 lg:grid-cols-5">
          <div className="relative aspect-video lg:col-span-2 lg:aspect-auto lg:min-h-[260px]">
            {project.coverImageUrl ? (
              <img
                src={resolveAssetUrl(project.coverImageUrl)}
                alt={project.displayName}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="cyber-grid-bg flex h-full w-full items-center justify-center bg-[#120c28] p-6">
                <span className="font-pixel text-sm text-[#00f0ff]">{project.platform}</span>
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#0a0717] via-transparent to-transparent lg:bg-gradient-to-r lg:from-transparent lg:to-[#0a0717]/80" />
          </div>

          <div className="flex flex-col justify-center p-6 lg:col-span-3 lg:p-8">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="rounded border border-[#00f0ff]/60 bg-[#00f0ff]/15 px-2.5 py-1 font-pixel text-[10px] text-[#00f0ff]">
                {project.platform}
              </span>
              <span className="rounded-full border border-[#ff2a85]/60 bg-[#ff2a85]/15 px-3 py-0.5 text-xs font-semibold text-[#ff8dc0]">
                {project.status}
              </span>
              <span className="font-mono-code text-xs text-slate-400">
                {project.repoOwner}/{project.repoName}
              </span>
            </div>

            <h1 className="mt-4 font-display text-2xl font-black tracking-wide text-white sm:text-4xl">
              {project.displayName}
            </h1>

            <p className="mt-3 text-sm leading-relaxed text-slate-300 sm:text-base">
              {project.customSummary ||
                repo?.description ||
                'Repositório oficial sincronizado com o GitHub.'}
            </p>

            {/* Progresso */}
            <div className="mt-5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono-code text-slate-400 uppercase">
                  Progresso da Tradução
                </span>
                <span className="font-mono-code font-bold text-[#39ff14]">
                  {clampedProgress}%
                </span>
              </div>
              <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#00f0ff] via-[#9d4edd] to-[#39ff14] shadow-[0_0_14px_rgba(0,240,255,0.65)]"
                  style={{ width: `${clampedProgress}%` }}
                />
              </div>
            </div>

            {/* Tags */}
            {(project.tags.length > 0 || (repo?.topics && repo.topics.length > 0)) && (
              <div className="mt-5 flex flex-wrap gap-2">
                {project.tags.map((t) => (
                  <span
                    key={t}
                    className="rounded border border-[#00f0ff]/30 bg-[#07060f] px-2.5 py-1 font-mono-code text-[11px] text-[#7df9ff]"
                  >
                    #{t}
                  </span>
                ))}
                {repo?.topics?.slice(0, 5).map((topic) => (
                  <span
                    key={topic}
                    className="rounded border border-slate-700 bg-[#07060f] px-2.5 py-1 font-mono-code text-[11px] text-slate-400"
                  >
                    {topic}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Player YouTube */}
      <section className="mt-8">
        <YouTubeEmbed youtubeUrl={project.youtubeUrl} title={project.displayName} />
      </section>

      {/* GitHub Telemetry Bar */}
      {ghLoading ? (
        <div className="cyber-panel mt-8 flex items-center justify-center gap-3 rounded-2xl p-8 text-sm text-[#00f0ff]">
          <Loader2 className="h-5 w-5 animate-spin" />
          Sincronizando metadados, releases e README direto do GitHub...
        </div>
      ) : ghError ? (
        <div className="mt-8 flex items-start gap-3 rounded-2xl border border-[#ff2a85]/50 bg-[#ff2a85]/10 p-5 text-sm text-[#ffc2dc]">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#ff2a85]" />
          <div>
            <p className="font-display font-bold text-white">
              Não foi possível carregar os dados em tempo real do GitHub
            </p>
            <p className="mt-1 text-xs text-slate-300">{ghError}</p>
          </div>
        </div>
      ) : repo ? (
        <>
          <section className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
            <div className="cyber-panel rounded-xl p-4">
              <div className="flex items-center gap-2 font-mono-code text-xs text-slate-400">
                <Star className="h-4 w-4 text-[#ffe600]" />
                Stars
              </div>
              <p className="mt-1.5 font-display text-xl font-bold text-white">
                {repo.stargazers_count}
              </p>
            </div>
            <div className="cyber-panel rounded-xl p-4">
              <div className="flex items-center gap-2 font-mono-code text-xs text-slate-400">
                <GitFork className="h-4 w-4 text-[#00f0ff]" />
                Forks
              </div>
              <p className="mt-1.5 font-display text-xl font-bold text-white">
                {repo.forks_count}
              </p>
            </div>
            <div className="cyber-panel rounded-xl p-4">
              <div className="flex items-center gap-2 font-mono-code text-xs text-slate-400">
                <FileCode2 className="h-4 w-4 text-[#ff2a85]" />
                Linguagem
              </div>
              <p className="mt-1.5 truncate font-display text-base font-bold text-white">
                {repo.language || 'ROM Hacking'}
              </p>
            </div>
            <div className="cyber-panel rounded-xl p-4">
              <div className="flex items-center gap-2 font-mono-code text-xs text-slate-400">
                <Scale className="h-4 w-4 text-[#39ff14]" />
                Licença
              </div>
              <p className="mt-1.5 truncate font-display text-base font-bold text-white">
                {repo.license?.spdx_id || 'N/D'}
              </p>
            </div>
            <div className="cyber-panel col-span-2 rounded-xl p-4 sm:col-span-4 lg:col-span-1">
              <div className="flex items-center gap-2 font-mono-code text-xs text-slate-400">
                <Calendar className="h-4 w-4 text-[#9d4edd]" />
                Atualizado
              </div>
              <p className="mt-1.5 font-display text-base font-bold text-white">
                {formatDatePtBr(repo.pushed_at || repo.updated_at)}
              </p>
            </div>
          </section>

          {/* Releases & Commits + README */}
          <div className="mt-8 grid gap-8 lg:grid-cols-3">
            {/* README column */}
            <section className="cyber-panel rounded-2xl p-6 lg:col-span-2 sm:p-8">
              <div className="mb-5 flex items-center justify-between border-b border-[#00f0ff]/20 pb-3">
                <h2 className="font-display text-lg font-bold tracking-wider text-white uppercase">
                  Documentação (README.md)
                </h2>
                <span className="font-mono-code text-xs text-[#00f0ff]">
                  branch: {repo.default_branch}
                </span>
              </div>
              {readme ? (
                <MarkdownRenderer markdown={readme} />
              ) : (
                <p className="text-sm text-slate-400">
                  Este repositório ainda não possui um arquivo README.md.
                </p>
              )}
            </section>

            {/* Sidebar: Releases + Commits */}
            <aside className="space-y-6">
              {/* Releases */}
              <div className="cyber-panel rounded-2xl p-5">
                <div className="mb-4 flex items-center gap-2 border-b border-[#00f0ff]/20 pb-3">
                  <Package className="h-5 w-5 text-[#39ff14]" />
                  <h2 className="font-display text-base font-bold tracking-wider text-white uppercase">
                    Releases & Patches
                  </h2>
                </div>

                {releases.length === 0 ? (
                  <p className="text-xs leading-relaxed text-slate-400">
                    Nenhuma release publicada no GitHub até o momento. Confira o repositório para baixar arquivos diretamente.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {releases.map((rel) => (
                      <div
                        key={rel.id}
                        className="rounded-xl border border-[#00f0ff]/20 bg-[#07060f]/80 p-3.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <a
                            href={rel.html_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-mono-code text-xs font-bold text-[#00f0ff] hover:underline"
                          >
                            {rel.tag_name}
                          </a>
                          <span className="font-mono-code text-[11px] text-slate-500">
                            {formatDatePtBr(rel.published_at)}
                          </span>
                        </div>
                        {rel.name && (
                          <p className="mt-1 text-xs font-semibold text-white">
                            {rel.name}
                          </p>
                        )}
                        {rel.assets.length > 0 && (
                          <div className="mt-3 space-y-2">
                            {rel.assets.map((asset) => (
                              <a
                                key={asset.id}
                                href={asset.browser_download_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center justify-between gap-2 rounded-lg border border-[#39ff14]/40 bg-[#39ff14]/10 px-3 py-2 text-xs text-[#d6ffd0] transition hover:bg-[#39ff14]/20"
                              >
                                <span className="flex min-w-0 items-center gap-2">
                                  <Download className="h-3.5 w-3.5 shrink-0 text-[#39ff14]" />
                                  <span className="truncate font-mono-code">
                                    {asset.name}
                                  </span>
                                </span>
                                <span className="shrink-0 font-mono-code text-[10px] text-[#39ff14]">
                                  {formatBytes(asset.size)}
                                </span>
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Últimos Commits */}
              <div className="cyber-panel rounded-2xl p-5">
                <div className="mb-4 flex items-center gap-2 border-b border-[#00f0ff]/20 pb-3">
                  <GitCommit className="h-5 w-5 text-[#ff2a85]" />
                  <h2 className="font-display text-base font-bold tracking-wider text-white uppercase">
                    Últimos Commits
                  </h2>
                </div>

                {commits.length === 0 ? (
                  <p className="text-xs text-slate-400">Sem histórico recente disponível.</p>
                ) : (
                  <ul className="space-y-3">
                    {commits.map((c) => (
                      <li
                        key={c.sha}
                        className="rounded-lg border border-slate-800 bg-[#07060f]/75 p-3"
                      >
                        <a
                          href={c.html_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="line-clamp-2 text-xs font-medium text-slate-200 hover:text-[#00f0ff]"
                        >
                          {c.commit.message.split('\n')[0]}
                        </a>
                        <div className="mt-1.5 flex items-center justify-between font-mono-code text-[10px] text-slate-500">
                          <span>{c.sha.slice(0, 7)}</span>
                          <span>{formatDatePtBr(c.commit.author.date)}</span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </aside>
          </div>
        </>
      ) : null}
    </main>
  );
};
