import { describe, expect, it } from '@jest/globals';
import { createSitemapXml, RULES_ROUTES, SEO_ROUTES } from './routes';
import { createSeoMetadata } from './metadata';
import { RULES_PAGES } from './rules';
import { runSeoScan, scanSeoHtml, scanStoreListing } from './scan';
import { STORE_LISTING } from './storeListing';
import { inferBasePath, pathWithBasePath } from './urls';

function makePageHtml(route: (typeof SEO_ROUTES)[number]): string {
  const metadata = createSeoMetadata(route.path);
  const image = metadata.openGraph?.images?.[0];
  const imageUrl = typeof image === 'string' ? image : image?.url ?? '';
  const canonical = metadata.alternates?.canonical ?? '';
  return `<!doctype html><html lang="en"><head>
    <title>${metadata.title}</title>
    <meta name="description" content="${metadata.description}">
    <meta property="og:image" content="${imageUrl}">
    <link rel="canonical" href="${canonical}">
  </head><body><h1>${route.h1}</h1></body></html>`;
}

describe('SEO route scan', () => {
  const sitemap = createSitemapXml();

  it('includes a crawlable rules route for every game in the sitemap', () => {
    const expected = ['solitaire', 'teen-patti', '13-patti', '17-patti', '7-8', '3-2-5', '29', 'dehla-pakad'];
    expect(RULES_ROUTES.map((route) => route.slug)).toEqual(expected);
    for (const slug of expected) {
      expect(sitemap).toContain(`/rules/${slug}`);
      const page = RULES_PAGES.find((item) => item.slug === slug);
      expect(page?.sections.map((section) => section.heading)).toEqual([
        'Players', 'Cards', 'Deal', 'Play', 'Scoring',
      ]);
    }
  });

  it('passes every public route and store listing check', () => {
    expect(SEO_ROUTES).toHaveLength(27);
    const results = SEO_ROUTES.map((route) => scanSeoHtml(makePageHtml(route), route, sitemap));

    for (const result of results) {
      expect(result.checks.filter((check) => !check.passed)).toEqual([]);
    }
    expect(scanStoreListing().filter((check) => !check.passed)).toEqual([]);
    expect(new Set(SEO_ROUTES.map((route) => route.title)).size).toBe(SEO_ROUTES.length);
  });

  it('runs the reusable scan across all rendered route responses', async () => {
    const fetcher = async (input: RequestInfo | URL) => {
      const pathname = new URL(String(input), 'https://seo-check.invalid').pathname;
      if (pathname.endsWith('/sitemap.xml')) {
        return { ok: true, text: async () => sitemap } as Response;
      }
      const route = SEO_ROUTES.find((item) => item.path === pathname);
      return {
        ok: Boolean(route),
        text: async () => route ? makePageHtml(route) : '',
      } as Response;
    };

    const report = await runSeoScan(fetcher as typeof fetch);
    expect(report.routes).toHaveLength(SEO_ROUTES.length);
    expect(report.routes.flatMap((route) => route.checks).filter((check) => !check.passed)).toEqual([]);
    expect(report.storeListing.filter((check) => !check.passed)).toEqual([]);
  });

  it('fails routes with duplicate headings and images without alt text', () => {
    const route = SEO_ROUTES[0]!;
    const brokenHtml = makePageHtml(route).replace(
      '</body>',
      '<h1>Another heading</h1><img src="/card-games-share.png"></body>',
    );
    const result = scanSeoHtml(brokenHtml, route, sitemap);

    expect(result.checks.find((check) => check.label === 'Exactly one H1')?.passed).toBe(false);
    expect(result.checks.find((check) => check.label === 'Images have alt text')?.passed).toBe(false);
  });

  it('keeps public SEO copy focused on free, offline, points-only play', () => {
    const copy = [
      ...SEO_ROUTES.map((route) => `${route.title} ${route.description}`),
      ...RULES_PAGES.flatMap((page) => page.sections.flatMap((section) => section.paragraphs)),
      ...Object.values(STORE_LISTING),
    ].join(' ');

    expect(copy).not.toMatch(/\b(?:bet(?:ting)?|wager(?:ing)?|gambl(?:e|ing)|chips?|real money|monetary)\b/i);
  });

  it('keeps preview URLs and sitemap routes inside a deployment base path', () => {
    expect(inferBasePath('/mobile/rules/solitaire', '/rules/solitaire')).toBe('/mobile');
    expect(pathWithBasePath('/card-games-share.png', '/mobile/')).toBe('/mobile/card-games-share.png');

    const basePath = '/mobile/';
    const sitemapWithBase = createSitemapXml('', basePath);
    const result = SEO_ROUTES.map((route) =>
      scanSeoHtml(makePageHtml(route), route, sitemapWithBase, basePath),
    );
    expect(result.flatMap((route) => route.checks).filter((check) => check.label === 'Route listed in sitemap' && !check.passed))
      .toEqual([]);
  });
});
