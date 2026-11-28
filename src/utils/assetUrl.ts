/**
 * Resolve caminhos de imagem/arquivo relativos (ex: ./images/cover.svg)
 * respeitando o BASE_URL do Vite tanto em dev (/) quanto no GitHub Pages (/traducoesgamesbr/).
 */
export function resolveAssetUrl(url: string | undefined | null): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed) return '';

  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:')
  ) {
    return trimmed;
  }

  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;

  if (trimmed.startsWith('./')) {
    return `${normalizedBase}${trimmed.slice(2)}`;
  }
  if (trimmed.startsWith('/')) {
    return `${normalizedBase}${trimmed.slice(1)}`;
  }
  return `${normalizedBase}${trimmed}`;
}
