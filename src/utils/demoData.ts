import type {
  GitHubCommit,
  GitHubRelease,
  GitHubRepoData,
  ProjectEntry,
} from '../types/portal';

export function getDemoRepoData(project: ProjectEntry): {
  repo: GitHubRepoData;
  releases: GitHubRelease[];
  commits: GitHubCommit[];
  readme: string;
} {
  const now = new Date().toISOString();
  const repo: GitHubRepoData = {
    id: 999000 + project.order,
    name: project.repoName,
    full_name: `${project.repoOwner}/${project.repoName}`,
    owner: {
      login: project.repoOwner,
      avatar_url: '',
    },
    html_url: `https://github.com/${project.repoOwner}/${project.repoName}`,
    description: project.customSummary,
    stargazers_count: 42 + project.order * 11,
    forks_count: 8 + project.order * 3,
    open_issues_count: 1,
    language: 'Assembly / Python',
    topics: project.tags.map((t) => t.toLowerCase().replace(/\s+/g, '-')),
    default_branch: 'main',
    updated_at: now,
    pushed_at: now,
    license: {
      name: 'MIT License',
      spdx_id: 'MIT',
    },
  };

  const releases: GitHubRelease[] = [
    {
      id: 1001 + project.order,
      tag_name: 'v1.0-ptbr',
      name: `${project.displayName} — Patch PT-BR v1.0`,
      body: 'Patch demonstrativo exibido apenas para projetos marcados como exemplo. Conecte seu repositório real do GitHub pelo Painel ADM.',
      published_at: now,
      html_url: `https://github.com/${project.repoOwner}/${project.repoName}/releases`,
      prerelease: false,
      assets: [
        {
          id: 5001,
          name: `${project.repoName}-v1.0-ptbr.bps`,
          size: 245760,
          download_count: 318,
          browser_download_url: `https://github.com/${project.repoOwner}/${project.repoName}`,
        },
      ],
    },
  ];

  const commits: GitHubCommit[] = [
    {
      sha: 'a7f3c91b42d08e',
      html_url: `https://github.com/${project.repoOwner}/${project.repoName}`,
      commit: {
        message: 'feat(pt-br): revisão final de diálogos e tabela de acentuação VWF',
        author: {
          name: 'Thiago Games Traduções',
          date: now,
        },
      },
    },
    {
      sha: '4d21e80c91a3f2',
      html_url: `https://github.com/${project.repoOwner}/${project.repoName}`,
      commit: {
        message: 'fix(menus): ajuste de ponteiros na tela de inventário',
        author: {
          name: 'Thiago Games Traduções',
          date: now,
        },
      },
    },
  ];

  const readme = `# ${project.displayName}

> **Modo Demonstração:** Este card é um projeto de exemplo. Assim que você conectar seus repositórios reais do GitHub pelo **Painel ADM**, esta página exibirá automaticamente o **README.md**, **Releases**, **Commits** e **Estatísticas** reais do seu repositório!

## Sobre a Tradução
${project.customSummary}

- **Plataforma:** ${project.platform}
- **Progresso:** ${project.progress}% (${project.status})
- **Comunidade:** Thiago Games Traduções — **ADM Grupo Retrogamer POA**

## Como Aplicar o Patch
1. Baixe o arquivo \`.bps\` ou \`.ips\` na seção **Releases & Downloads** acima.
2. Utilize um aplicador como **Flips (Floating IPS)** ou **RomPatcher.js** com a ROM original compatível (verifique o hash CRC32/SHA-1).
3. Carregue no seu console real via Everdrive/ODE ou emulador favorito e bom jogo!
`;

  return { repo, releases, commits, readme };
}
