import React from 'react';
import { Head } from 'expo-router/head';
import { getSeoRoute } from './routes';
import { getAppBasePath, SHARE_IMAGE_PATH, seoUrl } from './urls';

const APP_NAME = 'Card Games';
export function SeoHead({ pathname }: { pathname: string }) {
  const route = getSeoRoute(pathname);
  const basePath = getAppBasePath(pathname);
  const title = route?.title ?? `${APP_NAME} Developer Tools`;
  const description = route?.description ?? 'Private development tools for the Card Games web preview.';
  const canonical = route ? seoUrl(route.path, undefined, basePath) : seoUrl('/', undefined, basePath);
  const image = seoUrl(SHARE_IMAGE_PATH, undefined, basePath);

  return (
    <Head>
      <title>{title}</title>
      <meta name="description" content={description} />
      {!route && <meta name="robots" content="noindex,nofollow" />}
      <meta name="theme-color" content="#6EAA7A" />
      <style>{`
        :where(button, [role="button"], [role="switch"], [role="radio"], [role="checkbox"], a, input, select):focus-visible {
          outline: 3px solid #63300F;
          outline-offset: 3px;
          border-radius: 4px;
        }
        @media (prefers-reduced-motion: reduce) {
          *, *::before, *::after {
            scroll-behavior: auto !important;
            animation-duration: 0.01ms !important;
            animation-iteration-count: 1 !important;
            transition-duration: 0.01ms !important;
          }
        }
      `}</style>
      <link rel="icon" href={seoUrl('/favicon.ico', undefined, basePath)} />
      <link rel="manifest" href={seoUrl('/manifest.webmanifest', undefined, basePath)} />
      {route && <link rel="canonical" href={canonical} />}
      {route && <meta property="og:title" content={title} />}
      {route && <meta property="og:description" content={description} />}
      {route && <meta property="og:url" content={canonical} />}
      {route && <meta property="og:type" content={route.kind === 'rules' ? 'article' : 'website'} />}
      {route && <meta property="og:site_name" content={APP_NAME} />}
      {route && <meta property="og:locale" content="en_US" />}
      {route && <meta property="og:image" content={image} />}
      {route && <meta property="og:image:width" content="1200" />}
      {route && <meta property="og:image:height" content="630" />}
      {route && <meta property="og:image:type" content="image/png" />}
      {route && <meta name="twitter:card" content="summary_large_image" />}
      {route && <meta name="twitter:title" content={title} />}
      {route && <meta name="twitter:description" content={description} />}
      {route && <meta name="twitter:image" content={image} />}
    </Head>
  );
}
