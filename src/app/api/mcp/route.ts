// Talento's MCP server over Streamable HTTP, stateless: one server for each request. Next.js answers 405 to GET and
// DELETE, which this route does not export.

import { createMcpHandler } from '@modelcontextprotocol/server';
import { createRateLimit, originAllowed, readBody } from '@/lib/mcp/requestLimits';
import { talentoServer } from '@/lib/mcp/talentoServer';

const REQUESTS_A_MINUTE = 60;

const handler = createMcpHandler(() => talentoServer(), {
  onerror: (error) => console.error('MCP request failed:', error.message),
});
const withinLimit = createRateLimit(REQUESTS_A_MINUTE);

const refuse = (status: number, error: string) => Response.json({ error }, { status });

export async function POST(request: Request): Promise<Response> {
  if (!originAllowed(request)) {
    return refuse(403, 'This origin may not call the server.');
  }
  const address = request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local';
  if (!withinLimit(address)) {
    return refuse(429, 'Too many requests. Try again in a minute.');
  }
  const body = await readBody(request);
  if (body === null) {
    return refuse(413, 'The request is too large.');
  }
  return handler.fetch(new Request(request.url, { method: 'POST', headers: request.headers, body, signal: request.signal }));
}
