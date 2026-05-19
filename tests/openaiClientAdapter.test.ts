import { describe, expect, it } from 'vitest';
import { selectAdapter, type ApiConfig } from '../src/main/openaiClient';
import { DEFAULT_SETTINGS } from '../src/renderer/src/constants';

function makeConfig(over: Partial<ApiConfig>): ApiConfig {
  return {
    apiKey: 'sk-test',
    baseUrl: 'https://api.example/v1',
    model: 'gpt-4o',
    apiMode: 'chat-completions',
    apiProviderType: 'openai-compatible',
    reasoningEffort: 'off',
    ...over
  };
}

describe('selectAdapter', () => {
  it('returns the gemini adapter when apiProviderType is gemini', () => {
    expect(selectAdapter(makeConfig({ apiProviderType: 'gemini' })).kind).toBe('gemini');
  });

  it('returns the anthropic adapter when apiProviderType is anthropic', () => {
    expect(selectAdapter(makeConfig({ apiProviderType: 'anthropic' })).kind).toBe('anthropic');
  });

  it('returns the responses adapter for openai-compatible + apiMode=responses', () => {
    expect(selectAdapter(makeConfig({ apiMode: 'responses' })).kind).toBe('responses');
  });

  it('returns the chat adapter for openai-compatible + apiMode=chat-completions', () => {
    expect(selectAdapter(makeConfig({ apiMode: 'chat-completions' })).kind).toBe('chat');
  });
});

describe('ProviderAdapter body builders', () => {
  it('chat adapter buildImageBody produces messages with image_url part', () => {
    const config = makeConfig({ apiMode: 'chat-completions' });
    const adapter = selectAdapter(config);
    const body = adapter.buildImageBody('data:image/png;base64,AAA', DEFAULT_SETTINGS, config);
    expect(body.model).toBe('gpt-4o');
    const messages = body.messages as Array<{ role: string; content: unknown }>;
    expect(messages).toHaveLength(2);
    expect(messages[0].role).toBe('system');
    expect(messages[1].role).toBe('user');
    const userContent = messages[1].content as Array<{ type: string }>;
    expect(userContent.some((c) => c.type === 'image_url')).toBe(true);
    expect(userContent.some((c) => c.type === 'text')).toBe(true);
  });

  it('responses adapter buildTextBody includes instructions and input', () => {
    const config = makeConfig({ apiMode: 'responses' });
    const adapter = selectAdapter(config);
    const body = adapter.buildTextBody('hello', DEFAULT_SETTINGS, config);
    expect(body.model).toBe('gpt-4o');
    expect(typeof body.instructions).toBe('string');
    expect(body.input).toBeTruthy();
  });

  it('gemini adapter buildImageBody puts inline_data + text into parts', () => {
    const config = makeConfig({ apiProviderType: 'gemini' });
    const adapter = selectAdapter(config);
    const body = adapter.buildImageBody('data:image/png;base64,AAA', DEFAULT_SETTINGS, config);
    expect((body.system_instruction as { parts: unknown }).parts).toBeTruthy();
    const contents = body.contents as Array<{ parts: Array<Record<string, unknown>> }>;
    expect(contents[0].parts.some((p) => 'inline_data' in p)).toBe(true);
    expect(contents[0].parts.some((p) => 'text' in p)).toBe(true);
  });

  it('anthropic adapter buildImageBody puts image source.type=base64', () => {
    const config = makeConfig({ apiProviderType: 'anthropic' });
    const adapter = selectAdapter(config);
    const body = adapter.buildImageBody('data:image/png;base64,AAA', DEFAULT_SETTINGS, config);
    expect(typeof body.system).toBe('string');
    const messages = body.messages as Array<{ role: string; content: Array<{ type: string; source?: { type: string } }> }>;
    const image = messages[0].content.find((c) => c.type === 'image');
    expect(image?.source?.type).toBe('base64');
  });

  it('all four adapters expose the same shape', () => {
    const cases: ApiConfig[] = [
      makeConfig({ apiMode: 'responses' }),
      makeConfig({ apiMode: 'chat-completions' }),
      makeConfig({ apiProviderType: 'gemini' }),
      makeConfig({ apiProviderType: 'anthropic' })
    ];

    for (const config of cases) {
      const adapter = selectAdapter(config);
      expect(['responses', 'chat', 'gemini', 'anthropic']).toContain(adapter.kind);
      expect(typeof adapter.buildImageBody).toBe('function');
      expect(typeof adapter.buildTextBody).toBe('function');
      expect(typeof adapter.buildFollowUpBody).toBe('function');
      expect(typeof adapter.extractAnswer).toBe('function');
      expect(typeof adapter.extractStreamDelta).toBe('function');
    }
  });

  it('responses adapter buildFollowUpBody uses limited history prompt', () => {
    const config = makeConfig({ apiMode: 'responses' });
    const adapter = selectAdapter(config);
    const ctx = {
      problemContext: 'q ctx',
      turns: [
        { role: 'user' as const, content: 'first user message' },
        { role: 'assistant' as const, content: 'first answer' }
      ]
    };
    const body = adapter.buildFollowUpBody('what is next?', ctx, DEFAULT_SETTINGS, config);
    expect(body.input).toBeTruthy();
    expect(typeof body.instructions).toBe('string');
  });
});
