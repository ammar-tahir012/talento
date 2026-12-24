'use client';

// Where a sign in to an AI account comes back to. The page hands the answer to the one that opened it and closes.

import { useEffect } from 'react';
import { finishSignIn } from '@tensorpass/aiconnect/callback';

export default function SignInCallback() {
  useEffect(() => {
    void finishSignIn();
  }, []);
  return <p className="p-6 text-sm">Signing in. You can close this window if it stays open.</p>;
}
