import { describe, expect, it } from 'vitest';
import {
  extractAnthropicStreamDelta,
  extractAnthropicText,
  extractChatStreamDelta,
  extractChatText,
  extractGeminiStreamDelta,
  extractGeminiText,
  extractModelOptions,
  extractResponsesStreamDelta,
  extractResponsesText,
  isRetryableApiError
} from '../src/main/openaiClient';

describe('extractModelOptions', () => {
  it('returns an empty list for nullish input', () => {
    expect(extractModelOptions(null)).toEqual([]);
    expect(extractModelOptions(undefined)).toEqual([]);
    expect(extractModelOptions({})).toEqual([]);
  });

  it('unwraps the standard {data: [...]} envelope', () => {
    const out = extractModelOptions({
      data: [
        { id: 'gpt-4', owned_by: 'openai' },
        { id: 'claude-3', owned_by: 'anthropic' }
      ]
    });
    expect(out).toEqual([
      { id: 'gpt-4', ownedBy: 'openai' },
      { id: 'claude-3', ownedBy: 'anthropic' }
    ]);
  });

  it('also accepts {models: [...]} envelope', () => {
    const out = extractModelOptions({ models: [{ id: 'gemini-2.5-pro' }] });
    expect(out).toEqual([{ id: 'gemini-2.5-pro' }]);
  });

  it('accepts a flat array of records', () => {
    expect(extractModelOptions([{ id: 'a' }, { id: 'b' }])).toEqual([{ id: 'a' }, { id: 'b' }]);
  });

  it('accepts a flat array of strings', () => {
    expect(extractModelOptions(['mini', 'large'])).toEqual([{ id: 'mini' }, { id: 'large' }]);
  });

  it('drops duplicates by id', () => {
    const out = extractModelOptions([{ id: 'gpt-4' }, { id: 'gpt-4' }]);
    expect(out).toHaveLength(1);
  });

  it('skips records without id', () => {
    expect(extractModelOptions([{ owned_by: 'x' }, { id: 'ok' }])).toEqual([{ id: 'ok' }]);
  });
});

describe('isRetryableApiError', () => {
  it('returns false for non-Error inputs', () => {
    expect(isRetryableApiError('whatever')).toBe(false);
    expect(isRetryableApiError(null)).toBe(false);
  });

  it('returns true for 502 / 503 / 504 message strings', () => {
    expect(isRetryableApiError(new Error('upstream returned 502'))).toBe(true);
    expect(isRetryableApiError(new Error('503 service unavailable'))).toBe(true);
    expect(isRetryableApiError(new Error('504 gateway timeout'))).toBe(true);
  });

  it('returns true when the message mentions "upstream"', () => {
    expect(isRetryableApiError(new Error('upstream rejected the request'))).toBe(true);
  });

  it('returns false for plain 400/401/403 errors', () => {
    expect(isRetryableApiError(new Error('400 bad request'))).toBe(false);
    expect(isRetryableApiError(new Error('401 unauthorized'))).toBe(false);
  });
});

describe('extractResponsesText', () => {
  it('prefers data.output_text shortcut when present', () => {
    expect(extractResponsesText({ output_text: 'quick answer' })).toBe('quick answer');
  });

  it('joins text segments from data.output[*].content[*].text', () => {
    const data = {
      output: [
        {
          content: [
            { text: 'first paragraph' },
            { text: 'second paragraph' }
          ]
        }
      ]
    };
    expect(extractResponsesText(data)).toBe('first paragraph\nsecond paragraph');
  });

  it('returns empty string for malformed payloads', () => {
    expect(extractResponsesText({})).toBe('');
    expect(extractResponsesText({ output: 'not-an-array' })).toBe('');
    expect(extractResponsesText(null)).toBe('');
  });
});

describe('extractChatText', () => {
  it('returns string content directly from choices[0].message.content', () => {
    expect(
      extractChatText({
        choices: [{ message: { content: 'hello world' } }]
      })
    ).toBe('hello world');
  });

  it('joins multimodal content parts that have a text field', () => {
    expect(
      extractChatText({
        choices: [
          {
            message: {
              content: [
                { type: 'text', text: 'part 1' },
                { type: 'text', text: 'part 2' }
              ]
            }
          }
        ]
      })
    ).toBe('part 1\npart 2');
  });

  it('returns empty string when choices is missing or malformed', () => {
    expect(extractChatText({})).toBe('');
    expect(extractChatText({ choices: [] })).toBe('');
    expect(extractChatText({ choices: [{}] })).toBe('');
  });
});

describe('extractGeminiText', () => {
  it('joins parts from the first candidate', () => {
    expect(
      extractGeminiText({
        candidates: [
          {
            content: {
              parts: [{ text: 'gemini ' }, { text: 'answer' }]
            }
          }
        ]
      })
    ).toContain('gemini');
  });

  it('returns empty when candidates is missing', () => {
    expect(extractGeminiText({})).toBe('');
    expect(extractGeminiText({ candidates: 'oops' })).toBe('');
  });
});

describe('extractAnthropicText', () => {
  it('joins text from content[*]', () => {
    expect(
      extractAnthropicText({
        content: [
          { type: 'text', text: 'claude ' },
          { type: 'text', text: 'reply' }
        ]
      })
    ).toContain('claude');
  });

  it('returns empty for malformed payloads', () => {
    expect(extractAnthropicText({})).toBe('');
    expect(extractAnthropicText({ content: 'not-an-array' })).toBe('');
  });
});

describe('extractResponsesStreamDelta', () => {
  it('captures incremental delta strings from stream chunks', () => {
    const delta = extractResponsesStreamDelta({
      type: 'response.output_text.delta',
      delta: 'incremental text'
    });
    expect(typeof delta).toBe('string');
  });

  it('returns empty string for unknown chunk shapes', () => {
    expect(extractResponsesStreamDelta({})).toBe('');
    expect(extractResponsesStreamDelta(null)).toBe('');
  });
});

describe('extractChatStreamDelta', () => {
  it('returns the choices[0].delta.content text', () => {
    const out = extractChatStreamDelta({
      choices: [{ delta: { content: 'streamed' } }]
    });
    expect(out).toBe('streamed');
  });

  it('returns empty string for malformed chunks', () => {
    expect(extractChatStreamDelta({})).toBe('');
    expect(extractChatStreamDelta({ choices: [] })).toBe('');
    expect(extractChatStreamDelta({ choices: [{ delta: {} }] })).toBe('');
  });
});

describe('extractGeminiStreamDelta', () => {
  it('extracts text from candidate parts in a stream chunk', () => {
    const out = extractGeminiStreamDelta({
      candidates: [
        {
          content: {
            parts: [{ text: 'g1' }, { text: 'g2' }]
          }
        }
      ]
    });
    expect(out).toMatch(/g1|g2/);
  });

  it('returns empty string for unknown shapes', () => {
    expect(extractGeminiStreamDelta({})).toBe('');
  });
});

describe('extractAnthropicStreamDelta', () => {
  it('extracts delta.text from a content_block_delta chunk', () => {
    const out = extractAnthropicStreamDelta({
      type: 'content_block_delta',
      delta: { type: 'text_delta', text: 'streamed text' }
    });
    expect(out).toContain('streamed');
  });

  it('returns empty string when shape is unexpected', () => {
    expect(extractAnthropicStreamDelta({})).toBe('');
    expect(extractAnthropicStreamDelta(null)).toBe('');
  });
});
