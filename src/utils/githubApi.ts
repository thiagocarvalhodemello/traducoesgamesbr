import type {
  GitHubCommit,
  GitHubRelease,
  GitHubRepoData,
  GitHubUser,
  PatchFormat,
  PortalConfig,
  RepoPatchFile,
} from '../types/portal';

const GITHUB_API = 'https://api.github.com';
const CACHE_TTL_MS = 5 * 60 * 1000;
const CONFIG_FILE_PATH = 'public/data/portal-config.json';

export function base64ToUtf8(base64: string): string {
  const clean = base64.replace(/\s/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder('utf-8').decode(bytes);
}

export function utf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function getHeaders(token?: string): HeadersInit {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
  };
  if (token?.trim()) {
    headers.Authorization = `Bearer ${token.trim()}`;
  }
  return headers;
}

function readCache<T>(key: string): T | null {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { ts: number; data: T };
    if (Date.now() - parsed.ts > CACHE_TTL_MS) {
      sessionStorage.removeItem(key);
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  }
}

function writeCache<T>(key: string, data: T): void {
  try {
    sessionStorage.setItem(key, JSON.stringify({ ts: Date.now(), data }));
  } catch {
    // Ignore quota errors
  }
}

async function fetchGitHubJson<T>(
  path: string,
  token?: string,
  useCache = true,
): Promise<T> {
  const cacheKey = `tgt_gh_cache:${path}`;
  if (useCache && !token) {
    const cached = readCache<T>(cacheKey);
    if (cached !== null) return cached;
  }

  const res = await fetch(`${GITHUB_API}${path}`, {
    headers: getHeaders(token),
  });

  if (!res.ok) {
    let message = `Erro GitHub (${res.status})`;
    if (res.status === 401) {
      message = 'Token do GitHub inválido ou expirado (401).';
    } else if (res.status === 403) {
      message =
        'Limite de requisições da API do GitHub atingido ou permissão negada (403).';
    } else if (res.status === 404) {
      message = 'Repositório ou recurso não encontrado no GitHub (404).';
    }
    throw new Error(message);
  }

  const data = (await res.json()) as T;
  if (useCache && !token) {
    writeCache(cacheKey, data);
  }
  return data;
}

export function detectRepoFromLocation(): {
  owner: string;
  repo: string;
} {
  if (typeof window === 'undefined') {
    return { owner: '', repo: 'traducoesgamesbr' };
  }
  const host = window.location.hostname.toLowerCase();
  const segments = window.location.pathname.split('/').filter(Boolean);
  let owner = '';
  let repo = 'traducoesgamesbr';

  if (host.endsWith('.github.io')) {
    owner = host.replace('.github.io', '');
    if (segments.length > 0) {
      repo = segments[0];
    }
  }
  return { owner, repo };
}

export async function fetchRepoDetails(
  owner: string,
  repo: string,
  token?: string,
): Promise<GitHubRepoData> {
  return fetchGitHubJson<GitHubRepoData>(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
    token,
  );
}

export async function fetchRepoReleases(
  owner: string,
  repo: string,
  token?: string,
): Promise<GitHubRelease[]> {
  return fetchGitHubJson<GitHubRelease[]>(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/releases?per_page=5`,
    token,
  );
}

export async function fetchRepoCommits(
  owner: string,
  repo: string,
  token?: string,
): Promise<GitHubCommit[]> {
  return fetchGitHubJson<GitHubCommit[]>(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/commits?per_page=6`,
    token,
  );
}

