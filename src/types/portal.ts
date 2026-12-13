export interface PixSettings {
  pixKey: string;
  merchantName: string;
  merchantCity: string;
  minDonationAmount: number;
  suggestedAmounts: number[];
}

export interface SupabaseSettings {
  url: string;
  anonKey: string;
}

export interface WhatsAppGroupEntry {
  id: string;
  name: string;
  roleLabel?: string;
  description?: string;
  inviteUrl: string;
  active?: boolean;
}

export interface YouTubeChannelEntry {
  id: string;
  name: string;
  description?: string;
  url: string;
  active?: boolean;
}

export interface PortalSettings {
  siteName: string;
  tagline: string;
  heroDescription: string;
  githubUsername: string;
  portalRepoOwner: string;
  portalRepoName: string;
  portalRepoBranch: string;
  whatsappGroupName: string;
  whatsappRoleLabel: string;
  whatsappInviteUrl: string;
  whatsappGroups?: WhatsAppGroupEntry[];
  youtubeChannelUrl: string;
  youtubeChannels?: YouTubeChannelEntry[];
  carouselIntervalSeconds?: number;
  pix?: PixSettings;
  supabase?: SupabaseSettings;
}

export interface CarouselSlide {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  imageUrl: string;
  linkUrl: string;
  ctaLabel: string;
  active: boolean;
  order: number;
}

export type TranslationStatus =
  | '100% Concluído'
  | 'Em Progresso'
  | 'Em Revisão'
  | 'Beta Aberto'
  | 'Planejado';

export interface ProjectEntry {
  id: string;
  repoOwner: string;
  repoName: string;
  displayName: string;
  platform: string;
  status: TranslationStatus;
  progress: number;
  youtubeUrl: string;
  coverImageUrl: string;
  customSummary: string;
  tags: string[];
  featured: boolean;
  visible: boolean;
  order: number;
  isDemo?: boolean;
  patchFilePath?: string;
  patchOutputName?: string;
}

export type PatchFormat = 'bps' | 'ips' | 'ups' | 'xdelta';

export interface RepoPatchFile {
  name: string;
  path: string;
  size: number;
  format: PatchFormat;
  source: 'repo' | 'release';
  downloadUrl: string;
  releaseTag?: string;
}

export interface PortalConfig {
  version: number;
  updatedAt: string;
  settings: PortalSettings;
  carousel: CarouselSlide[];
  projects: ProjectEntry[];
}

export interface GitHubUser {
  login: string;
  name: string | null;
  avatar_url: string;
  html_url: string;
}

export interface GitHubRepoData {
  id: number;
  name: string;
  full_name: string;
  owner: {
    login: string;
    avatar_url: string;
  };
  html_url: string;
  description: string | null;
  stargazers_count: number;
  forks_count: number;
  open_issues_count: number;
  language: string | null;
  topics?: string[];
  default_branch: string;
  updated_at: string;
  pushed_at: string;
  license: {
    name: string;
    spdx_id: string;
  } | null;
  private?: boolean;
  permissions?: {
    admin: boolean;
    maintain?: boolean;
    push: boolean;
    triage?: boolean;
    pull: boolean;
  };
}

export interface GitHubReleaseAsset {
  id: number;
  name: string;
  size: number;
  download_count: number;
  browser_download_url: string;
}

export interface GitHubRelease {
  id: number;
  tag_name: string;
  name: string | null;
  body: string | null;
  published_at: string;
  html_url: string;
  prerelease: boolean;
  assets: GitHubReleaseAsset[];
}

export interface GitHubCommit {
  sha: string;
  html_url: string;
  commit: {
    message: string;
    author: {
      name: string;
      date: string;
    };
  };
}

export interface AdminSession {
  mode: 'github' | 'local-demo';
  token: string;
  username: string;
  avatarUrl: string;
  repoOwner: string;
  repoName: string;
  branch: string;
}
