// Minimal Server-Sent Events parser. Social To Mealie streams `data: {...}\n\n` frames;
// network chunks can split a frame anywhere, so text is buffered until a blank line arrives.

export type Progress = {
  videoDownloaded: boolean | null;
  audioTranscribed: boolean | null;
  recipeCreated: boolean | null;
};

export type RecipeResult = {
  name: string;
  description: string;
  imageUrl: string;
  url: string;
};

export type ServerEvent =
  | { kind: 'progress'; progress: Progress }
  | { kind: 'recipe'; recipe: RecipeResult }
  | { kind: 'error'; message: string; progress?: Progress };

export function toServerEvent(data: unknown): ServerEvent | null {
  if (!data || typeof data !== 'object') return null;
  const d = data as Record<string, any>;
  if (typeof d.error === 'string') return { kind: 'error', message: d.error, progress: d.progress };
  if (typeof d.name === 'string') {
    return {
      kind: 'recipe',
      recipe: {
        name: d.name,
        description: d.description ?? '',
        imageUrl: d.imageUrl ?? '',
        url: d.url ?? '',
      },
    };
  }
  if (d.progress && typeof d.progress === 'object') return { kind: 'progress', progress: d.progress };
  return null;
}

export class SseParser {
  private buffer = '';

  /** Feed decoded text; returns the events completed by this chunk. */
  push(text: string): ServerEvent[] {
    this.buffer += text.replace(/\r\n/g, '\n');
    const events: ServerEvent[] = [];
    let idx: number;
    while ((idx = this.buffer.indexOf('\n\n')) !== -1) {
      const frame = this.buffer.slice(0, idx);
      this.buffer = this.buffer.slice(idx + 2);
      const ev = parseFrame(frame);
      if (ev) events.push(ev);
    }
    return events;
  }

  /** Call when the stream ends, in case the last frame had no trailing blank line. */
  flush(): ServerEvent[] {
    const rest = this.buffer.trim();
    this.buffer = '';
    if (!rest) return [];
    const ev = parseFrame(rest);
    return ev ? [ev] : [];
  }
}

function parseFrame(frame: string): ServerEvent | null {
  const dataLines = frame
    .split('\n')
    .filter((l) => l.startsWith('data:'))
    .map((l) => l.slice(5).replace(/^ /, ''));
  if (dataLines.length === 0) return null;
  try {
    return toServerEvent(JSON.parse(dataLines.join('\n')));
  } catch {
    return null;
  }
}
