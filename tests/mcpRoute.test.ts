// Calls the real route through AI Connect's own MCP client, the way the page does.

import { McpToolSource } from '@tensorpass/aiconnect';
import { beforeEach, describe, expect, test, vi } from 'vitest';

let POST: (request: Request) => Promise<Response>;
const lookUpGitHub = vi.hoisted(() => vi.fn());
vi.mock('@/lib/github/facts', () => ({ lookUpGitHub }));

const URL_ = 'http://talento.test/api/mcp';

beforeEach(async () => {
  vi.resetModules();
  lookUpGitHub.mockReset().mockImplementation(async (username: string) => ({ status: 'not_found', username }));
  ({ POST } = await import('@/app/api/mcp/route'));
});

const page = () => new McpToolSource(URL_, 'test', {
  announce: false,
  fetch: (async (url: string | URL, init?: RequestInit) => {
    const request = new Request(url, init);
    return request.method === 'POST' ? POST(request) : new Response(null, { status: 405 });
  }) as never,
});

const post = (headers: Record<string, string>, body = '{}') => POST(new Request(URL_, {
  method: 'POST', headers: { 'content-type': 'application/json', host: 'talento.test', ...headers }, body,
}));

describe('the MCP route', () => {
  test('offers one read only tool', async () => {
    const tools = await page().listTools();
    expect(tools.map(({ name, annotations }) => [name, annotations?.readOnlyHint])).toEqual([['get_github_profiles', true]]);
  });

  test('looks each account up once, whatever its capitals', async () => {
    const result = await page().callTool('get_github_profiles', { usernames: ['octocat', 'OctoCat', 'hubot'] });
    expect(JSON.parse(result as string).profiles.map((profile: { username: string }) => profile.username.toLowerCase()))
      .toEqual(['octocat', 'hubot']);
    expect(lookUpGitHub).toHaveBeenCalledTimes(2);
  });

  test.each([
    ['a path', ['../../user']],
    ['an address', ['https://evil.example']],
    ['a page of GitHub', ['features']],
    ['no name', []],
    ['too many names', Array.from({ length: 11 }, (_, index) => `user${index}`)],
  ])('refuses %s before any lookup', async (_, usernames) => {
    const result = await page().callTool('get_github_profiles', { usernames }).catch((error: Error) => `failed: ${error.message}`);
    expect(String(result)).toMatch(/error|failed|invalid/i);
    expect(lookUpGitHub).not.toHaveBeenCalled();
  });

  test('refuses another site, and lets its own page through', async () => {
    expect((await post({ origin: 'https://evil.example' })).status).toBe(403);
    expect((await post({ origin: 'null' })).status).toBe(403);
    expect((await post({ origin: 'http://talento.test' })).status).not.toBe(403);
  });

  test('refuses a large body, and the 61st request of a minute from one address', async () => {
    expect((await post({ 'x-forwarded-for': '10.0.0.1' }, 'x'.repeat(40_000))).status).toBe(413);
    const statuses = [];
    for (let count = 0; count < 61; count += 1) {
      statuses.push((await post({ 'x-forwarded-for': '10.0.0.2, 10.9.9.9' })).status);
    }
    expect(statuses.slice(0, 60)).not.toContain(429);
    expect(statuses[60]).toBe(429);
    expect((await post({ 'x-forwarded-for': '10.0.0.3' })).status).not.toBe(429);
  });
});
