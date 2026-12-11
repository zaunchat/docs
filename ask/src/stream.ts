// Workers AI streams server-sent events: `data: {...}` lines, then `data: [DONE]`. Models answer
// in one of two shapes: `{ response }` (the older text-generation models) or the OpenAI-style
// `{ choices: [{ delta: { content } }] }`. Reasoning text (`reasoning_content`) is dropped.

/** The answer text in one event's JSON, or "" when it carries none. */
export function deltaOf(event: unknown): string {
  if (!event || typeof event !== 'object') return '';
  const e = event as { response?: unknown; choices?: { delta?: { content?: unknown }; text?: unknown }[] };
  if (typeof e.response === 'string') return e.response;
  const c = e.choices?.[0];
  if (typeof c?.delta?.content === 'string') return c.delta.content;
  if (typeof c?.text === 'string') return c.text;
  return '';
}

/** Turns a stream of SSE bytes into answer text pieces. */
export async function* sseText(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const reader = body.pipeThrough(new TextDecoderStream()).getReader();
  let buf = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (value) buf += value;
      let nl: number;
      while ((nl = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, nl).trim();
        buf = buf.slice(nl + 1);
        const text = lineText(line);
        if (text === null) return;
        if (text) yield text;
      }
      if (done) {
        const text = lineText(buf.trim());
        if (text) yield text;
        return;
      }
    }
  } finally {
    reader.releaseLock();
  }
}

/** One SSE line's text; null at `[DONE]`. */
function lineText(line: string): string | null {
  if (!line.startsWith('data:')) return '';
  const data = line.slice(5).trim();
  if (data === '[DONE]') return null;
  try {
    return deltaOf(JSON.parse(data));
  } catch {
    return '';
  }
}
