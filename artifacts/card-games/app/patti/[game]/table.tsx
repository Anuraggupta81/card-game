import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import TeenPattiTable from '@/src/games/teen-patti/Table';
import ArrangementTable from '@/src/games/arrangement/Table';
import { createSeoMetadata } from '@/src/seo/metadata';

export function generateStaticParams() {
  return ['teen-patti', '13-patti', '17-patti'].map((game) => ({ game }));
}

export function generateMetadata(_request: Request | undefined, params: Record<string, string | string[]>) {
  const value = params.game;
  const game = Array.isArray(value) ? value[0] : value;
  return createSeoMetadata(`/patti/${game ?? 'teen-patti'}/table`);
}

export default function PattiTableRoute() {
  const params = useLocalSearchParams<{ game?: string }>();
  return params.game === 'teen-patti' ? <TeenPattiTable /> : <ArrangementTable />;
}
