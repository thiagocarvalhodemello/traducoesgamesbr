import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type {
  AdminSession,
  PixSettings,
  PortalConfig,
  SupabaseSettings,
  WhatsAppGroupEntry,
  YouTubeChannelEntry,
} from '../types/portal';
import { verifyAdminAccess } from '../utils/githubApi';

const DRAFT_STORAGE_KEY = 'tgt_portal_draft_v1';
const SESSION_STORAGE_KEY = 'tgt_admin_session_v1';

const DEFAULT_PIX_SETTINGS: PixSettings = {
  pixKey: '',
  merchantName: 'THIAGO GAMES TRADUCOES',
  merchantCity: 'PORTO ALEGRE',
  minDonationAmount: 5,
  suggestedAmounts: [5, 10, 20, 50],
};

const DEFAULT_SUPABASE_SETTINGS: SupabaseSettings = {
  url: '',
  anonKey: '',
};

const FALLBACK_CONFIG: PortalConfig = {
  version: 1,
  updatedAt: new Date().toISOString(),
  settings: {
    siteName: 'Thiago Games Traduções',
    tagline:
      'Preservando clássicos em Português Brasileiro com ROM Hacking, revisão técnica e paixão retro.',
    heroDescription:
      'Central oficial dos projetos de tradução e localização de games no GitHub.',
    githubUsername: '',
    portalRepoOwner: '',
    portalRepoName: 'traducoesgamesbr',
    portalRepoBranch: 'main',
    whatsappGroupName: 'Grupo Retrogamer POA',
    whatsappRoleLabel: 'ADM Grupo WhatsApp',
    whatsappInviteUrl: '',
    youtubeChannelUrl: '',
    carouselIntervalSeconds: 6,
    pix: DEFAULT_PIX_SETTINGS,
    supabase: DEFAULT_SUPABASE_SETTINGS,
  },
  carousel: [],
  projects: [],
};

interface PortalContextValue {
  config: PortalConfig;
  pixSettings: PixSettings;
  supabaseSettings: SupabaseSettings;
  whatsappGroups: WhatsAppGroupEntry[];
  youtubeChannels: YouTubeChannelEntry[];
  loading: boolean;
  isDraft: boolean;
  adminSession: AdminSession | null;
  saveLocalDraft: (next: PortalConfig) => void;
  discardLocalDraft: () => Promise<void>;
  applyPublishedConfig: (next: PortalConfig) => void;
  loginWithGitHub: (params: {
    token: string;
    repoOwner: string;
    repoName: string;
    branch: string;
    remember: boolean;
  }) => Promise<void>;
  loginLocalDemo: (params: {
    repoOwner?: string;
    repoName?: string;
    branch?: string;
  }) => void;
  logout: () => void;
}

const PortalContext = createContext<PortalContextValue | undefined>(undefined);

function loadStoredSession(): AdminSession | null {
  try {
    const fromSession = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (fromSession) return JSON.parse(fromSession) as AdminSession;
    const fromLocal = localStorage.getItem(SESSION_STORAGE_KEY);
    if (fromLocal) return JSON.parse(fromLocal) as AdminSession;
  } catch {
    // ignore storage errors
  }
  return null;
}

