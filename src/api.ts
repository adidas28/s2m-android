import { SseParser, type Progress, type RecipeResult, type ServerEvent } from './sse';

// Matches the subset of fetch we use, so tests can pass Node's fetch and the app passes expo/fetch
// (React Native's built-in fetch can't stream a response body).
export type FetchLike = (
  url: string,
  init: { method: string; headers: Record<string, string>; body?: string; signal?: AbortSignal },
) => Promise<{
  ok: boolean;
  status: number;
  statusText: string;
  body: ReadableStream<Uint8Array> | null;
  text(): Promise<string>;
}>;

export type ServerConfig = {
  serverUrl: string;
  authHeaderName?: string;
  authHeaderValue?: string;
};

function headers(cfg: ServerConfig, extra: Record<string, string>): Record<string, string> {
  const h = { ...extra };
  if (cfg.authHeaderName?.trim() && cfg.authHeaderValue) h[cfg.authHeaderName.trim()] = cfg.authHeaderValue;
  return h;
}

/**
 * Calls POST /api/get-url on Social To Mealie in streaming mode, reporting progress as it goes.
 * Resolves with the created recipe; rejects with the server's error message.
 */
export async function importRecipe(
  fetchImpl: FetchLike,
  cfg: ServerConfig,
  url: string,
  tags: string[],
  onProgress: (p: Progress) => void,
  signal?: AbortSignal,
): Promise<RecipeResult> {
  const res = await fetchImpl(`${cfg.serverUrl}/api/get-url`, {
    method: 'POST',
    // The server switches to SSE when the *request* Content-Type is text/event-stream.
    headers: headers(cfg, { 'Content-Type': 'text/event-stream', Accept: 'text/event-stream' }),
    body: JSON.stringify({ url, tags }),
    signal,
  });

  if (!res.ok || !res.body) {
    let detail = '';
    try {
      detail = (await res.text()).slice(0, 300);
    } catch {}
    throw new Error(`Server returned ${res.status} ${res.statusText}${detail ? `: ${detail}` : ''}`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  const parser = new SseParser();
  let recipe: RecipeResult | null = null;
  let error: string | null = null;

  const handle = (events: ServerEvent[]) => {
    for (const ev of events) {
      if (ev.kind === 'progress') onProgress(ev.progress);
      else if (ev.kind === 'recipe') recipe = ev.recipe;
      else if (ev.kind === 'error') {
        if (ev.progress) onProgress(ev.progress);
        error = ev.message;
      }
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    handle(parser.push(decoder.decode(value, { stream: true })));
  }
  handle(parser.push(decoder.decode()));
  handle(parser.flush());

  if (error) throw new Error(error);
  if (!recipe) throw new Error('The server closed the connection without returning a recipe.');
  return recipe;
}

/** Quick reachability check: the web UI's manifest is served at a fixed path. */
export async function testConnection(fetchImpl: FetchLike, cfg: ServerConfig): Promise<string> {
  const res = await fetchImpl(`${cfg.serverUrl}/manifest.webmanifest`, {
    method: 'GET',
    headers: headers(cfg, {}),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
  const text = await res.text();
  if (!/social to mealie/i.test(text)) {
    throw new Error('Reached a server, but it does not look like Social To Mealie (maybe an SSO login page?).');
  }
  return 'Connected to Social To Mealie';
}
