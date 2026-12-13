import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FolderGit2,
  Github,
  Image as ImageIcon,
  KeyRound,
  ListOrdered,
  Loader2,
  LogOut,
  MessageCircle,
  Plus,
  QrCode,
  Save,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Youtube,
  AlertTriangle,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import type {
  CarouselSlide,
  GitHubRepoData,
  PortalConfig,
  ProjectEntry,
  TranslationStatus,
  WhatsAppGroupEntry,
  YouTubeChannelEntry,
} from '../types/portal';
import {
  commitPortalConfig,
  fetchUserRepos,
} from '../utils/githubApi';
import { resolveAssetUrl } from '../utils/assetUrl';
import { extractYouTubeId } from '../utils/youtube';
import { YouTubeEmbed } from '../components/YouTubeEmbed';
import { AdminRequestsTab } from '../components/admin/AdminRequestsTab';
import { AdminPixTab } from '../components/admin/AdminPixTab';

type AdminTab = 'projects' | 'carousel' | 'requests' | 'pix' | 'settings' | 'publish';

const PLATFORM_PRESETS = [
  'SNES',
  'PS1',
  'PS2',
  'GBA',
  'Mega Drive',
  'Nintendo 64',
  'NES',
  'PSP',
  'Nintendo DS',
  'GameCube',
  'Dreamcast',
  'PC',
];

const STATUS_OPTIONS: TranslationStatus[] = [
  '100% Concluído',
  'Em Progresso',
  'Em Revisão',
  'Beta Aberto',
  'Planejado',
];

