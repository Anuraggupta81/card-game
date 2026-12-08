import routeData from './routes.json';
import { pathWithBasePath } from './urls';

export type SeoRouteKind = 'home' | 'rules' | 'page';

export type SeoRoute = {
  key: string;
  path: string;
  kind: SeoRouteKind;
  slug?: string;
  title: string;
  description: string;
  h1: string;
};

export const SEO_ROUTES = routeData.routes as SeoRoute[];
export const RULES_ROUTES = SEO_ROUTES.filter((route) => route.kind === 'rules');

export function createSitemapXml(origin = '', basePath = ''): string {
  const base = origin.trim().replace(/\/+$/, '');
  const entries = SEO_ROUTES.map((route) => {
    const routePath = pathWithBasePath(route.path, basePath);
    const location = base ? new URL(routePath, `${base}/`).toString() : routePath;
    const escaped = location
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;');
    return `  <url><loc>${escaped}</loc></url>`;
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries,
    '</urlset>',
    '',
  ].join('\n');
}

export function normalizeRoutePath(path: string): string {
  const cleanPath = path.split('?')[0]?.split('#')[0] ?? '/';
  if (cleanPath === '/') return '/';
  return cleanPath.replace(/\/+$/, '');
}

export function getSeoRoute(path: string): SeoRoute | undefined {
  const normalizedPath = normalizeRoutePath(path);
  return SEO_ROUTES.find((route) => route.path === normalizedPath);
}
