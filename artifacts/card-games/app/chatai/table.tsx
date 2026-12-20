import React from 'react';
import ChataiTable from '@/src/games/chatai/Table';
import { createSeoMetadata } from '@/src/seo/metadata';

export function generateMetadata() {
  return createSeoMetadata('/chatai/table');
}

export default function ChataiRoute() {
  return <ChataiTable />;
}
