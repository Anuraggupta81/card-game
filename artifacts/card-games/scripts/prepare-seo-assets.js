const fs = require('fs');
const path = require('path');

const projectRoot = path.resolve(__dirname, '..');
const publicDir = path.join(projectRoot, 'public');
const routeConfig = JSON.parse(
  fs.readFileSync(path.join(projectRoot, 'src/seo/routes.json'), 'utf8'),
);
const origin = (process.env.EXPO_PUBLIC_SEO_ORIGIN || '').trim().replace(/\/+$/, '');
const configuredBasePath = process.env.EXPO_PUBLIC_SEO_BASE_PATH ?? '';
const basePath = `/${configuredBasePath.trim().replace(/^\/+|\/+$/g, '')}`.replace(/^\/$/, '');
const withBasePath = (routePath) => `${basePath}${routePath.startsWith('/') ? routePath : `/${routePath}`}`;
const escapeXml = (value) =>
  value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n` +
  `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  routeConfig.routes
    .map((route) => {
      const routePath = withBasePath(route.path);
      const location = origin ? new URL(routePath, `${origin}/`).toString() : routePath;
      return `  <url><loc>${escapeXml(location)}</loc></url>`;
    })
    .join('\n') +
  '\n</urlset>\n';

const sitemapUrl = origin ? `${origin}${basePath}/sitemap.xml` : '';
const robots = `User-agent: *\nAllow: /\n${sitemapUrl ? `Sitemap: ${sitemapUrl}\n` : ''}`;

fs.mkdirSync(publicDir, { recursive: true });
fs.writeFileSync(path.join(publicDir, 'sitemap.xml'), sitemap);
fs.writeFileSync(path.join(publicDir, 'robots.txt'), robots);
console.log(
  `Prepared SEO files for ${routeConfig.routes.length} routes` +
    (origin ? ` at ${origin}${basePath}` : ' with relative URLs (set EXPO_PUBLIC_SEO_ORIGIN for absolute URLs)'),
);