export const PortalProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [config, setConfig] = useState<PortalConfig>(FALLBACK_CONFIG);
  const [loading, setLoading] = useState(true);
  const [isDraft, setIsDraft] = useState(false);
  const [adminSession, setAdminSession] = useState<AdminSession | null>(loadStoredSession);

  const fetchBaseConfig = useCallback(async (): Promise<PortalConfig> => {
    const base = import.meta.env.BASE_URL || '/';
    const normalizedBase = base.endsWith('/') ? base : `${base}/`;
    const res = await fetch(`${normalizedBase}data/portal-config.json?t=${Date.now()}`);
    if (!res.ok) {
      throw new Error('Não foi possível carregar portal-config.json');
    }
    const baseConfig = (await res.json()) as PortalConfig;

    // Se o repositório estiver configurado, verifica silenciosamente se há versão mais recente no raw GitHub
    const { portalRepoOwner, portalRepoName, portalRepoBranch } = baseConfig.settings;
    if (portalRepoOwner && portalRepoName) {
      try {
        const rawRes = await fetch(
          `https://raw.githubusercontent.com/${encodeURIComponent(portalRepoOwner)}/${encodeURIComponent(portalRepoName)}/${encodeURIComponent(portalRepoBranch || 'main')}/public/data/portal-config.json?t=${Date.now()}`,
        );
        if (rawRes.ok) {
          const remoteConfig = (await rawRes.json()) as PortalConfig;
          if (
            remoteConfig.updatedAt &&
            (!baseConfig.updatedAt ||
              Date.parse(remoteConfig.updatedAt) > Date.parse(baseConfig.updatedAt))
          ) {
            return remoteConfig;
          }
        }
      } catch {
        // Fallback silencioso para o arquivo local empacotado
      }
    }

    return baseConfig;
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const draftRaw = localStorage.getItem(DRAFT_STORAGE_KEY);
        if (draftRaw) {
          const parsedDraft = JSON.parse(draftRaw) as PortalConfig;
          if (active) {
            setConfig(parsedDraft);
            setIsDraft(true);
            setLoading(false);
          }
          return;
        }
        const loaded = await fetchBaseConfig();
        if (active) {
          setConfig(loaded);
          setIsDraft(false);
        }
      } catch {
        // mantém FALLBACK_CONFIG se falhar
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [fetchBaseConfig]);

  const saveLocalDraft = useCallback((next: PortalConfig) => {
    const stamped: PortalConfig = {
      ...next,
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(stamped));
    setConfig(stamped);
    setIsDraft(true);
  }, []);

  const discardLocalDraft = useCallback(async () => {
    localStorage.removeItem(DRAFT_STORAGE_KEY);
    setIsDraft(false);
    try {
      const loaded = await fetchBaseConfig();
      setConfig(loaded);
    } catch {
      // ignore
    }
  }, [fetchBaseConfig]);

  const applyPublishedConfig = useCallback((next: PortalConfig) => {
    localStorage.removeItem(DRAFT_STORAGE_KEY);
    setConfig(next);
    setIsDraft(false);
  }, []);

  const loginWithGitHub = useCallback(
    async ({
      token,
      repoOwner,
      repoName,
      branch,
      remember,
    }: {
      token: string;
      repoOwner: string;
      repoName: string;
      branch: string;
      remember: boolean;
    }) => {
      const { user } = await verifyAdminAccess(token, repoOwner, repoName);
      const session: AdminSession = {
        mode: 'github',
        token: token.trim(),
        username: user.login,
        avatarUrl: user.avatar_url,
        repoOwner: repoOwner.trim(),
        repoName: repoName.trim(),
        branch: branch.trim() || 'main',
      };
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
      localStorage.removeItem(SESSION_STORAGE_KEY);
      const storage = remember ? localStorage : sessionStorage;
      storage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
      setAdminSession(session);
    },
    [],
  );

  const loginLocalDemo = useCallback(
    ({
      repoOwner = '',
      repoName = 'traducoesgamesbr',
      branch = 'main',
    }: {
      repoOwner?: string;
      repoName?: string;
      branch?: string;
    }) => {
      const session: AdminSession = {
        mode: 'local-demo',
        token: '',
        username: 'Thiago (Modo Local)',
        avatarUrl: '',
        repoOwner,
        repoName,
        branch,
      };
      sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
      setAdminSession(session);
    },
    [],
  );

  const logout = useCallback(() => {
    sessionStorage.removeItem(SESSION_STORAGE_KEY);
    localStorage.removeItem(SESSION_STORAGE_KEY);
    setAdminSession(null);
  }, []);

  const pixSettings = useMemo<PixSettings>(() => {
    const raw = config.settings.pix;
    const amounts =
      Array.isArray(raw?.suggestedAmounts) && raw.suggestedAmounts.length > 0
        ? raw.suggestedAmounts.filter((n) => typeof n === 'number' && n > 0)
        : DEFAULT_PIX_SETTINGS.suggestedAmounts;
    return {
      pixKey: raw?.pixKey ?? '',
      merchantName: raw?.merchantName || DEFAULT_PIX_SETTINGS.merchantName,
      merchantCity: raw?.merchantCity || DEFAULT_PIX_SETTINGS.merchantCity,
      minDonationAmount:
        typeof raw?.minDonationAmount === 'number' && raw.minDonationAmount >= 1
          ? raw.minDonationAmount
          : DEFAULT_PIX_SETTINGS.minDonationAmount,
      suggestedAmounts:
        amounts.length > 0 ? amounts : DEFAULT_PIX_SETTINGS.suggestedAmounts,
    };
  }, [config.settings.pix]);

  const supabaseSettings = useMemo<SupabaseSettings>(() => {
    const envUrl = import.meta.env.VITE_SUPABASE_URL ?? '';
    const envKey = import.meta.env.VITE_SUPABASE_ANON_KEY ?? '';
    return {
      url: config.settings.supabase?.url?.trim() || envUrl.trim(),
      anonKey: config.settings.supabase?.anonKey?.trim() || envKey.trim(),
    };
  }, [config.settings.supabase]);

  const whatsappGroups = useMemo<WhatsAppGroupEntry[]>(() => {
    const configured = config.settings.whatsappGroups;
    if (Array.isArray(configured)) {
      return configured.filter(
        (g) =>
          g.active !== false &&
          g.name.trim().length > 0 &&
          g.inviteUrl.trim().length > 0,
      );
    }
    if (
      config.settings.whatsappGroupName?.trim() &&
      config.settings.whatsappInviteUrl?.trim()
    ) {
      return [
        {
          id: 'retrogamer-poa',
          name: config.settings.whatsappGroupName.trim(),
          roleLabel: config.settings.whatsappRoleLabel || 'ADM Grupo WhatsApp',
          description:
            'Comunidade de colecionismo e fãs de Retrogames, consoles físicos e emuladores.',
          inviteUrl: config.settings.whatsappInviteUrl.trim(),
          active: true,
        },
      ];
    }
    return [];
  }, [config.settings]);

  const youtubeChannels = useMemo<YouTubeChannelEntry[]>(() => {
    const configured = config.settings.youtubeChannels;
    if (Array.isArray(configured)) {
      return configured.filter(
        (c) =>
          c.active !== false &&
          c.name.trim().length > 0 &&
          c.url.trim().length > 0,
      );
    }
    if (config.settings.youtubeChannelUrl?.trim()) {
      return [
        {
          id: 'yt-principal',
          name: 'Canal YouTube',
          description: '',
          url: config.settings.youtubeChannelUrl.trim(),
          active: true,
        },
      ];
    }
    return [];
  }, [config.settings]);

  return (
    <PortalContext.Provider
      value={{
        config,
        pixSettings,
        supabaseSettings,
        whatsappGroups,
        youtubeChannels,
        loading,
        isDraft,
        adminSession,
        saveLocalDraft,
        discardLocalDraft,
        applyPublishedConfig,
        loginWithGitHub,
        loginLocalDemo,
        logout,
      }}
    >
      {children}
    </PortalContext.Provider>
  );
};

export function usePortal(): PortalContextValue {
  const ctx = useContext(PortalContext);
  if (!ctx) {
    throw new Error('usePortal deve ser usado dentro de PortalProvider');
  }
  return ctx;
}
