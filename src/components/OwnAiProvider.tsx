'use client';

import type { ReactNode } from 'react';
import { AiConnect } from '@tensorpass/aiconnect';
import { AiConnectProvider } from '@tensorpass/aiconnect-react';
import '@tensorpass/aiconnect-react/styles.css';

// `freeAnswers` stays off: free models may train on what they read, and a question here carries people's CVs.
const client = new AiConnect({
  siteKey: process.env.NEXT_PUBLIC_TENSORPASS_SITE_KEY,
  signInCallback: '/aiconnect/callback',
  freeAnswers: false,
});

export function OwnAiProvider({ children }: { children: ReactNode }) {
  return <AiConnectProvider client={client} locale="en">{children}</AiConnectProvider>;
}