function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export const AdminPage: React.FC = () => {
  const {
    config,
    adminSession,
    saveLocalDraft,
    applyPublishedConfig,
    loginWithGitHub,
    loginLocalDemo,
    logout,
  } = usePortal();

  // Login state (sem dados pré-preenchidos expostos ao público)
  const [tokenInput, setTokenInput] = useState('');
  const [ownerInput, setOwnerInput] = useState('');
  const [repoInput, setRepoInput] = useState('');
  const [branchInput, setBranchInput] = useState('');
  const [rememberSession, setRememberSession] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Editable draft inside Admin
  const [draft, setDraft] = useState<PortalConfig>(config);
  const [hasUnsavedEdits, setHasUnsavedEdits] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTab>('projects');
  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'error';
    message: string;
    url?: string;
  } | null>(null);
  const [publishing, setPublishing] = useState(false);

  // GitHub Repo Discovery
  const [ghSearchUser, setGhSearchUser] = useState(
    config.settings.githubUsername || '',
  );
  const [ghRepos, setGhRepos] = useState<GitHubRepoData[]>([]);
  const [ghRepoFilter, setGhRepoFilter] = useState('');
  const [loadingRepos, setLoadingRepos] = useState(false);
  const [repoFetchError, setRepoFetchError] = useState<string | null>(null);

  // Manual repo add
  const [manualOwner, setManualOwner] = useState('');
  const [manualRepo, setManualRepo] = useState('');

  // Selected project & slide editors
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [editingSlideId, setEditingSlideId] = useState<string | null>(null);

  useEffect(() => {
    if (!hasUnsavedEdits) {
      setDraft(config);
    }
  }, [config, hasUnsavedEdits]);

  useEffect(() => {
    if (adminSession?.repoOwner && !ghSearchUser) {
      setGhSearchUser(adminSession.repoOwner);
    }
  }, [adminSession, ghSearchUser]);

  const updateDraft = (updater: (prev: PortalConfig) => PortalConfig) => {
    setDraft((prev) => updater(prev));
    setHasUnsavedEdits(true);
    setStatusBanner(null);
  };

  const handleGitHubLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError(null);
    try {
      await loginWithGitHub({
        token: tokenInput,
        repoOwner: ownerInput,
        repoName: repoInput,
        branch: branchInput,
        remember: rememberSession,
      });
      const submittedOwner = ownerInput.trim();
      const submittedRepo = repoInput.trim();
      const submittedBranch = branchInput.trim() || 'main';
      setTokenInput('');
      setOwnerInput('');
      setRepoInput('');
      setBranchInput('');
      setDraft((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          portalRepoOwner: submittedOwner,
          portalRepoName: submittedRepo,
          portalRepoBranch: submittedBranch,
          githubUsername: prev.settings.githubUsername || submittedOwner,
        },
      }));
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Falha na autenticação.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSaveLocalPreview = () => {
    saveLocalDraft(draft);
    setHasUnsavedEdits(false);
    setStatusBanner({
      type: 'success',
      message:
        'Alterações salvas no rascunho local! Navegue pelo site para pré-visualizar antes de publicar no GitHub.',
    });
  };

  const handlePublishToGitHub = async () => {
    if (!adminSession || adminSession.mode !== 'github') {
      setStatusBanner({
        type: 'error',
        message:
          'Entre com seu Token do GitHub (PAT) para publicar diretamente no repositório e disparar o GitHub Actions.',
      });
      return;
    }

    const repoOwner =
      draft.settings.portalRepoOwner.trim() || adminSession.repoOwner;
    const repoName =
      draft.settings.portalRepoName.trim() || adminSession.repoName;
    const branch =
      draft.settings.portalRepoBranch.trim() || adminSession.branch || 'main';

    const payloadToPublish: PortalConfig = {
      ...draft,
      updatedAt: new Date().toISOString(),
      settings: {
        ...draft.settings,
        portalRepoOwner: repoOwner,
        portalRepoName: repoName,
        portalRepoBranch: branch,
      },
    };

    setPublishing(true);
    setStatusBanner(null);
    try {
      const result = await commitPortalConfig(
        adminSession.token,
        repoOwner,
        repoName,
        branch,
        payloadToPublish,
      );
      applyPublishedConfig(payloadToPublish);
      setDraft(payloadToPublish);
      setHasUnsavedEdits(false);
      setStatusBanner({
        type: 'success',
        message: `Publicado com sucesso no GitHub (commit ${result.commitSha.slice(0, 7)})! O GitHub Actions iniciou a atualização automática do site.`,
        url: `https://github.com/${repoOwner}/${repoName}/actions`,
      });
    } catch (err) {
      setStatusBanner({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Erro ao publicar no GitHub.',
      });
    } finally {
      setPublishing(false);
    }
  };

  const handleFetchRepos = async () => {
    setLoadingRepos(true);
    setRepoFetchError(null);
    try {
      const token = adminSession?.mode === 'github' ? adminSession.token : undefined;
      const list = await fetchUserRepos(ghSearchUser, token);
      setGhRepos(list);
    } catch (err) {
      setRepoFetchError(
        err instanceof Error ? err.message : 'Erro ao listar repositórios.',
      );
    } finally {
      setLoadingRepos(false);
    }
  };

  const isRepoAdded = (owner: string, name: string) =>
    draft.projects.some(
      (p) =>
        p.repoOwner.toLowerCase() === owner.toLowerCase() &&
        p.repoName.toLowerCase() === name.toLowerCase(),
    );

  const addRepoAsProject = (repoOwner: string, repoName: string, description = '', topics: string[] = []) => {
    if (isRepoAdded(repoOwner, repoName)) return;
    const baseSlug = slugify(repoName) || `projeto-${Date.now()}`;
    const existingIds = new Set(draft.projects.map((p) => p.id));
    let finalId = baseSlug;
    let counter = 2;
    while (existingIds.has(finalId)) {
      finalId = `${baseSlug}-${counter++}`;
    }

    const newProject: ProjectEntry = {
      id: finalId,
      repoOwner: repoOwner.trim(),
      repoName: repoName.trim(),
      displayName: repoName
        .replace(/[-_]+/g, ' ')
        .replace(/\b\w/g, (l) => l.toUpperCase()),
      platform: 'SNES',
      status: 'Em Progresso',
      progress: 50,
      youtubeUrl: '',
      coverImageUrl: '',
      customSummary:
        description ||
        `Projeto de tradução hospedado em ${repoOwner}/${repoName}.`,
      tags: topics.slice(0, 4),
      featured: false,
      visible: true,
      order: draft.projects.length,
      isDemo: false,
    };

    updateDraft((prev) => ({
      ...prev,
      projects: [...prev.projects, newProject],
    }));
    setEditingProjectId(finalId);
  };

  const handleManualAddRepo = (e: React.FormEvent) => {
    e.preventDefault();
    const owner = manualOwner.trim() || ghSearchUser.trim() || draft.settings.githubUsername.trim();
    const repo = manualRepo.trim();
    if (!owner || !repo) return;
    addRepoAsProject(owner, repo);
    setManualRepo('');
  };

  const updateProjectField = (
    projectId: string,
    patch: Partial<ProjectEntry>,
  ) => {
    updateDraft((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === projectId ? { ...p, ...patch } : p,
      ),
    }));
  };

  const moveProject = (index: number, direction: -1 | 1) => {
    updateDraft((prev) => {
      const next = [...prev.projects];
      const target = index + direction;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return {
        ...prev,
        projects: next.map((item, idx) => ({ ...item, order: idx })),
      };
    });
  };

  const deleteProject = (projectId: string) => {
    updateDraft((prev) => ({
      ...prev,
      projects: prev.projects
        .filter((p) => p.id !== projectId)
        .map((p, idx) => ({ ...p, order: idx })),
    }));
    if (editingProjectId === projectId) {
      setEditingProjectId(null);
    }
  };

  const removeDemoProjects = () => {
    updateDraft((prev) => ({
      ...prev,
      projects: prev.projects
        .filter((p) => !p.isDemo)
        .map((p, idx) => ({ ...p, order: idx })),
    }));
  };

  // Carousel operations
  const addNewSlide = () => {
    const newId = `slide-${Date.now()}`;
    const newSlide: CarouselSlide = {
      id: newId,
      title: 'Nova Novidade do Portal',
      subtitle: 'Descreva aqui o lançamento da nova tradução ou atualização.',
      badge: 'LANÇAMENTO',
      imageUrl: './images/slide-portal.svg',
      linkUrl: '#projetos',
      ctaLabel: 'Conferir Agora',
      active: true,
      order: draft.carousel.length,
    };
    updateDraft((prev) => ({
      ...prev,
      carousel: [...prev.carousel, newSlide],
    }));
    setEditingSlideId(newId);
  };

  const updateSlideField = (
    slideId: string,
    patch: Partial<CarouselSlide>,
  ) => {
    updateDraft((prev) => ({
      ...prev,
      carousel: prev.carousel.map((s) =>
        s.id === slideId ? { ...s, ...patch } : s,
      ),
    }));
  };

  const moveSlide = (index: number, direction: -1 | 1) => {
    updateDraft((prev) => {
      const next = [...prev.carousel];
      const target = index + direction;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return {
        ...prev,
        carousel: next.map((s, idx) => ({ ...s, order: idx })),
      };
    });
  };

  const deleteSlide = (slideId: string) => {
    updateDraft((prev) => ({
      ...prev,
      carousel: prev.carousel
        .filter((s) => s.id !== slideId)
        .map((s, idx) => ({ ...s, order: idx })),
    }));
    if (editingSlideId === slideId) {
      setEditingSlideId(null);
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([`${JSON.stringify(draft, null, 2)}\n`], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'portal-config.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as PortalConfig;
      if (!parsed.settings || !Array.isArray(parsed.projects)) {
        throw new Error('Arquivo JSON inválido para portal-config.json.');
      }
      updateDraft(() => parsed);
      setStatusBanner({
        type: 'success',
        message: 'Backup JSON importado! Clique em Salvar/Publicar para aplicar.',
      });
    } catch (err) {
      setStatusBanner({
        type: 'error',
        message: err instanceof Error ? err.message : 'Erro ao importar JSON.',
      });
    }
  };

  const filteredGhRepos = useMemo(() => {
    const q = ghRepoFilter.trim().toLowerCase();
    if (!q) return ghRepos;
    return ghRepos.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        (r.description || '').toLowerCase().includes(q),
    );
  }, [ghRepos, ghRepoFilter]);

  const editingProject = useMemo(
    () => draft.projects.find((p) => p.id === editingProjectId) ?? null,
    [draft.projects, editingProjectId],
  );

  const editingSlide = useMemo(
    () => draft.carousel.find((s) => s.id === editingSlideId) ?? null,
    [draft.carousel, editingSlideId],
  );

  const handleLogout = () => {
    setTokenInput('');
    setOwnerInput('');
    setRepoInput('');
    setBranchInput('');
    logout();
  };

  // AUTH GATE
  if (!adminSession) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <div className="cyber-panel overflow-hidden rounded-2xl p-6 sm:p-10">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#ff2a85]/60 bg-[#ff2a85]/15 text-[#ff2a85]">
              <KeyRound className="h-6 w-6" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-black text-white">
                Painel ADM — Thiago Games Traduções
              </h1>
            </div>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-slate-300">
            Somente quem possui permissão de escrita (<code className="text-[#00f0ff]">push / admin</code>) no repositório do portal no GitHub consegue autenticar e publicar alterações no site oficial.
          </p>

          <form onSubmit={handleGitHubLogin} autoComplete="off" className="mt-6 space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1.5 block font-mono-code text-xs text-slate-300">
                  Usuário GitHub (Owner)
                </label>
                <input
                  type="text"
                  required
                  autoComplete="off"
                  value={ownerInput}
                  onChange={(e) => setOwnerInput(e.target.value)}
                  placeholder=""
                  className="w-full rounded-lg border border-[#00f0ff]/35 bg-[#07060f] px-3 py-2.5 text-sm text-white outline-none focus:border-[#00f0ff]"
                />
              </div>
              <div>
                <label className="mb-1.5 block font-mono-code text-xs text-slate-300">
                  Repositório do Portal
                </label>
                <input
                  type="text"
                  required
                  autoComplete="off"
                  value={repoInput}
                  onChange={(e) => setRepoInput(e.target.value)}
                  placeholder=""
                  className="w-full rounded-lg border border-[#00f0ff]/35 bg-[#07060f] px-3 py-2.5 text-sm text-white outline-none focus:border-[#00f0ff]"
                />
              </div>
              <div>
                <label className="mb-1.5 block font-mono-code text-xs text-slate-300">
                  Branch
                </label>
                <input
                  type="text"
                  required
                  autoComplete="off"
                  value={branchInput}
                  onChange={(e) => setBranchInput(e.target.value)}
                  placeholder=""
                  className="w-full rounded-lg border border-[#00f0ff]/35 bg-[#07060f] px-3 py-2.5 text-sm text-white outline-none focus:border-[#00f0ff]"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block font-mono-code text-xs text-slate-300">
                GitHub Personal Access Token (PAT)
              </label>
              <input
                type="password"
                required
                autoComplete="new-password"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder=""
                className="w-full rounded-lg border border-[#ff2a85]/45 bg-[#07060f] px-3.5 py-2.5 font-mono-code text-sm text-white outline-none focus:border-[#ff2a85]"
              />
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={rememberSession}
                onChange={(e) => setRememberSession(e.target.checked)}
                className="accent-[#00f0ff]"
              />
              Manter conectado neste navegador (localStorage). Desmarcado = apenas nesta aba.
            </label>

            {authError && (
              <div className="rounded-xl border border-[#ff2a85]/60 bg-[#ff2a85]/15 p-3.5 text-xs text-[#ffd0e4]">
                {authError}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="submit"
                disabled={authLoading}
                className="neon-btn-pink inline-flex cursor-pointer items-center gap-2 rounded-xl px-5 py-3 font-display text-xs font-bold tracking-wider uppercase disabled:opacity-50"
              >
                {authLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ShieldCheck className="h-4 w-4" />
                )}
                Verificar & Entrar como ADM
              </button>

              <button
                type="button"
                onClick={() =>
                  loginLocalDemo({
                    repoOwner: ownerInput,
                    repoName: repoInput,
                    branch: branchInput,
                  })
                }
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-700 bg-[#141030] px-4 py-3 font-display text-xs font-semibold text-slate-200 transition hover:border-[#00f0ff] hover:text-[#00f0ff]"
              >
                Entrar em Modo Teste Local (Sem GitHub)
              </button>
            </div>
          </form>
        </div>
      </main>
    );
  }

  // AUTHENTICATED ADMIN PANEL
  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      {/* Admin Top Bar */}
      <div className="cyber-panel rounded-2xl p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3.5">
            {adminSession.avatarUrl ? (
              <img
                src={adminSession.avatarUrl}
                alt={adminSession.username}
                className="h-11 w-11 rounded-full border-2 border-[#39ff14]"
              />
            ) : (
              <div className="flex h-11 w-11 items-center justify-center rounded-full border border-[#ffe600] bg-[#ffe600]/15 text-[#ffe600]">
                <ShieldCheck className="h-5 w-5" />
              </div>
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-xl font-black text-white">
                  Painel ADM
                </h1>
                <span
                  className={`rounded-full px-2.5 py-0.5 font-mono-code text-[10px] font-bold ${
                    adminSession.mode === 'github'
                      ? 'border border-[#39ff14]/60 bg-[#39ff14]/15 text-[#39ff14]'
                      : 'border border-[#ffe600]/60 bg-[#ffe600]/15 text-[#ffe600]'
                  }`}
                >
                  {adminSession.mode === 'github'
                    ? `GITHUB ATIVO: @${adminSession.username}`
                    : 'MODO TESTE LOCAL'}
                </span>
                {hasUnsavedEdits && (
                  <span className="rounded-full border border-[#ff2a85]/60 bg-[#ff2a85]/20 px-2.5 py-0.5 font-mono-code text-[10px] text-[#ff8dc0]">
                    ALTERAÇÕES NÃO SALVAS
                  </span>
                )}
              </div>
              <p className="mt-0.5 font-mono-code text-xs text-slate-400">
                Destino:{' '}
                {draft.settings.portalRepoOwner || adminSession.repoOwner || '(não definido)'}/
                {draft.settings.portalRepoName || adminSession.repoName} (
                {draft.settings.portalRepoBranch || adminSession.branch})
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleSaveLocalPreview}
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#00f0ff]/50 bg-[#00f0ff]/10 px-3.5 py-2 font-display text-xs font-bold text-[#00f0ff] uppercase transition hover:bg-[#00f0ff]/20"
            >
              <Save className="h-4 w-4" />
              Pré-visualizar Local
            </button>

            <button
              type="button"
              onClick={handlePublishToGitHub}
              disabled={publishing}
              className="neon-btn-pink inline-flex cursor-pointer items-center gap-2 rounded-lg px-4 py-2 font-display text-xs font-bold uppercase disabled:opacity-50"
            >
              {publishing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Github className="h-4 w-4" />
              )}
              Salvar e Publicar no GitHub
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-[#07060f] px-3 py-2 text-xs text-slate-300 transition hover:border-[#ff2a85] hover:text-white"
            >
              <LogOut className="h-4 w-4" />
              Sair
            </button>
          </div>
        </div>

        {statusBanner && (
          <div
            className={`mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs ${
              statusBanner.type === 'success'
                ? 'border-[#39ff14]/50 bg-[#39ff14]/10 text-[#d8ffd2]'
                : 'border-[#ff2a85]/60 bg-[#ff2a85]/15 text-[#ffd0e4]'
            }`}
          >
            <span className="flex items-center gap-2">
              {statusBanner.type === 'success' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#39ff14]" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0 text-[#ff2a85]" />
              )}
              {statusBanner.message}
            </span>
            {statusBanner.url && (
              <a
                href={statusBanner.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-bold text-[#00f0ff] underline"
              >
                Ver GitHub Actions
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="mt-5 flex flex-wrap gap-2 border-t border-[#00f0ff]/20 pt-4">
          {[
            { id: 'projects' as const, label: 'Projetos do GitHub', icon: FolderGit2 },
            { id: 'carousel' as const, label: 'Carrossel de Novidades', icon: ImageIcon },
            { id: 'requests' as const, label: 'Fila de Pedidos', icon: ListOrdered },
            { id: 'pix' as const, label: 'Pix & Banco', icon: QrCode },
            { id: 'settings' as const, label: 'Portal, Grupos & Canais', icon: Settings },
            { id: 'publish' as const, label: 'Backup & Exportação', icon: Download },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border px-4 py-2 font-display text-xs font-bold uppercase transition ${
                  active
                    ? 'border-[#00f0ff] bg-[#00f0ff]/20 text-[#00f0ff] shadow-[0_0_15px_rgba(0,240,255,0.25)]'
                    : 'border-slate-700/80 bg-[#07060f] text-slate-300 hover:border-[#00f0ff]/50'
                }`}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: PROJETOS DO GITHUB */}
      {activeTab === 'projects' && (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          {/* Left: Repo Picker & Manual Add */}
          <div className="space-y-6 lg:col-span-5">
            {/* Fetch GitHub Repos */}
            <div className="cyber-panel rounded-2xl p-5">
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-white">
                <Github className="h-5 w-5 text-[#00f0ff]" />
                Importar Repositórios do GitHub
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                Liste seus repositórios e escolha com 1 clique quais traduções serão exibidas no site.
              </p>

              <div className="mt-4 flex gap-2">
                <input
                  type="text"
                  value={ghSearchUser}
                  onChange={(e) => setGhSearchUser(e.target.value)}
                  placeholder="Usuário do GitHub"
                  className="flex-1 rounded-lg border border-[#00f0ff]/35 bg-[#07060f] px-3 py-2 text-sm text-white outline-none focus:border-[#00f0ff]"
                />
                <button
                  type="button"
                  onClick={handleFetchRepos}
                  disabled={loadingRepos}
                  className="neon-btn-cyan inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-4 py-2 font-display text-xs font-bold uppercase"
                >
                  {loadingRepos ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Search className="h-4 w-4" />
                  )}
                  Buscar
                </button>
              </div>

              {repoFetchError && (
                <p className="mt-3 text-xs text-[#ff8dc0]">{repoFetchError}</p>
              )}

              {ghRepos.length > 0 && (
                <div className="mt-4 space-y-3">
                  <input
                    type="search"
                    value={ghRepoFilter}
                    onChange={(e) => setGhRepoFilter(e.target.value)}
                    placeholder="Filtrar repositórios carregados..."
                    className="w-full rounded-lg border border-slate-700 bg-[#07060f] px-3 py-1.5 text-xs text-white outline-none focus:border-[#00f0ff]"
                  />
                  <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
                    {filteredGhRepos.map((repo) => {
                      const added = isRepoAdded(repo.owner.login, repo.name);
                      return (
                        <div
                          key={repo.id}
                          className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#07060f]/90 p-3"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-mono-code text-xs font-bold text-white">
                              {repo.name}
                            </p>
                            <p className="line-clamp-1 text-[11px] text-slate-400">
                              {repo.description || 'Sem descrição'}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={added}
                            onClick={() =>
                              addRepoAsProject(
                                repo.owner.login,
                                repo.name,
                                repo.description || '',
                                repo.topics || [],
                              )
                            }
                            className={`shrink-0 rounded-lg px-2.5 py-1.5 font-display text-[10px] font-bold uppercase ${
                              added
                                ? 'border border-[#39ff14]/40 bg-[#39ff14]/10 text-[#39ff14]'
                                : 'cursor-pointer border border-[#00f0ff]/60 bg-[#00f0ff]/15 text-[#00f0ff] hover:bg-[#00f0ff]/30'
                            }`}
                          >
                            {added ? 'Adicionado' : '+ Exibir'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Manual Add */}
            <form onSubmit={handleManualAddRepo} className="cyber-panel rounded-2xl p-5">
              <h3 className="font-display text-sm font-bold text-white">
                Adicionar Repositório Manualmente
              </h3>
              <div className="mt-3 grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={manualOwner}
                  onChange={(e) => setManualOwner(e.target.value)}
                  placeholder={ghSearchUser || 'owner'}
                  className="rounded-lg border border-slate-700 bg-[#07060f] px-3 py-2 text-xs text-white outline-none focus:border-[#00f0ff]"
                />
                <input
                  type="text"
                  required
                  value={manualRepo}
                  onChange={(e) => setManualRepo(e.target.value)}
                  placeholder="nome-do-repositorio"
                  className="rounded-lg border border-slate-700 bg-[#07060f] px-3 py-2 text-xs text-white outline-none focus:border-[#00f0ff]"
                />
              </div>
              <button
                type="submit"
                className="neon-btn-cyan mt-3 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg px-4 py-2 font-display text-xs font-bold uppercase"
              >
                <Plus className="h-4 w-4" />
                Criar Página para Repositório
              </button>
            </form>
          </div>

          {/* Right: Active Projects List + Project Editor */}
          <div className="space-y-6 lg:col-span-7">
            <div className="cyber-panel rounded-2xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-base font-bold text-white">
                  Páginas de Tradução no Site ({draft.projects.length})
                </h2>
                {draft.projects.some((p) => p.isDemo) && (
                  <button
                    type="button"
                    onClick={removeDemoProjects}
                    className="cursor-pointer rounded-lg border border-[#ffe600]/50 bg-[#ffe600]/10 px-3 py-1 font-mono-code text-xs text-[#ffe600] hover:bg-[#ffe600]/20"
                  >
                    Remover Projetos Exemplo
                  </button>
                )}
              </div>

              <div className="mt-4 space-y-2.5">
                {draft.projects.map((proj, idx) => (
                  <div
                    key={proj.id}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 transition ${
                      editingProjectId === proj.id
                        ? 'border-[#00f0ff] bg-[#00f0ff]/10'
                        : 'border-slate-800 bg-[#07060f]/85'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded border border-[#00f0ff]/40 bg-[#141030] px-2 py-0.5 font-mono-code text-[10px] text-[#00f0ff]">
                          {proj.platform}
                        </span>
                        <span className="truncate font-display text-sm font-bold text-white">
                          {proj.displayName}
                        </span>
                        {proj.isDemo && (
                          <span className="rounded bg-[#ffe600]/20 px-1.5 py-0.5 font-mono-code text-[10px] text-[#ffe600]">
                            EXEMPLO
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-3 font-mono-code text-[11px] text-slate-400">
                        <span>
                          {proj.repoOwner}/{proj.repoName}
                        </span>
                        <span>• {proj.progress}%</span>
                        {extractYouTubeId(proj.youtubeUrl) && (
                          <span className="inline-flex items-center gap-1 text-[#ff2a85]">
                            <Youtube className="h-3 w-3" />
                            Vídeo OK
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        title="Subir"
                        onClick={() => moveProject(idx, -1)}
                        className="cursor-pointer rounded border border-slate-700 p-1.5 text-slate-300 hover:border-[#00f0ff]"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Descer"
                        onClick={() => moveProject(idx, 1)}
                        className="cursor-pointer rounded border border-slate-700 p-1.5 text-slate-300 hover:border-[#00f0ff]"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title={proj.visible ? 'Visível no site' : 'Oculto'}
                        onClick={() =>
                          updateProjectField(proj.id, { visible: !proj.visible })
                        }
                        className={`cursor-pointer rounded border p-1.5 ${
                          proj.visible
                            ? 'border-[#39ff14]/50 text-[#39ff14]'
                            : 'border-slate-700 text-slate-500'
                        }`}
                      >
                        {proj.visible ? (
                          <Eye className="h-3.5 w-3.5" />
                        ) : (
                          <EyeOff className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        title="Destacar no topo"
                        onClick={() =>
                          updateProjectField(proj.id, { featured: !proj.featured })
                        }
                        className={`cursor-pointer rounded border p-1.5 ${
                          proj.featured
                            ? 'border-[#ffe600]/60 text-[#ffe600]'
                            : 'border-slate-700 text-slate-500'
                        }`}
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setEditingProjectId(
                            editingProjectId === proj.id ? null : proj.id,
                          )
                        }
                        className="cursor-pointer rounded border border-[#00f0ff]/50 bg-[#00f0ff]/10 px-2.5 py-1 font-display text-[11px] font-bold text-[#00f0ff] hover:bg-[#00f0ff]/25"
                      >
                        {editingProjectId === proj.id ? 'Fechar' : 'Editar'}
                      </button>
                      <button
                        type="button"
                        title="Excluir projeto"
                        onClick={() => deleteProject(proj.id)}
                        className="cursor-pointer rounded border border-[#ff2a85]/40 p-1.5 text-[#ff2a85] hover:bg-[#ff2a85]/20"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Project Editor Form */}
            {editingProject && (
              <div className="cyber-panel rounded-2xl border-[#00f0ff]/50 p-6">
                <div className="flex items-center justify-between border-b border-[#00f0ff]/20 pb-3">
                  <h3 className="font-display text-base font-bold text-[#00f0ff]">
                    Editando: {editingProject.displayName}
                  </h3>
                  <Link
                    to={`/projeto/${editingProject.id}`}
                    className="font-mono-code text-xs text-[#39ff14] underline"
                  >
                    Abrir página do projeto →
                  </Link>
                </div>

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-mono-code text-xs text-slate-300">
                      Nome de Exibição do Jogo
                    </label>
                    <input
                      type="text"
                      value={editingProject.displayName}
                      onChange={(e) =>
                        updateProjectField(editingProject.id, {
                          displayName: e.target.value,
                        })
                      }
                      className="w-full rounded-lg border border-slate-700 bg-[#07060f] px-3 py-2 text-sm text-white outline-none focus:border-[#00f0ff]"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block font-mono-code text-xs text-slate-300">
                      Console / Plataforma
                    </label>
                    <input
                      type="text"
                      list="platform-presets"
                      value={editingProject.platform}
                      onChange={(e) =>
                        updateProjectField(editingProject.id, {
                          platform: e.target.value,
                        })
                      }
                      className="w-full rounded-lg border border-slate-700 bg-[#07060f] px-3 py-2 text-sm text-white outline-none focus:border-[#00f0ff]"
                    />
                    <datalist id="platform-presets">
                      {PLATFORM_PRESETS.map((plat) => (
                        <option key={plat} value={plat} />
                      ))}
                    </datalist>
                  </div>

                  <div>
                    <label className="mb-1 block font-mono-code text-xs text-slate-300">
                      Status da Tradução
                    </label>
                    <select
                      value={editingProject.status}
                      onChange={(e) =>
                        updateProjectField(editingProject.id, {
                          status: e.target.value as TranslationStatus,
                        })
                      }
                      className="w-full rounded-lg border border-slate-700 bg-[#07060f] px-3 py-2 text-sm text-white outline-none focus:border-[#00f0ff]"
                    >
                      {STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 flex justify-between font-mono-code text-xs text-slate-300">
                      <span>Progresso (%)</span>
                      <span className="text-[#39ff14]">{editingProject.progress}%</span>
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={editingProject.progress}
                      onChange={(e) =>
                        updateProjectField(editingProject.id, {
                          progress: Number(e.target.value),
                        })
                      }
                      className="mt-2 w-full accent-[#00f0ff]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1 flex items-center gap-2 font-mono-code text-xs text-[#ff8dc0]">
                      <Youtube className="h-4 w-4 text-[#ff2a85]" />
                      URL do Vídeo no YouTube (exibida na página do projeto)
                    </label>
                    <input
                      type="url"
                      value={editingProject.youtubeUrl}
                      onChange={(e) =>
                        updateProjectField(editingProject.id, {
                          youtubeUrl: e.target.value,
                        })
                      }
                      placeholder="https://www.youtube.com/watch?v=... ou https://youtu.be/..."
                      className="w-full rounded-lg border border-[#ff2a85]/45 bg-[#07060f] px-3 py-2 text-sm text-white outline-none focus:border-[#ff2a85]"
                    />
                    {editingProject.youtubeUrl &&
                      !extractYouTubeId(editingProject.youtubeUrl) && (
                        <p className="mt-1 text-xs text-[#ffe600]">
                          Link ainda não reconhecido como vídeo válido do YouTube.
                        </p>
                      )}
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-mono-code text-xs text-slate-300">
                      URL da Imagem de Capa (opcional)
                    </label>
                    <input
                      type="text"
                      value={editingProject.coverImageUrl}
                      onChange={(e) =>
                        updateProjectField(editingProject.id, {
                          coverImageUrl: e.target.value,
                        })
                      }
                      placeholder="https://... ou ./images/cover-snes.svg"
                      className="w-full rounded-lg border border-slate-700 bg-[#07060f] px-3 py-2 text-sm text-white outline-none focus:border-[#00f0ff]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-mono-code text-xs text-slate-300">
                      Resumo da Tradução
                    </label>
                    <textarea
                      rows={3}
                      value={editingProject.customSummary}
                      onChange={(e) =>
                        updateProjectField(editingProject.id, {
                          customSummary: e.target.value,
                        })
                      }
                      className="w-full rounded-lg border border-slate-700 bg-[#07060f] px-3 py-2 text-sm text-white outline-none focus:border-[#00f0ff]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-mono-code text-xs text-slate-300">
                      Tags (separadas por vírgula)
                    </label>
                    <input
                      type="text"
                      value={editingProject.tags.join(', ')}
                      onChange={(e) =>
                        updateProjectField(editingProject.id, {
                          tags: e.target.value
                            .split(',')
                            .map((t) => t.trim())
                            .filter(Boolean),
                        })
                      }
                      placeholder="SNES, JRPG, Patch BPS"
                      className="w-full rounded-lg border border-slate-700 bg-[#07060f] px-3 py-2 text-sm text-white outline-none focus:border-[#00f0ff]"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block font-mono-code text-xs text-slate-300">
                      Patch Padrão no Repo (opcional)
                    </label>
                    <input
                      type="text"
                      value={editingProject.patchFilePath ?? ''}
                      onChange={(e) =>
                        updateProjectField(editingProject.id, {
                          patchFilePath: e.target.value,
                        })
                      }
                      placeholder="Ex.: MeuJogo_PTBR.bps"
                      className="w-full rounded-lg border border-slate-700 bg-[#07060f] px-3 py-2 font-mono-code text-xs text-white outline-none focus:border-[#00f0ff]"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block font-mono-code text-xs text-slate-300">
                      Nome do Arquivo Traduzido (opcional)
                    </label>
                    <input
                      type="text"
                      value={editingProject.patchOutputName ?? ''}
                      onChange={(e) =>
                        updateProjectField(editingProject.id, {
                          patchOutputName: e.target.value,
                        })
                      }
                      placeholder="Ex.: MeuJogo_PT-BR"
                      className="w-full rounded-lg border border-slate-700 bg-[#07060f] px-3 py-2 font-mono-code text-xs text-white outline-none focus:border-[#00f0ff]"
                    />
                  </div>
                </div>

                {/* Live YouTube Preview inside Editor */}
                {extractYouTubeId(editingProject.youtubeUrl) && (
                  <div className="mt-5">
                    <p className="mb-2 font-mono-code text-xs text-[#39ff14]">
                      Pré-visualização do Vídeo:
                    </p>
                    <YouTubeEmbed
                      youtubeUrl={editingProject.youtubeUrl}
                      title={editingProject.displayName}
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: CARROSSEL DE NOVIDADES */}
      {activeTab === 'carousel' && (
        <div className="mt-6 space-y-6">
          {/* Tempo de troca do carrossel */}
          <div className="cyber-panel rounded-2xl p-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h2 className="flex items-center gap-2 font-display text-base font-bold text-white">
                  <Clock className="h-5 w-5 text-[#00f0ff]" />
                  Tempo de Troca do Carrossel
                </h2>
                <p className="mt-1 font-mono-code text-xs text-slate-300">
                  {(draft.settings.carouselIntervalSeconds ?? 6) === 0
                    ? 'Troca automática desativada (apenas manual)'
                    : `Troca automática a cada ${Math.min(60, Math.max(2, draft.settings.carouselIntervalSeconds ?? 6))} segundos (pausa ao passar o mouse)`}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="flex items-center gap-2 rounded-lg border border-[#00f0ff]/40 bg-[#07060f] px-3 py-1.5">
                  <input
                    type="number"
                    min={0}
                    max={60}
                    step={1}
                    aria-label="Tempo de troca do carrossel em segundos"
                    value={draft.settings.carouselIntervalSeconds ?? 6}
                    onChange={(e) => {
                      const raw = Number(e.target.value);
                      const clamped = Number.isNaN(raw)
                        ? 6
                        : Math.min(60, Math.max(0, Math.round(raw)));
                      updateDraft((prev) => ({
                        ...prev,
                        settings: {
                          ...prev.settings,
                          carouselIntervalSeconds: clamped,
                        },
                      }));
                    }}
                    className="w-16 bg-transparent font-mono-code text-sm font-bold text-[#00f0ff] outline-none"
                  />
                  <span className="font-mono-code text-xs text-slate-400">seg</span>
                </div>

                {[
                  { label: 'Manual (0s)', value: 0 },
                  { label: '3s', value: 3 },
                  { label: '5s', value: 5 },
                  { label: '6s', value: 6 },
                  { label: '10s', value: 10 },
                  { label: '15s', value: 15 },
                ].map((preset) => {
                  const currentVal = draft.settings.carouselIntervalSeconds ?? 6;
                  const active = currentVal === preset.value;
                  return (
                    <button
                      key={preset.value}
                      type="button"
                      onClick={() =>
                        updateDraft((prev) => ({
                          ...prev,
                          settings: {
                            ...prev.settings,
                            carouselIntervalSeconds: preset.value,
                          },
                        }))
                      }
                      className={`cursor-pointer rounded-lg border px-3 py-1.5 font-mono-code text-xs font-semibold transition ${
                        active
                          ? 'border-[#00f0ff] bg-[#00f0ff]/20 text-[#00f0ff] shadow-[0_0_12px_rgba(0,240,255,0.28)]'
                          : 'border-slate-700 bg-[#07060f] text-slate-300 hover:border-[#00f0ff]/50'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
          <div className="cyber-panel rounded-2xl p-5 lg:col-span-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-white">
                Slides do Carrossel ({draft.carousel.length})
              </h2>
              <button
                type="button"
                onClick={addNewSlide}
                className="neon-btn-cyan inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 font-display text-xs font-bold uppercase"
              >
                <Plus className="h-4 w-4" />
                Novo Slide
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {draft.carousel.map((slide, idx) => (
                <div
                  key={slide.id}
                  className={`rounded-xl border p-3 transition ${
                    editingSlideId === slide.id
                      ? 'border-[#00f0ff] bg-[#00f0ff]/10'
                      : 'border-slate-800 bg-[#07060f]/90'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <img
                      src={resolveAssetUrl(slide.imageUrl)}
                      alt={slide.title}
                      className="h-14 w-24 shrink-0 rounded-lg border border-slate-700 object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-sm font-bold text-white">
                        {slide.title}
                      </p>
                      <p className="truncate font-mono-code text-[11px] text-slate-400">
                        {slide.imageUrl}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => moveSlide(idx, -1)}
                      className="cursor-pointer rounded border border-slate-700 p-1 text-slate-300"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveSlide(idx, 1)}
                      className="cursor-pointer rounded border border-slate-700 p-1 text-slate-300"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateSlideField(slide.id, { active: !slide.active })
                      }
                      className={`cursor-pointer rounded border px-2 py-1 font-mono-code text-[10px] ${
                        slide.active
                          ? 'border-[#39ff14]/50 text-[#39ff14]'
                          : 'border-slate-700 text-slate-500'
                      }`}
                    >
                      {slide.active ? 'Ativo' : 'Oculto'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setEditingSlideId(
                          editingSlideId === slide.id ? null : slide.id,
                        )
                      }
                      className="cursor-pointer rounded border border-[#00f0ff]/50 bg-[#00f0ff]/10 px-2.5 py-1 font-display text-[11px] font-bold text-[#00f0ff]"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteSlide(slide.id)}
                      className="cursor-pointer rounded border border-[#ff2a85]/40 p-1 text-[#ff2a85]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7">
            {editingSlide ? (
              <div className="cyber-panel rounded-2xl p-6">
                <h3 className="font-display text-base font-bold text-[#00f0ff]">
                  Editar Slide: {editingSlide.title}
                </h3>

                <div className="mt-4 space-y-4">
                  <div>
                    <label className="mb-1 block font-mono-code text-xs text-slate-300">
                      URL da Imagem do Carrossel
                    </label>
                    <input
                      type="text"
                      value={editingSlide.imageUrl}
                      onChange={(e) =>
                        updateSlideField(editingSlide.id, {
                          imageUrl: e.target.value,
                        })
                      }
                      placeholder="https://... ou ./images/slide-portal.svg"
                      className="w-full rounded-lg border border-[#00f0ff]/40 bg-[#07060f] px-3 py-2 text-sm text-white outline-none focus:border-[#00f0ff]"
                    />
                  </div>

                  {editingSlide.imageUrl && (
                    <div className="overflow-hidden rounded-xl border border-[#00f0ff]/30 bg-[#07060f]">
                      <img
                        src={resolveAssetUrl(editingSlide.imageUrl)}
                        alt="Pré-visualização do slide"
                        className="aspect-[21/9] w-full object-cover"
                      />
                    </div>
                  )}

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block font-mono-code text-xs text-slate-300">
                        Título do Slide
                      </label>
                      <input
                        type="text"
                        value={editingSlide.title}
                        onChange={(e) =>
                          updateSlideField(editingSlide.id, {
                            title: e.target.value,
                          })
                        }
                        className="w-full rounded-lg border border-slate-700 bg-[#07060f] px-3 py-2 text-sm text-white outline-none focus:border-[#00f0ff]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-mono-code text-xs text-slate-300">
                        Badge (Etiqueta Neon)
                      </label>
                      <input
                        type="text"
                        value={editingSlide.badge}
                        onChange={(e) =>
                          updateSlideField(editingSlide.id, {
                            badge: e.target.value,
                          })
                        }
                        className="w-full rounded-lg border border-slate-700 bg-[#07060f] px-3 py-2 text-sm text-white outline-none focus:border-[#00f0ff]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block font-mono-code text-xs text-slate-300">
                      Subtítulo / Descrição
                    </label>
                    <textarea
                      rows={2}
                      value={editingSlide.subtitle}
                      onChange={(e) =>
                        updateSlideField(editingSlide.id, {
                          subtitle: e.target.value,
                        })
                      }
                      className="w-full rounded-lg border border-slate-700 bg-[#07060f] px-3 py-2 text-sm text-white outline-none focus:border-[#00f0ff]"
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block font-mono-code text-xs text-slate-300">
                        URL de Destino ao Clicar
                      </label>
                      <input
                        type="text"
                        value={editingSlide.linkUrl}
                        onChange={(e) =>
                          updateSlideField(editingSlide.id, {
                            linkUrl: e.target.value,
                          })
                        }
                        placeholder="#/projeto/meu-jogo ou https://..."
                        className="w-full rounded-lg border border-slate-700 bg-[#07060f] px-3 py-2 text-sm text-white outline-none focus:border-[#00f0ff]"
                      />
                      {draft.projects.length > 0 && (
                        <select
                          value=""
                          onChange={(e) => {
                            if (e.target.value) {
                              updateSlideField(editingSlide.id, {
                                linkUrl: `#/projeto/${e.target.value}`,
                              });
                            }
                          }}
                          className="mt-2 w-full rounded-lg border border-slate-700 bg-[#0d0a1f] px-2.5 py-1.5 text-xs text-slate-300"
                        >
                          <option value="">Atalho: apontar para um projeto...</option>
                          {draft.projects.map((p) => (
                            <option key={p.id} value={p.id}>
                              Projeto: {p.displayName}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>

                    <div>
                      <label className="mb-1 block font-mono-code text-xs text-slate-300">
                        Texto do Botão (CTA)
                      </label>
                      <input
                        type="text"
                        value={editingSlide.ctaLabel}
                        onChange={(e) =>
                          updateSlideField(editingSlide.id, {
                            ctaLabel: e.target.value,
                          })
                        }
                        className="w-full rounded-lg border border-slate-700 bg-[#07060f] px-3 py-2 text-sm text-white outline-none focus:border-[#00f0ff]"
                      />
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="cyber-panel rounded-2xl p-10 text-center text-sm text-slate-400">
                Selecione um slide ao lado para editar sua imagem por URL, título e link, ou clique em <strong>Novo Slide</strong>.
              </div>
            )}
          </div>
          </div>
        </div>
      )}

      {/* TAB 3: CONFIGURAÇÕES DO PORTAL, GRUPOS & CANAIS */}
      {activeTab === 'settings' && (() => {
        const draftGroups: WhatsAppGroupEntry[] = Array.isArray(
          draft.settings.whatsappGroups,
        )
          ? draft.settings.whatsappGroups
          : draft.settings.whatsappGroupName?.trim()
            ? [
                {
                  id: 'retrogamer-poa',
                  name: draft.settings.whatsappGroupName,
                  roleLabel: draft.settings.whatsappRoleLabel || 'ADM Grupo WhatsApp',
                  description:
                    'Comunidade de colecionismo e fãs de Retrogames, consoles físicos e emuladores.',
                  inviteUrl: draft.settings.whatsappInviteUrl || '',
                  active: Boolean(draft.settings.whatsappInviteUrl?.trim()),
                },
              ]
            : [];

        const draftChannels: YouTubeChannelEntry[] = Array.isArray(
          draft.settings.youtubeChannels,
        )
          ? draft.settings.youtubeChannels
          : draft.settings.youtubeChannelUrl?.trim()
            ? [
                {
                  id: 'yt-principal',
                  name: 'Canal YouTube',
                  description: '',
                  url: draft.settings.youtubeChannelUrl,
                  active: true,
                },
              ]
            : [];

        const commitGroups = (nextGroups: WhatsAppGroupEntry[]) => {
          const primaryActive = nextGroups.find(
            (g) =>
              g.active !== false &&
              g.name.trim().length > 0 &&
              g.inviteUrl.trim().length > 0,
          );
          updateDraft((prev) => ({
            ...prev,
            settings: {
              ...prev.settings,
              whatsappGroups: nextGroups,
              whatsappGroupName:
                primaryActive?.name ?? prev.settings.whatsappGroupName,
              whatsappRoleLabel:
                primaryActive?.roleLabel || prev.settings.whatsappRoleLabel,
              whatsappInviteUrl: primaryActive?.inviteUrl ?? '',
            },
          }));
        };

        const commitChannels = (nextChannels: YouTubeChannelEntry[]) => {
          const primaryActive = nextChannels.find(
            (c) =>
              c.active !== false &&
              c.name.trim().length > 0 &&
              c.url.trim().length > 0,
          );
          updateDraft((prev) => ({
            ...prev,
            settings: {
              ...prev.settings,
              youtubeChannels: nextChannels,
              youtubeChannelUrl: primaryActive?.url ?? '',
            },
          }));
        };

        return (
        <div className="cyber-panel mt-6 rounded-2xl p-6 sm:p-8">
          <h2 className="font-display text-lg font-bold text-white">
            Identidade do Portal, Grupos WhatsApp & Canais YouTube
          </h2>

          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-mono-code text-xs text-slate-300">
                Nome do Site
              </label>
              <input
                type="text"
                value={draft.settings.siteName}
                onChange={(e) =>
                  updateDraft((prev) => ({
                    ...prev,
                    settings: { ...prev.settings, siteName: e.target.value },
                  }))
                }
                className="w-full rounded-lg border border-slate-700 bg-[#07060f] px-3 py-2 text-sm text-white outline-none focus:border-[#00f0ff]"
              />
            </div>

            <div>
              <label className="mb-1 block font-mono-code text-xs text-slate-300">
                Seu Usuário Padrão no GitHub
              </label>
              <input
                type="text"
                value={draft.settings.githubUsername}
                onChange={(e) =>
                  updateDraft((prev) => ({
                    ...prev,
                    settings: { ...prev.settings, githubUsername: e.target.value },
                  }))
                }
                placeholder="ex: thiagogames"
                className="w-full rounded-lg border border-slate-700 bg-[#07060f] px-3 py-2 text-sm text-white outline-none focus:border-[#00f0ff]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block font-mono-code text-xs text-slate-300">
                Descrição Hero (Capa do Portal)
              </label>
              <textarea
                rows={2}
                value={draft.settings.heroDescription}
                onChange={(e) =>
                  updateDraft((prev) => ({
                    ...prev,
                    settings: {
                      ...prev.settings,
                      heroDescription: e.target.value,
                    },
                  }))
                }
                className="w-full rounded-lg border border-slate-700 bg-[#07060f] px-3 py-2 text-sm text-white outline-none focus:border-[#00f0ff]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block font-mono-code text-xs text-slate-300">
                Tagline (Rodapé)
              </label>
              <input
                type="text"
                value={draft.settings.tagline}
                onChange={(e) =>
                  updateDraft((prev) => ({
                    ...prev,
                    settings: { ...prev.settings, tagline: e.target.value },
                  }))
                }
                className="w-full rounded-lg border border-slate-700 bg-[#07060f] px-3 py-2 text-sm text-white outline-none focus:border-[#00f0ff]"
              />
            </div>

            {/* Múltiplos Grupos WhatsApp */}
            <div className="rounded-xl border border-[#39ff14]/35 bg-[#39ff14]/5 p-4 sm:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="flex items-center gap-2 font-display text-sm font-bold text-[#39ff14]">
                    <MessageCircle className="h-4 w-4" />
                    Grupos de WhatsApp ({draftGroups.length})
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Um grupo só é exibido no site quando tiver Nome + Link preenchidos e estiver marcado como <strong>Ativo</strong>.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    commitGroups([
                      ...draftGroups,
                      {
                        id: `grupo-${Date.now()}`,
                        name: '',
                        roleLabel: draft.settings.whatsappRoleLabel || 'ADM Grupo WhatsApp',
                        description: '',
                        inviteUrl: '',
                        active: true,
                      },
                    ])
                  }
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#39ff14]/60 bg-[#39ff14]/15 px-3 py-1.5 font-display text-xs font-bold text-[#39ff14] uppercase hover:bg-[#39ff14]/25 hover:text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Adicionar Grupo
                </button>
              </div>

              <div className="mt-3">
                <label className="mb-1 block font-mono-code text-xs text-slate-300">
                  Rótulo de Cargo Geral
                </label>
                <input
                  type="text"
                  value={draft.settings.whatsappRoleLabel}
                  onChange={(e) =>
                    updateDraft((prev) => ({
                      ...prev,
                      settings: {
                        ...prev.settings,
                        whatsappRoleLabel: e.target.value,
                      },
                    }))
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#07060f] px-3 py-2 text-sm text-white outline-none focus:border-[#39ff14] sm:max-w-xs"
                />
              </div>

              {draftGroups.length === 0 ? (
                <p className="mt-4 text-xs text-slate-400">
                  Nenhum grupo cadastrado. Clique em <strong>Adicionar Grupo</strong> para criar.
                </p>
              ) : (
                <div className="mt-4 space-y-3">
                  {draftGroups.map((group, gIdx) => {
                    const isGroupActive = group.active !== false;
                    const isGroupReady =
                      isGroupActive &&
                      group.name.trim().length > 0 &&
                      group.inviteUrl.trim().length > 0;
                    return (
                      <div
                        key={group.id}
                        className={`rounded-xl border p-3.5 ${
                          isGroupReady
                            ? 'border-[#39ff14]/45 bg-[#07060f]/90'
                            : 'border-slate-700 bg-[#07060f]/65'
                        }`}
                      >
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                          <span
                            className={`rounded-full px-2.5 py-0.5 font-mono-code text-[10px] font-bold ${
                              isGroupReady
                                ? 'border border-[#39ff14]/50 bg-[#39ff14]/15 text-[#39ff14]'
                                : 'border border-[#ffe600]/45 bg-[#ffe600]/10 text-[#ffe600]'
                            }`}
                          >
                            {isGroupReady
                              ? 'VISÍVEL NO SITE'
                              : !isGroupActive
                                ? 'OCULTO (INATIVO)'
                                : 'OCULTO (PREENCHA NOME E LINK)'}
                          </span>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                commitGroups(
                                  draftGroups.map((item) =>
                                    item.id === group.id
                                      ? { ...item, active: !isGroupActive }
                                      : item,
                                  ),
                                )
                              }
                              className={`inline-flex cursor-pointer items-center gap-1 rounded border px-2.5 py-1 font-mono-code text-[11px] font-bold ${
                                isGroupActive
                                  ? 'border-[#39ff14]/60 bg-[#39ff14]/15 text-[#39ff14]'
                                  : 'border-slate-600 bg-[#0d0a1f] text-slate-400 hover:border-[#39ff14]/50'
                              }`}
                            >
                              {isGroupActive ? (
                                <>
                                  <Eye className="h-3.5 w-3.5" />
                                  Ativo
                                </>
                              ) : (
                                <>
                                  <EyeOff className="h-3.5 w-3.5" />
                                  Inativo
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              disabled={gIdx === 0}
                              onClick={() => {
                                const next = [...draftGroups];
                                [next[gIdx - 1], next[gIdx]] = [next[gIdx], next[gIdx - 1]];
                                commitGroups(next);
                              }}
                              className="cursor-pointer rounded border border-slate-700 p-1 text-slate-300 disabled:opacity-40"
                              title="Subir"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={gIdx === draftGroups.length - 1}
                              onClick={() => {
                                const next = [...draftGroups];
                                [next[gIdx], next[gIdx + 1]] = [next[gIdx + 1], next[gIdx]];
                                commitGroups(next);
                              }}
                              className="cursor-pointer rounded border border-slate-700 p-1 text-slate-300 disabled:opacity-40"
                              title="Descer"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                commitGroups(
                                  draftGroups.filter((item) => item.id !== group.id),
                                )
                              }
                              className="cursor-pointer rounded border border-[#ff2a85]/40 p-1 text-[#ff2a85] hover:bg-[#ff2a85]/20"
                              title="Remover grupo"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                          <div>
                            <label className="mb-1 block font-mono-code text-[11px] text-slate-300">
                              Nome do Grupo
                            </label>
                            <input
                              type="text"
                              value={group.name}
                              onChange={(e) =>
                                commitGroups(
                                  draftGroups.map((item) =>
                                    item.id === group.id
                                      ? { ...item, name: e.target.value }
                                      : item,
                                  ),
                                )
                              }
                              placeholder="Ex.: Grupo Retrogamer RS"
                              className="w-full rounded-lg border border-slate-700 bg-[#0d0a1f] px-3 py-2 text-xs text-white outline-none focus:border-[#39ff14]"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block font-mono-code text-[11px] text-slate-300">
                              Link de Convite WhatsApp
                            </label>
                            <input
                              type="url"
                              value={group.inviteUrl}
                              onChange={(e) =>
                                commitGroups(
                                  draftGroups.map((item) =>
                                    item.id === group.id
                                      ? { ...item, inviteUrl: e.target.value }
                                      : item,
                                  ),
                                )
                              }
                              placeholder="https://chat.whatsapp.com/..."
                              className="w-full rounded-lg border border-slate-700 bg-[#0d0a1f] px-3 py-2 text-xs text-white outline-none focus:border-[#39ff14]"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className="mb-1 block font-mono-code text-[11px] text-slate-300">
                              Informações / Descrição do Grupo
                            </label>
                            <input
                              type="text"
                              value={group.description ?? ''}
                              onChange={(e) =>
                                commitGroups(
                                  draftGroups.map((item) =>
                                    item.id === group.id
                                      ? { ...item, description: e.target.value }
                                      : item,
                                  ),
                                )
                              }
                              placeholder="Descrição exibida no rodapé e ao escolher o grupo"
                              className="w-full rounded-lg border border-slate-700 bg-[#0d0a1f] px-3 py-2 text-xs text-white outline-none focus:border-[#39ff14]"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Múltiplos Canais YouTube */}
            <div className="rounded-xl border border-[#ff2a85]/35 bg-[#ff2a85]/5 p-4 sm:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="flex items-center gap-2 font-display text-sm font-bold text-[#ff8dc0]">
                    <Youtube className="h-4 w-4 text-[#ff2a85]" />
                    Canais do YouTube ({draftChannels.length})
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Um canal só é exibido no site quando tiver Nome + URL preenchidos e estiver marcado como <strong>Ativo</strong>.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    commitChannels([
                      ...draftChannels,
                      {
                        id: `yt-${Date.now()}`,
                        name: '',
                        description: '',
                        url: '',
                        active: true,
                      },
                    ])
                  }
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#ff2a85]/60 bg-[#ff2a85]/15 px-3 py-1.5 font-display text-xs font-bold text-[#ff8dc0] uppercase hover:bg-[#ff2a85]/25 hover:text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Adicionar Canal YouTube
                </button>
              </div>

              {draftChannels.length === 0 ? (
                <p className="mt-3 text-xs text-slate-400">
                  Nenhum canal do YouTube cadastrado ainda. Clique em <strong>Adicionar Canal YouTube</strong>.
                </p>
              ) : (
                <div className="mt-4 space-y-3">
                  {draftChannels.map((channel, cIdx) => {
                    const isChannelActive = channel.active !== false;
                    const isChannelReady =
                      isChannelActive &&
                      channel.name.trim().length > 0 &&
                      channel.url.trim().length > 0;
                    return (
                      <div
                        key={channel.id}
                        className={`rounded-xl border p-3.5 ${
                          isChannelReady
                            ? 'border-[#ff2a85]/45 bg-[#07060f]/90'
                            : 'border-slate-700 bg-[#07060f]/65'
                        }`}
                      >
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                          <span
                            className={`rounded-full px-2.5 py-0.5 font-mono-code text-[10px] font-bold ${
                              isChannelReady
                                ? 'border border-[#39ff14]/50 bg-[#39ff14]/15 text-[#39ff14]'
                                : 'border border-[#ffe600]/45 bg-[#ffe600]/10 text-[#ffe600]'
                            }`}
                          >
                            {isChannelReady
                              ? 'VISÍVEL NO SITE'
                              : !isChannelActive
                                ? 'OCULTO (INATIVO)'
                                : 'OCULTO (PREENCHA NOME E URL)'}
                          </span>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                commitChannels(
                                  draftChannels.map((item) =>
                                    item.id === channel.id
                                      ? { ...item, active: !isChannelActive }
                                      : item,
                                  ),
                                )
                              }
                              className={`inline-flex cursor-pointer items-center gap-1 rounded border px-2.5 py-1 font-mono-code text-[11px] font-bold ${
                                isChannelActive
                                  ? 'border-[#39ff14]/60 bg-[#39ff14]/15 text-[#39ff14]'
                                  : 'border-slate-600 bg-[#0d0a1f] text-slate-400 hover:border-[#39ff14]/50'
                              }`}
                            >
                              {isChannelActive ? (
                                <>
                                  <Eye className="h-3.5 w-3.5" />
                                  Ativo
                                </>
                              ) : (
                                <>
                                  <EyeOff className="h-3.5 w-3.5" />
                                  Inativo
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              disabled={cIdx === 0}
                              onClick={() => {
                                const next = [...draftChannels];
                                [next[cIdx - 1], next[cIdx]] = [
                                  next[cIdx],
                                  next[cIdx - 1],
                                ];
                                commitChannels(next);
                              }}
                              className="cursor-pointer rounded border border-slate-700 p-1 text-slate-300 disabled:opacity-40"
                              title="Subir"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={cIdx === draftChannels.length - 1}
                              onClick={() => {
                                const next = [...draftChannels];
                                [next[cIdx], next[cIdx + 1]] = [
                                  next[cIdx + 1],
                                  next[cIdx],
                                ];
                                commitChannels(next);
                              }}
                              className="cursor-pointer rounded border border-slate-700 p-1 text-slate-300 disabled:opacity-40"
                              title="Descer"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                commitChannels(
                                  draftChannels.filter((item) => item.id !== channel.id),
                                )
                              }
                              className="cursor-pointer rounded border border-[#ff2a85]/40 p-1 text-[#ff2a85] hover:bg-[#ff2a85]/20"
                              title="Remover canal"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                          <div>
                            <label className="mb-1 block font-mono-code text-[11px] text-slate-300">
                              Nome do Canal
                            </label>
                            <input
                              type="text"
                              value={channel.name}
                              onChange={(e) =>
                                commitChannels(
                                  draftChannels.map((item) =>
                                    item.id === channel.id
                                      ? { ...item, name: e.target.value }
                                      : item,
                                  ),
                                )
                              }
                              placeholder="Ex.: Thiago Oak Games"
                              className="w-full rounded-lg border border-slate-700 bg-[#0d0a1f] px-3 py-2 text-xs text-white outline-none focus:border-[#ff2a85]"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block font-mono-code text-[11px] text-slate-300">
                              URL do Canal
                            </label>
                            <input
                              type="url"
                              value={channel.url}
                              onChange={(e) =>
                                commitChannels(
                                  draftChannels.map((item) =>
                                    item.id === channel.id
                                      ? { ...item, url: e.target.value }
                                      : item,
                                  ),
                                )
                              }
                              placeholder="https://www.youtube.com/@..."
                              className="w-full rounded-lg border border-slate-700 bg-[#0d0a1f] px-3 py-2 text-xs text-white outline-none focus:border-[#ff2a85]"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className="mb-1 block font-mono-code text-[11px] text-slate-300">
                              Descrição do Canal (opcional)
                            </label>
                            <input
                              type="text"
                              value={channel.description ?? ''}
                              onChange={(e) =>
                                commitChannels(
                                  draftChannels.map((item) =>
                                    item.id === channel.id
                                      ? { ...item, description: e.target.value }
                                      : item,
                                  ),
                                )
                              }
                              placeholder="Ex.: Gameplays, testes e traduções PT-BR"
                              className="w-full rounded-lg border border-slate-700 bg-[#0d0a1f] px-3 py-2 text-xs text-white outline-none focus:border-[#ff2a85]"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2 sm:col-span-2">
              <div>
                <label className="mb-1 block font-mono-code text-[11px] text-slate-300">
                  Owner do Portal
                </label>
                <input
                  type="text"
                  value={draft.settings.portalRepoOwner}
                  onChange={(e) =>
                    updateDraft((prev) => ({
                      ...prev,
                      settings: {
                        ...prev.settings,
                        portalRepoOwner: e.target.value,
                      },
                    }))
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#07060f] px-2.5 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono-code text-[11px] text-slate-300">
                  Repo do Portal
                </label>
                <input
                  type="text"
                  value={draft.settings.portalRepoName}
                  onChange={(e) =>
                    updateDraft((prev) => ({
                      ...prev,
                      settings: {
                        ...prev.settings,
                        portalRepoName: e.target.value,
                      },
                    }))
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#07060f] px-2.5 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono-code text-[11px] text-slate-300">
                  Branch
                </label>
                <input
                  type="text"
                  value={draft.settings.portalRepoBranch}
                  onChange={(e) =>
                    updateDraft((prev) => ({
                      ...prev,
                      settings: {
                        ...prev.settings,
                        portalRepoBranch: e.target.value,
                      },
                    }))
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#07060f] px-2.5 py-2 text-xs text-white"
                />
              </div>
            </div>
          </div>
        </div>
        );
      })()}

      {/* TAB 4: BACKUP & EXPORTAÇÃO */}
      {activeTab === 'publish' && (
        <div className="cyber-panel mt-6 rounded-2xl p-6">
          <h2 className="font-display text-lg font-bold text-white">
            Backup & Exportação de portal-config.json
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Você pode baixar o arquivo de configuração para fazer backup ou substituí-lo manualmente em{' '}
            <code className="text-[#00f0ff]">public/data/portal-config.json</code>.
          </p>

          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleExportJson}
              className="neon-btn-cyan inline-flex cursor-pointer items-center gap-2 rounded-lg px-4 py-2.5 font-display text-xs font-bold uppercase"
            >
              <Download className="h-4 w-4" />
              Baixar portal-config.json
            </button>

            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#ff2a85]/50 bg-[#ff2a85]/15 px-4 py-2.5 font-display text-xs font-bold text-white uppercase hover:bg-[#ff2a85]/25">
              <Upload className="h-4 w-4" />
              Importar Backup JSON
              <input
                type="file"
                accept="application/json,.json"
                onChange={handleImportJson}
                className="hidden"
              />
            </label>
          </div>

          <pre className="mt-5 max-h-96 overflow-auto rounded-xl border border-slate-800 bg-[#07060f] p-4 font-mono-code text-xs text-slate-300">
            {JSON.stringify(draft, null, 2)}
          </pre>
        </div>
      )}

      {/* TAB: FILA DE PEDIDOS */}
      {activeTab === 'requests' && (
        <AdminRequestsTab actorName={adminSession.username} />
      )}

      {/* TAB: PIX & BANCO */}
      {activeTab === 'pix' && (
        <AdminPixTab draft={draft} updateDraft={updateDraft} />
      )}
    </main>
  );
};
