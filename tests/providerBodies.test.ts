import { describe, expect, it } from 'vitest';

interface ProviderBodies {
  imageDataFromDataUrl: (dataUrl: string) => { mimeType: string; data: string };
  buildResponsesImageBody: (opts: { model: string; instructions: string; userPrompt: string; imageDataUrl: string }) => Record<string, unknown>;
  buildResponsesTextBody: (opts: { model: string; instructions: string; input: unknown }) => Record<string, unknown>;
  buildResponsesFollowUpBody: (opts: { model: string; instructions: string; input: unknown; previousResponseId?: string }) => Record<string, unknown>;
  buildChatImageBody: (opts: { model: string; instructions: string; userPrompt: string; imageDataUrl: string }) => Record<string, unknown>;
  buildChatTextBody: (opts: { model: string; instructions: string; userContent: unknown }) => Record<string, unknown>;
  buildGeminiImageBody: (opts: { instructions: string; userPrompt: string; imageDataUrl: string }) => Record<string, unknown>;
  buildGeminiTextBody: (opts: { instructions: string; userText: string }) => Record<string, unknown>;
  buildAnthropicImageBody: (opts: { model: string; instructions: string; userPrompt: string; imageDataUrl: string }) => Record<string, unknown>;
  buildAnthropicTextBody: (opts: { model: string; instructions: string; userText: string }) => Record<string, unknown>;
}

async function loadProviderBodies(): Promise<ProviderBodies> {
  return import('../src/shared/providerBodies.mjs') as Promise<ProviderBodies>;
}

const PNG_DATA_URL = 'data:image/png;base64,iVBORw0KGgoAAAA';

describe('providerBodies — image data parsing', () => {
  it('parses a valid data URL', async () => {
    const { imageDataFromDataUrl } = await loadProviderBodies();
    const parts = imageDataFromDataUrl(PNG_DATA_URL);
    expect(parts.mimeType).toBe('image/png');
    expect(parts.data).toBe('iVBORw0KGgoAAAA');
  });

  it('rejects URLs without the data: prefix', async () => {
    const { imageDataFromDataUrl } = await loadProviderBodies();
    expect(() => imageDataFromDataUrl('https://example.com/a.png')).toThrow(/Invalid image data URL/);
  });

  it('rejects malformed data URLs', async () => {
    const { imageDataFromDataUrl } = await loadProviderBodies();
    expect(() => imageDataFromDataUrl('data:image/png')).toThrow();
  });
});

describe('providerBodies — Responses', () => {
  it('buildResponsesImageBody nests input_text + input_image', async () => {
    const { buildResponsesImageBody } = await loadProviderBodies();
    const body = buildResponsesImageBody({
      model: 'gpt-4o',
      instructions: 'system',
      userPrompt: 'explain',
      imageDataUrl: PNG_DATA_URL
    });
    expect(body.model).toBe('gpt-4o');
    expect(body.instructions).toBe('system');
    const input = body.input as Array<{ content: Array<{ type: string }> }>;
    expect(input[0].content.some((c) => c.type === 'input_text')).toBe(true);
    expect(input[0].content.some((c) => c.type === 'input_image')).toBe(true);
  });

  it('buildResponsesTextBody forwards input field as-is', async () => {
    const { buildResponsesTextBody } = await loadProviderBodies();
    const body = buildResponsesTextBody({
      model: 'gpt-4o',
      instructions: 'system',
      input: 'hello'
    });
    expect(body.input).toBe('hello');
  });

  it('buildResponsesFollowUpBody includes previous_response_id only when supplied', async () => {
    const { buildResponsesFollowUpBody } = await loadProviderBodies();
    const without = buildResponsesFollowUpBody({
      model: 'gpt-4o',
      instructions: 's',
      input: 'q'
    });
    expect('previous_response_id' in without).toBe(false);

    const withId = buildResponsesFollowUpBody({
      model: 'gpt-4o',
      instructions: 's',
      input: 'q',
      previousResponseId: 'resp_123'
    });
    expect(withId.previous_response_id).toBe('resp_123');
  });
});

describe('providerBodies — Chat Completions', () => {
  it('buildChatImageBody produces a system + user with image_url part', async () => {
    const { buildChatImageBody } = await loadProviderBodies();
    const body = buildChatImageBody({
      model: 'gpt-4o',
      instructions: 'sys',
      userPrompt: 'question',
      imageDataUrl: PNG_DATA_URL
    });
    const messages = body.messages as Array<{ role: string; content: unknown }>;
    expect(messages[0].role).toBe('system');
    expect(messages[1].role).toBe('user');
    const userContent = messages[1].content as Array<{ type: string }>;
    expect(userContent.some((c) => c.type === 'image_url')).toBe(true);
  });

  it('buildChatTextBody can pass either string or array userContent through', async () => {
    const { buildChatTextBody } = await loadProviderBodies();
    const stringBody = buildChatTextBody({ model: 'm', instructions: 'sys', userContent: 'plain string' });
    expect((stringBody.messages as Array<{ content: unknown }>)[1].content).toBe('plain string');

    const arrayBody = buildChatTextBody({
      model: 'm',
      instructions: 'sys',
      userContent: [{ type: 'text', text: 'q' }]
    });
    expect(Array.isArray((arrayBody.messages as Array<{ content: unknown }>)[1].content)).toBe(true);
  });
});

describe('providerBodies — Gemini', () => {
  it('buildGeminiImageBody puts inline_data + text into parts', async () => {
    const { buildGeminiImageBody } = await loadProviderBodies();
    const body = buildGeminiImageBody({
      instructions: 'sys',
      userPrompt: 'q',
      imageDataUrl: PNG_DATA_URL
    });
    const contents = body.contents as Array<{ parts: Array<Record<string, unknown>> }>;
    expect(contents[0].parts.some((p) => 'inline_data' in p)).toBe(true);
    expect(contents[0].parts.some((p) => 'text' in p)).toBe(true);
  });

  it('buildGeminiTextBody only has a text part', async () => {
    const { buildGeminiTextBody } = await loadProviderBodies();
    const body = buildGeminiTextBody({ instructions: 'sys', userText: 'hi' });
    const contents = body.contents as Array<{ parts: Array<Record<string, unknown>> }>;
    expect(contents[0].parts).toHaveLength(1);
    expect(contents[0].parts[0]).toHaveProperty('text', 'hi');
  });
});

describe('providerBodies — Anthropic', () => {
  it('buildAnthropicImageBody marks the image source as base64', async () => {
    const { buildAnthropicImageBody } = await loadProviderBodies();
    const body = buildAnthropicImageBody({
      model: 'claude-3',
      instructions: 'sys',
      userPrompt: 'q',
      imageDataUrl: PNG_DATA_URL
    });
    expect(body.system).toBe('sys');
    const messages = body.messages as Array<{ content: Array<{ type: string; source?: { type: string } }> }>;
    const image = messages[0].content.find((c) => c.type === 'image');
    expect(image?.source?.type).toBe('base64');
  });

  it('buildAnthropicTextBody wraps user text inside a single text content', async () => {
    const { buildAnthropicTextBody } = await loadProviderBodies();
    const body = buildAnthropicTextBody({ model: 'claude-3', instructions: 'sys', userText: 'q' });
    const messages = body.messages as Array<{ content: Array<{ type: string; text?: string }> }>;
    expect(messages[0].content).toHaveLength(1);
    expect(messages[0].content[0]).toMatchObject({ type: 'text', text: 'q' });
  });
});
