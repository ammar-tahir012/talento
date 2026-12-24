import { toolError } from '@tensorpass/aiconnect';
import type { ToolSource } from '@tensorpass/aiconnect';

/**
 * One tool source out of the page's own tools and an optional server's. The page's tools always load. When the
 * server cannot be read, the conversation goes on without its tools.
 */
export function combineTools(page: ToolSource, server: ToolSource | null): ToolSource {
  const owners = new Map<string, ToolSource>();
  return {
    async listTools(options) {
      const own = await page.listTools(options);
      const served = server
        ? await server.listTools(options).catch((error: unknown) => {
          options?.signal?.throwIfAborted();
          console.warn('Talento\'s GitHub lookup is not available:', error);
          return [];
        })
        : [];
      for (const [source, tools] of [[server, served], [page, own]] as const) {
        for (const { name } of tools) {
          owners.set(name, source!);
        }
      }
      const names = new Set(own.map(({ name }) => name));
      return [...own, ...served.filter(({ name }) => !names.has(name))];
    },
    async callTool(name, args, options) {
      const owner = owners.get(name);
      return owner ? owner.callTool(name, args, options) : toolError(`unknown tool ${name}`);
    },
  };
}
