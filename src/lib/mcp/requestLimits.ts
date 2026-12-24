// The checks a request passes before Talento's MCP server reads it. The counts live in memory, so each running
// instance has its own: enough to slow a script down, and not a replacement for the host's own firewall.

export const MAX_BODY_BYTES = 32 * 1024;
const WINDOW_MS = 60_000;
const MAX_ADDRESSES = 5_000;

export function createRateLimit(limit: number, now: () => number = Date.now): (address: string) => boolean {
  const windows = new Map<string, { started: number; count: number }>();
  return (address) => {
    const time = now();
    const current = windows.get(address);
    if (!current || time - current.started >= WINDOW_MS) {
      windows.delete(address);
      windows.set(address, { started: time, count: 1 });
      if (windows.size > MAX_ADDRESSES) {
        windows.delete(windows.keys().next().value!);
      }
      return true;
    }
    current.count += 1;
    return current.count <= limit;
  };
}

/** Whether a browser page may call the server: its own pages, and clients that are not pages, which send no Origin. */
export function originAllowed(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) {
    return true;
  }
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host') ?? new URL(request.url).host;
  return URL.canParse(origin) && new URL(origin).host === host;
}

/** The body as text, or null once it passes the limit, whatever length its header claims. */
export async function readBody(request: Request, limit = MAX_BODY_BYTES): Promise<string | null> {
  if (!request.body) {
    return '';
  }
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let text = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) {
      return text + decoder.decode();
    }
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
}
