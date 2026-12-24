'use client';

// Chooses who ranks the CVs: Talento's own Gemini keys, or the AI account the recruiter connects.

import { ConnectButton, useAiConnect } from '@tensorpass/aiconnect-react';

export type AiEngine = 'talento' | 'own';

const ENGINES: { id: AiEngine; label: string }[] = [
  { id: 'talento', label: 'Talento AI' },
  { id: 'own', label: 'My own AI' },
];

interface AiEngineSwitchProps {
  engine: AiEngine;
  disabled: boolean;
  onChange: (engine: AiEngine) => void;
}

export function AiEngineSwitch({ engine, disabled, onChange }: AiEngineSwitchProps) {
  const { state, openPicker } = useAiConnect();
  return (
    <div className="flex flex-col gap-2 shrink-0">
      <div className="flex flex-wrap items-center gap-2">
        <div role="radiogroup" aria-label="AI that ranks the CVs" className="flex p-0.5 rounded-lg bg-black/40 border border-white/10">
          {ENGINES.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={engine === id}
              disabled={disabled}
              onClick={() => onChange(id)}
              className={`px-2.5 py-1 rounded-md text-[10px] font-semibold transition cursor-pointer disabled:cursor-not-allowed ${
                engine === id ? 'bg-white text-black' : 'text-white/60 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        {engine === 'own' && (state.status === 'connected' ? (
          <button
            type="button"
            onClick={openPicker}
            className="text-[10px] px-2 py-1 rounded-md border border-emerald-500/30 bg-emerald-950/30 text-emerald-300 font-medium cursor-pointer"
          >
            Connected: {state.providerName}{state.model ? `, ${state.model}` : ''}
          </button>
        ) : (
          <ConnectButton />
        ))}
      </div>
      {engine === 'own' && (
        <p className="text-[10px] text-white/50 leading-relaxed">
          CV text goes from this browser to your AI account and never to Talento&apos;s server. Only GitHub usernames
          are sent to Talento, to read their public profiles.
        </p>
      )}
    </div>
  );
}
