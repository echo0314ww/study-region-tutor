/**
 * Minimal Server-Sent Events parser shared between the OpenAI client, the
 * Anthropic/Gemini stream consumers, the announcement listener, and the proxy
 * server's stream forwarder.
 *
 * Why one parser:
 * - All three places had near-identical chunk-buffering / `\r\n` normalization
 *   / `data:` peeling / `[DONE]` handling, with subtle differences (some
 *   joined multi-line `data:` segments, some did not). Drift here caused
 *   stream parsing bugs that only showed up with specific upstreams.
 * - The streaming guarantees are simple enough that a 60-line state machine
 *   covers every case, and centralizing it makes the rules testable.
 *
 * Behavior:
 * - Accepts decoded text chunks (no TextDecoder; the caller decodes so that
 *   the same parser works in Node and the renderer).
 * - Emits one logical "event" per blank-line-separated SSE block. Multiple
 *   `data:` lines inside a block are joined with `\n` per the SSE spec.
 * - Yields the raw `data:` payload (string). Callers parse JSON themselves
 *   since shapes differ per provider.
 * - `[DONE]` payloads are filtered out; the caller can rely on `flush()` to
 *   surface any trailing partial block.
 */
export interface SseParserOptions {
  onEvent: (data: string) => void;
}

export class SseParser {
  private buffer = '';
  private readonly onEvent: (data: string) => void;

  constructor(options: SseParserOptions) {
    this.onEvent = options.onEvent;
  }

  /** Feed a decoded text chunk. Triggers `onEvent` for every complete block. */
  push(chunk: string): void {
    if (!chunk) {
      return;
    }

    this.buffer += chunk.replace(/\r\n/g, '\n');

    let boundary = this.buffer.indexOf('\n\n');

    while (boundary !== -1) {
      this.processBlock(this.buffer.slice(0, boundary));
      this.buffer = this.buffer.slice(boundary + 2);
      boundary = this.buffer.indexOf('\n\n');
    }
  }

  /** Flush a trailing partial block. Some upstreams omit the final blank line. */
  flush(): void {
    if (this.buffer.trim()) {
      this.processBlock(this.buffer);
      this.buffer = '';
    }
  }

  private processBlock(block: string): void {
    const dataLines: string[] = [];

    for (const line of block.split('\n')) {
      if (!line.startsWith('data:')) {
        continue;
      }

      const payload = line.slice('data:'.length).trimStart();

      if (payload.trim() === '[DONE]') {
        continue;
      }

      dataLines.push(payload);
    }

    if (dataLines.length === 0) {
      return;
    }

    this.onEvent(dataLines.join('\n'));
  }
}

/**
 * Convenience helper for the common "decode + push" pattern. Returns a closure
 * that takes raw `Uint8Array` chunks (e.g. from a `ReadableStreamDefaultReader`)
 * and feeds them through a shared `TextDecoder` and `SseParser`.
 */
export function createSseStreamReader(onEvent: (data: string) => void): {
  push: (chunk: Uint8Array) => void;
  finish: () => void;
} {
  const decoder = new TextDecoder();
  const parser = new SseParser({ onEvent });

  return {
    push: (chunk: Uint8Array) => parser.push(decoder.decode(chunk, { stream: true })),
    finish: () => {
      parser.push(decoder.decode());
      parser.flush();
    }
  };
}
