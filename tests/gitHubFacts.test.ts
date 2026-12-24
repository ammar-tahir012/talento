import { describe, expect, test, vi } from 'vitest';
import { lookUpGitHub } from '@/lib/github/facts';
import { cachedLookUp } from '@/lib/github/cachedLookUp';

const user = { login: 'octocat', html_url: 'https://github.com/octocat', created_at: '2020-01-02T03:04:05Z', public_repos: 4 };
const repo = (name: string, more: object) => ({
  name, html_url: `https://github.com/octocat/${name}`, description: null, language: null, stargazers_count: 0,
  pushed_at: '2026-12-01T00:00:00Z', fork: false, ...more,
});
const now = () => new Date('2026-12-24T00:00:00Z');
const answering = (userAnswer: Response, repos: Response) => vi.fn(async (url: string | URL | Request) => (
  String(url).includes('/repos') ? repos.clone() : userAnswer.clone()
)) as unknown as typeof fetch;

describe('GitHub lookup', () => {
  test('counts the account\'s own repositories and leaves forks out', async () => {
    const fetch = answering(Response.json(user), Response.json([
      repo('old', { language: 'PHP', pushed_at: '2024-01-01T00:00:00Z', stargazers_count: 2 }),
      repo('app', { language: 'TypeScript', stargazers_count: 3 }),
      repo('api', { language: 'TypeScript', pushed_at: '2026-06-01T00:00:00Z' }),
      repo('linux', { language: 'C', fork: true, stargazers_count: 900 }),
    ]));
    expect(await lookUpGitHub('octocat', { fetch, now })).toMatchObject({
      status: 'found', memberSince: '2020-01-02', publicRepos: 4, ownRepos: 3, forkedRepos: 1, stars: 5,
      languages: [{ name: 'TypeScript', repos: 2 }, { name: 'PHP', repos: 1 }],
      reposPushedLastYear: 2, lastPush: '2026-12-01',
      recentRepos: [{ name: 'app' }, { name: 'api' }, { name: 'old' }],
    });
  });

  test('tells a missing account from a lookup that failed', async () => {
    const missing = answering(new Response('{}', { status: 404 }), new Response('{}', { status: 404 }));
    expect(await lookUpGitHub('ghost', { fetch: missing })).toEqual({ status: 'not_found', username: 'ghost' });

    const limited = new Response('{}', { status: 403, headers: { 'x-ratelimit-remaining': '0' } });
    expect(await lookUpGitHub('octocat', { fetch: answering(limited, limited) }))
      .toMatchObject({ status: 'unavailable', reason: expect.stringContaining('rate limit') });

    const broken = vi.fn(async () => { throw new TypeError('network'); }) as unknown as typeof fetch;
    expect(await lookUpGitHub('octocat', { fetch: broken })).toMatchObject({ status: 'unavailable' });
  });

  test('sends the token only when there is one', async () => {
    const fetch = answering(Response.json(user), Response.json([]));
    await lookUpGitHub('octocat', { fetch });
    await lookUpGitHub('octocat', { fetch, token: 'test-token' });
    const sent = vi.mocked(fetch).mock.calls.map(([, init]) => (init?.headers as Record<string, string>).authorization);
    expect(sent).toEqual([undefined, undefined, 'Bearer test-token', 'Bearer test-token']);
  });

  test('keeps an answer for ten minutes, and never keeps a failure', async () => {
    let time = 0;
    const lookUp = vi.fn(async (username: string) => (username === 'down'
      ? { status: 'unavailable' as const, username, reason: 'x' }
      : { status: 'not_found' as const, username }));
    const cached = cachedLookUp(lookUp, () => time);
    await cached('ghost');
    await cached('GHOST');
    expect(lookUp).toHaveBeenCalledTimes(1);
    time = 11 * 60 * 1000;
    await cached('ghost');
    expect(lookUp).toHaveBeenCalledTimes(2);
    await cached('down');
    await cached('down');
    expect(lookUp).toHaveBeenCalledTimes(4);
  });
});