function rewriteRelativeReadmeUrls(
  markdown: string,
  owner: string,
  repo: string,
  branch: string,
): string {
  const rawBase = `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/`;

  // Markdown image syntax ![alt](relative/path)
  const withMdImages = markdown.replace(
    /!\[([^\]]*)\]\((?!https?:\/\/|data:|#)([^)]+)\)/gi,
    (_match, alt: string, relPath: string) => {
      const cleaned = relPath.trim().replace(/^\.\//, '').replace(/^\//, '');
      return `![${alt}](${rawBase}${cleaned})`;
    },
  );

  // HTML img src="relative/path"
  return withMdImages.replace(
    /(<img\b[^>]*\bsrc=["'])(?!https?:\/\/|data:)([^"']+)(["'])/gi,
    (_match, prefix: string, relPath: string, suffix: string) => {
      const cleaned = relPath.trim().replace(/^\.\//, '').replace(/^\//, '');
      return `${prefix}${rawBase}${cleaned}${suffix}`;
    },
  );
}

export async function fetchRepoReadme(
  owner: string,
  repo: string,
  defaultBranch: string,
  token?: string,
): Promise<string> {
  const payload = await fetchGitHubJson<{
    content?: string;
    encoding?: string;
  }>(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/readme`,
    token,
  );
  if (!payload.content) return '';
  const decoded = base64ToUtf8(payload.content);
  return rewriteRelativeReadmeUrls(decoded, owner, repo, defaultBranch || 'main');
}

export async function fetchUserRepos(
  username: string,
  token?: string,
): Promise<GitHubRepoData[]> {
  const cleanUser = username.trim();
  if (token?.trim()) {
    const authRepos = await fetchGitHubJson<GitHubRepoData[]>(
      '/user/repos?affiliation=owner,collaborator&sort=updated&per_page=100',
      token,
      false,
    );
    if (!cleanUser) return authRepos;
    const filtered = authRepos.filter(
      (r) => r.owner.login.toLowerCase() === cleanUser.toLowerCase(),
    );
    if (filtered.length > 0) return filtered;
  }

  if (!cleanUser) {
    throw new Error('Informe o nome de usuário do GitHub para buscar repositórios.');
  }

  return fetchGitHubJson<GitHubRepoData[]>(
    `/users/${encodeURIComponent(cleanUser)}/repos?sort=updated&per_page=100`,
    token,
    false,
  );
}

export async function verifyAdminAccess(
  token: string,
  repoOwner: string,
  repoName: string,
): Promise<{ user: GitHubUser; repo: GitHubRepoData }> {
  const cleanToken = token.trim();
  const cleanOwner = repoOwner.trim();
  const cleanRepo = repoName.trim();

  if (!cleanToken) {
    throw new Error('Informe o Personal Access Token (PAT) do GitHub.');
  }
  if (!cleanOwner || !cleanRepo) {
    throw new Error('Informe o usuário (owner) e o nome do repositório do portal.');
  }

  const user = await fetchGitHubJson<GitHubUser>('/user', cleanToken, false);
  const repo = await fetchGitHubJson<GitHubRepoData>(
    `/repos/${encodeURIComponent(cleanOwner)}/${encodeURIComponent(cleanRepo)}`,
    cleanToken,
    false,
  );

  const canWrite = Boolean(repo.permissions?.push || repo.permissions?.admin);
  if (!canWrite) {
    throw new Error(
      `O usuário "${user.login}" não possui permissão de escrita (push/admin) em ${cleanOwner}/${cleanRepo}. Apenas o dono autorizado pode gerenciar o portal.`,
    );
  }

  return { user, repo };
}

export async function commitPortalConfig(
  token: string,
  repoOwner: string,
  repoName: string,
  branch: string,
  config: PortalConfig,
  commitMessage = 'chore(portal): atualiza configurações pelo Painel ADM',
): Promise<{ commitSha: string; commitUrl: string }> {
  const cleanOwner = repoOwner.trim();
  const cleanRepo = repoName.trim();
  const cleanBranch = branch.trim() || 'main';
  const endpoint = `${GITHUB_API}/repos/${encodeURIComponent(cleanOwner)}/${encodeURIComponent(cleanRepo)}/contents/${CONFIG_FILE_PATH}`;

  let currentSha: string | undefined;
  const getRes = await fetch(`${endpoint}?ref=${encodeURIComponent(cleanBranch)}`, {
    headers: getHeaders(token),
  });

  if (getRes.ok) {
    const existing = (await getRes.json()) as { sha?: string };
    currentSha = existing.sha;
  } else if (getRes.status !== 404) {
    throw new Error(`Não foi possível consultar ${CONFIG_FILE_PATH} (${getRes.status}).`);
  }

  const updatedPayload: PortalConfig = {
    ...config,
    updatedAt: new Date().toISOString(),
  };

  const jsonContent = `${JSON.stringify(updatedPayload, null, 2)}\n`;
  const body = {
    message: commitMessage,
    content: utf8ToBase64(jsonContent),
    branch: cleanBranch,
    ...(currentSha ? { sha: currentSha } : {}),
  };

  const putRes = await fetch(endpoint, {
    method: 'PUT',
    headers: {
      ...getHeaders(token),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!putRes.ok) {
    const errText = await putRes.text();
    throw new Error(
      `Falha ao salvar no GitHub (${putRes.status}). Verifique se o token tem permissão Contents: Read & write. Detalhes: ${errText}`,
    );
  }

  const result = (await putRes.json()) as {
    commit: { sha: string; html_url: string };
  };

  return {
    commitSha: result.commit.sha,
    commitUrl: result.commit.html_url,
  };
}

function detectPatchExtension(fileName: string): PatchFormat | null {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.bps')) return 'bps';
  if (lower.endsWith('.ips')) return 'ips';
  if (lower.endsWith('.ups')) return 'ups';
  if (
    lower.endsWith('.xdelta') ||
    lower.endsWith('.xdelta3') ||
    lower.endsWith('.vcdiff')
  ) {
    return 'xdelta';
  }
  return null;
}

function encodeRepoPath(path: string): string {
  return path
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

interface GitTreeResponse {
  tree: Array<{
    path: string;
    type: string;
    size?: number;
  }>;
}

/**
 * Descobre arquivos de patch (.bps, .xdelta, .ips, .ups) diretamente na árvore
 * do repositório (via raw.githubusercontent.com) e também nas Releases.
 */
export async function fetchRepoPatchFiles(
  owner: string,
  repo: string,
  token?: string,
): Promise<{ defaultBranch: string; patches: RepoPatchFile[] }> {
  const repoDetails = await fetchRepoDetails(owner, repo, token);
  const defaultBranch = repoDetails.default_branch || 'main';

  const [treeRes, releases] = await Promise.all([
    fetchGitHubJson<GitTreeResponse>(
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/trees/${encodeURIComponent(defaultBranch)}?recursive=1`,
      token,
    ).catch(() => ({ tree: [] })),
    fetchRepoReleases(owner, repo, token).catch(() => []),
  ]);

  const patches: RepoPatchFile[] = [];
  const seenNames = new Set<string>();

  for (const item of treeRes.tree) {
    if (item.type !== 'blob') continue;
    const format = detectPatchExtension(item.path);
    if (!format) continue;

    const name = item.path.split('/').pop() || item.path;
    seenNames.add(name.toLowerCase());
    patches.push({
      name,
      path: item.path,
      size: item.size ?? 0,
      format,
      source: 'repo',
      downloadUrl: `https://raw.githubusercontent.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/${encodeURIComponent(defaultBranch)}/${encodeRepoPath(item.path)}`,
    });
  }

  for (const rel of releases) {
    for (const asset of rel.assets) {
      const format = detectPatchExtension(asset.name);
      if (!format) continue;
      if (seenNames.has(asset.name.toLowerCase())) continue;

      seenNames.add(asset.name.toLowerCase());
      patches.push({
        name: asset.name,
        path: asset.name,
        size: asset.size,
        format,
        source: 'release',
        downloadUrl: asset.browser_download_url,
        releaseTag: rel.tag_name,
      });
    }
  }

  return { defaultBranch, patches };
}

export async function downloadBinaryWithProgress(
  url: string,
  onProgress?: (loaded: number, total: number) => void,
): Promise<Uint8Array> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Falha ao baixar arquivo de patch (HTTP ${response.status}).`);
  }

  const total = Number(response.headers.get('content-length') || 0);
  if (!response.body) {
    const buffer = await response.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    onProgress?.(bytes.length, bytes.length);
    return bytes;
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let loaded = 0;

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      loaded += value.length;
      onProgress?.(loaded, total);
    }
  }

  const combined = new Uint8Array(loaded);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.length;
  }
  return combined;
}
