// Talento's MCP server. It serves public GitHub data only. The CVs stay in the recruiter's browser, whose own tools
// (src/lib/ranking/rankingTools.ts) sit beside these ones in the conversation, so no CV ever reaches this server.

import { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { lookUpAccount } from '../github/cachedLookUp';
import type { LookUp } from '../github/cachedLookUp';
import { isGitHubUsername } from '../github/username';
import { GITHUB_TOOL, MAX_USERNAMES } from './toolNames';

export function talentoServer(lookUp: LookUp = lookUpAccount): McpServer {
  const server = new McpServer({ name: 'talento', version: '0.1.0' });
  server.registerTool(GITHUB_TOOL, {
    title: 'Checking GitHub',
    description: 'Reads public GitHub accounts: member since, repositories, languages, stars, last push and the five '
      + 'repositories pushed most recently. Send every username in one call. Each answer has a status: "found", '
      + '"not_found" when GitHub has no such account, or "unavailable" when the lookup failed, which says nothing '
      + 'about the candidate. An account linked on a CV is not proof that the candidate owns it.',
    inputSchema: z.object({
      usernames: z.array(
        z.string().max(39).refine(isGitHubUsername, 'Not a GitHub username'),
      ).min(1).max(MAX_USERNAMES).describe('GitHub usernames exactly as the CVs link them, without the address'),
    }),
    annotations: { readOnlyHint: true, openWorldHint: true },
  }, async ({ usernames }) => {
    const unique = [...new Map(usernames.map((name) => [name.toLowerCase(), name])).values()];
    const profiles = await Promise.all(unique.map(lookUp));
    return { content: [{ type: 'text', text: JSON.stringify({ profiles }) }] };
  });
  return server;
}
