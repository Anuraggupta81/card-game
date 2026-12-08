import { SEO_ROUTES, type SeoRoute } from './routes';
import { getStoreListingLengthChecks } from './storeListing';
import { getAppBasePath, pathWithBasePath } from './urls';

export type SeoCheck = {
  label: string;
  passed: boolean;
  detail: string;
};

export type SeoRouteScan = {
  path: string;
  title: string;
  checks: SeoCheck[];
};

export type SeoScanReport = {
  routes: SeoRouteScan[];
  storeListing: SeoCheck[];
};

function attributes(tag: string): Record<string, string> {
  const found: Record<string, string> = {};
  const pattern = /([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g;
  for (const match of tag.matchAll(pattern)) {
    found[match[1]!.toLowerCase()] = match[2] ?? match[3] ?? match[4] ?? '';
  }
  return found;
}

function metaContent(html: string, attrName: string, attrValue: string): string {
  for (const match of html.matchAll(/<meta\b[^>]*>/gi)) {
    const attrs = attributes(match[0]);
    if (attrs[attrName]?.toLowerCase() === attrValue.toLowerCase()) return attrs.content ?? '';
  }
  return '';
}

function canonicalHref(html: string): string {
  for (const match of html.matchAll(/<link\b[^>]*>/gi)) {
    const attrs = attributes(match[0]);
    if (attrs.rel?.toLowerCase().split(/\s+/).includes('canonical')) return attrs.href ?? '';
  }
  return '';
}

function pageTitle(html: string): string {
  const match = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  return (match?.[1] ?? '').replace(/<[^>]*>/g, '').trim();
}

function decodeMarkup(value: string): string {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function textLength(value: string): number {
  return Array.from(decodeMarkup(value.trim())).length;
}

function sitemapHasPath(sitemap: string, routePath: string): boolean {
  const locations = [...sitemap.matchAll(/<loc>\s*([\s\S]*?)\s*<\/loc>/gi)].map((match) =>
    decodeMarkup(match[1] ?? ''),
  );
  return locations.some((location) => {
    try {
      return new URL(location, 'https://seo-check.invalid').pathname.replace(/\/+$/, '') === routePath.replace(/\/+$/, '');
    } catch {
      return location === routePath;
    }
  });
}

export function scanSeoHtml(html: string, route: SeoRoute, sitemap: string, basePath = ''): SeoRouteScan {
  const title = pageTitle(html);
  const description = metaContent(html, 'name', 'description');
  const h1Count = [...html.matchAll(/<h1\b/gi)].length;
  const ogImage = metaContent(html, 'property', 'og:image');
  const canonical = canonicalHref(html);
  const imageTags = [...html.matchAll(/<img\b[^>]*>/gi)].map((match) => attributes(match[0]));
  const missingAlt = imageTags.filter((image) => !image.alt?.trim()).length;

  return {
    path: route.path,
    title,
    checks: [
      {
        label: 'Title present · 30–60 characters',
        passed: textLength(title) >= 30 && textLength(title) <= 60,
        detail: `${textLength(title)} characters`,
      },
      {
        label: 'Meta description · 70–160 characters',
        passed: textLength(description) >= 70 && textLength(description) <= 160,
        detail: `${textLength(description)} characters`,
      },
      {
        label: 'Exactly one H1',
        passed: h1Count === 1,
        detail: `${h1Count} found`,
      },
      {
        label: 'Open Graph image present',
        passed: ogImage.trim().length > 0,
        detail: ogImage ? 'Image URL found' : 'No og:image tag',
      },
      {
        label: 'Canonical URL present',
        passed: canonical.trim().length > 0,
        detail: canonical || 'No canonical link',
      },
      {
        label: 'Route listed in sitemap',
        passed: sitemapHasPath(sitemap, pathWithBasePath(route.path, basePath)),
        detail: route.path,
      },
      {
        label: 'Images have alt text',
        passed: missingAlt === 0,
        detail: imageTags.length === 0 ? 'No inline images' : `${missingAlt} missing alt text`,
      },
    ],
  };
}

export function scanStoreListing(): SeoCheck[] {
  return getStoreListingLengthChecks().map((check) => ({
    label: check.label,
    passed: check.passed,
    detail: `${check.value}/${check.limit} characters`,
  }));
}

export async function runSeoScan(fetcher: typeof fetch = fetch): Promise<SeoScanReport> {
  const origin = typeof window === 'undefined' ? '' : window.location?.origin ?? '';
  const basePath = getAppBasePath('/developer/seo-scan');
  const urlFor = (path: string) => {
    const appPath = pathWithBasePath(path, basePath);
    return origin ? new URL(appPath, `${origin}/`).toString() : appPath;
  };
  let sitemap = '';

  try {
    const response = await fetcher(urlFor('/sitemap.xml'));
    if (response.ok) sitemap = await response.text();
  } catch {
    sitemap = '';
  }

  const routes = await Promise.all(
    SEO_ROUTES.map(async (route) => {
      try {
        const response = await fetcher(urlFor(route.path));
        if (!response.ok) {
          return scanSeoHtml('', route, sitemap, basePath);
        }
        return scanSeoHtml(await response.text(), route, sitemap, basePath);
      } catch {
        return scanSeoHtml('', route, sitemap, basePath);
      }
    }),
  );

  return {
    routes,
    storeListing: scanStoreListing(),
  };
}
