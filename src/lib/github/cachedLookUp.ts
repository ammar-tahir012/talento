import { lookUpGitHub } from './facts';
import type { GitHubLookup } from './facts';

const CACHE_MS = 10 * 60 * 1000;
const CACHE_SIZE = 500;

export type LookUp = (username: string) => Promise<GitHubLookup>;

/** Keeps answers for ten minutes, since every CV of a batch is often ranked several times. Failures are not kept. */
export function cachedLookUp(lookUp: LookUp, now: () => number = Date.now): LookUp {
  const kept = new Map<string, { until: number; answer: Promise<GitHubLookup> }>();
  return (username) => {
    const key = username.toLowerCase();
    const known = kept.get(key);
    if (known && known.until > now()) {
      return known.answer;
    }
    const answer = lookUp(username);
    kept.delete(key);
    kept.set(key, { until: now() + CACHE_MS, answer });
    if (kept.size > CACHE_SIZE) {
      kept.delete(kept.keys().next().value!);
    }
    void answer.then((result) => {
      if (result.status === 'unavailable' && kept.get(key)?.answer === answer) {
        kept.delete(key);
      }
    });
    return answer;
  };
}

/** The lookup Talento's server uses, for its MCP server and for a ranking on Talento's own AI. */
export const lookUpAccount = cachedLookUp((username) => lookUpGitHub(username, { token: process.env.GITHUB_TOKEN }));
