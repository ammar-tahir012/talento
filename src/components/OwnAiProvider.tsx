'use client';

import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { AiConnect } from '@tensorpass/aiconnect';
import { AiConnectProvider } from '@tensorpass/aiconnect-react';
import '@tensorpass/aiconnect-react/styles.css';

// `freeAnswers` stays off: free models may train on what they read, and a question here carries people's CVs.
const client = new AiConnect({
  siteKey: process.env.NEXT_PUBLIC_TENSORPASS_SITE_KEY,
  signInCallback: '/aiconnect/callback',
  freeAnswers: false,
});

const SIGN_IN_ANSWER = ['code', 'state', 'error', 'error_description', 'error_uri', 'iss'];

// A browser that blocks the sign in's popup signs in within the tab and comes back with the answer in the address. The
// client reads the answer and takes it out, and then Next.js puts back the address it started with.
function useAddressWithoutSignIn() {
  const router = useRouter();
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.has('state')) {
      SIGN_IN_ANSWER.forEach((name) => url.searchParams.delete(name));
      router.replace(`${url.pathname}${url.search}${url.hash}`, { scroll: false });
    }
  }, [router]);
}

export function OwnAiProvider({ children }: { children: ReactNode }) {
  useAddressWithoutSignIn();
  return <AiConnectProvider client={client} locale="en">{children}</AiConnectProvider>;
}
