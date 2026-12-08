import { getSeoRoute } from './routes';
import { getRulesPage } from './rules';
import { getAppBasePath, SHARE_IMAGE_PATH, seoUrl } from './urls';

const APP_NAME = 'Card Games';
const THEME_COLOR = '#6EAA7A';

export function createStructuredData(pathname: string, basePath = getAppBasePath(pathname)) {
  const route = getSeoRoute(pathname);
  if (!route) return null;

  if (route.kind === 'home') {
    return {
      '@context': 'https://schema.org',
      '@type': 'VideoGame',
      name: APP_NAME,
      description: route.description,
      url: seoUrl(route.path, undefined, basePath),
      gamePlatform: 'Android',
      operatingSystem: 'Android',
      applicationCategory: 'GameApplication',
      genre: 'Card game',
      isAccessibleForFree: true,
      inLanguage: 'en',
    };
  }

  if (route.kind === 'rules' && route.slug) {
    const page = getRulesPage(route.slug);
    return {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: route.h1,
      description: route.description,
      url: seoUrl(route.path, undefined, basePath),
      articleSection: 'Card game rules',
      articleBody: page?.sections
        .map((section) => `${section.heading}. ${section.paragraphs.join(' ')}`)
        .join(' '),
      datePublished: '2026-12-07',
      dateModified: '2026-12-07',
      inLanguage: 'en',
      publisher: { '@type': 'Organization', name: APP_NAME },
    };
  }

  return {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: route.title,
    description: route.description,
    url: seoUrl(route.path, undefined, basePath),
    inLanguage: 'en',
  };
}

export function createSeoMetadata(pathname: string) {
  const route = getSeoRoute(pathname);
  const basePath = getAppBasePath(pathname);
  const canonical = route ? seoUrl(route.path, undefined, basePath) : seoUrl('/', undefined, basePath);
  const description = route?.description ?? 'Private development tools for the Card Games web preview.';
  const title = route?.title ?? `${APP_NAME} Developer Tools`;
  const image = seoUrl(SHARE_IMAGE_PATH, undefined, basePath);

  return {
    title,
    description,
    applicationName: APP_NAME,
    robots: route ? 'index,follow' : 'noindex,nofollow',
    alternates: route ? { canonical } : undefined,
    openGraph: route
      ? {
          title,
          description,
          url: canonical,
          siteName: APP_NAME,
          locale: 'en_US',
          type: route.kind === 'rules' ? 'article' : 'website',
          images: [{ url: image, width: 1200, height: 630, type: 'image/png', alt: 'Card Games: free offline card play with points only' }],
        }
      : undefined,
    twitter: route
      ? {
          card: 'summary_large_image' as const,
          title,
          description,
          images: [{ url: image, alt: 'Card Games: free offline card play with points only' }],
        }
      : undefined,
    manifest: seoUrl('/manifest.webmanifest', undefined, basePath),
    icons: { icon: seoUrl('/favicon.ico', undefined, basePath) },
    other: { 'theme-color': THEME_COLOR },
  };
}
