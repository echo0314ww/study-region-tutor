import { describe, expect, it } from 'vitest';
import { SseParser, createSseStreamReader } from '../src/shared/sse';

describe('SseParser', () => {
  it('emits one event per blank-line delimited block', () => {
    const events: string[] = [];
    const parser = new SseParser({ onEvent: (data) => events.push(data) });

    parser.push('data: hello\n\ndata: world\n\n');

    expect(events).toEqual(['hello', 'world']);
  });

  it('joins multi-line data fields with newline (per SSE spec)', () => {
    const events: string[] = [];
    const parser = new SseParser({ onEvent: (data) => events.push(data) });

    parser.push('data: line1\ndata: line2\n\n');

    expect(events).toEqual(['line1\nline2']);
  });

  it('normalizes CRLF to LF', () => {
    const events: string[] = [];
    const parser = new SseParser({ onEvent: (data) => events.push(data) });

    parser.push('data: a\r\n\r\ndata: b\r\n\r\n');

    expect(events).toEqual(['a', 'b']);
  });

  it('filters [DONE] payloads', () => {
    const events: string[] = [];
    const parser = new SseParser({ onEvent: (data) => events.push(data) });

    parser.push('data: real\n\ndata: [DONE]\n\n');

    expect(events).toEqual(['real']);
  });

  it('buffers across chunk boundaries', () => {
    const events: string[] = [];
    const parser = new SseParser({ onEvent: (data) => events.push(data) });

    parser.push('data: par');
    parser.push('tial\n\ndata: full\n\n');

    expect(events).toEqual(['partial', 'full']);
  });

  it('flushes a trailing block without final blank line', () => {
    const events: string[] = [];
    const parser = new SseParser({ onEvent: (data) => events.push(data) });

    parser.push('data: tail');
    parser.flush();

    expect(events).toEqual(['tail']);
  });

  it('ignores non-data lines (event:, id:, comments)', () => {
    const events: string[] = [];
    const parser = new SseParser({ onEvent: (data) => events.push(data) });

    parser.push(':keep-alive\nevent: tick\nid: 1\ndata: payload\n\n');

    expect(events).toEqual(['payload']);
  });

  it('createSseStreamReader feeds Uint8Array chunks through TextDecoder', () => {
    const events: string[] = [];
    const reader = createSseStreamReader((data) => events.push(data));

    const encoder = new TextEncoder();
    reader.push(encoder.encode('data: chunk-a\n\n'));
    reader.push(encoder.encode('data: chunk-b\n\n'));
    reader.finish();

    expect(events).toEqual(['chunk-a', 'chunk-b']);
  });
});
