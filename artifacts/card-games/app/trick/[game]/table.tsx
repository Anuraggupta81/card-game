import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { createSeoMetadata } from '@/src/seo/metadata';
import TrickTable from '@/src/games/trick-takers/Table';
import TwentyNineTable from '@/src/games/29/Table';

export function generateStaticParams() {
  return ['7-8', '3-2-5', '29'].map((game) => ({ game }));
}

export function generateMetadata(_request: Request | undefined, params: Record<string, string | string[]>) {
  const value = params.game;
  const game = Array.isArray(value) ? value[0] : value;
  return createSeoMetadata(`/trick/${game ?? '7-8'}/table`);
}

export default function TrickTableRoute() {
  const params = useLocalSearchParams<{ game?: string }>();
  if (params.game === '29') return <TwentyNineTable />;
  return <TrickTable />;
}
