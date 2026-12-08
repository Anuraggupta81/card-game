import React from 'react';
import { Platform } from 'react-native';
import { createStructuredData } from './metadata';
import { getAppBasePath } from './urls';

export function SeoStructuredData({ pathname }: { pathname: string }) {
  if (Platform.OS !== 'web') return null;
  const data = createStructuredData(pathname, getAppBasePath(pathname));
  if (!data) return null;

  return React.createElement('script' as unknown as React.ElementType, {
    type: 'application/ld+json',
    dangerouslySetInnerHTML: { __html: JSON.stringify(data).replace(/</g, '\\u003c') },
  });
}
