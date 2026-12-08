const configuredOrigin = (process.env.EXPO_PUBLIC_SEO_ORIGIN ?? '').replace(/\/+$/, '');
const configuredBasePath = process.env.EXPO_PUBLIC_SEO_BASE_PATH ?? '';

function getRuntimeOrigin(): string {
  if (configuredOrigin) return configuredOrigin;
  if (typeof window !== 'undefined' && window.location?.origin) return window.location.origin;
  return '';
}

export function normalizeBasePath(basePath: string): string {
  const normalized = `/${basePath.trim().replace(/^\/+|\/+$/g, '')}`;
  return normalized === '/' ? '' : normalized;
}

export function pathWithBasePath(path: string, basePath = ''): string {
  const prefix = normalizeBasePath(basePath);
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${prefix}${normalizedPath}` || '/';
}

export function inferBasePath(currentPath: string, routePath: string): string {
  const current = currentPath.split(/[?#]/, 1)[0]?.replace(/\/+$/, '') || '/';
  const route = routePath.split(/[?#]/, 1)[0]?.replace(/\/+$/, '') || '/';
  if (route === '/') return normalizeBasePath(current);
  if (current === route) return '';
  if (current.endsWith(route)) return normalizeBasePath(current.slice(0, -route.length));
  return '';
}

export function getAppBasePath(routePath: string): string {
  if (configuredBasePath.trim()) return normalizeBasePath(configuredBasePath);
  if (typeof window !== 'undefined' && window.location?.pathname) {
    return inferBasePath(window.location.pathname, routePath);
  }
  return '';
}

export function seoUrl(path: string, origin = getRuntimeOrigin(), basePath = configuredBasePath): string {
  const appPath = pathWithBasePath(path, basePath);
  if (!origin) return appPath;
  return new URL(appPath, `${origin.replace(/\/+$/, '')}/`).toString();
}

export const SHARE_IMAGE_PATH = '/card-games-share.png';
