export interface ImageDataUrlParts {
  mimeType: string;
  data: string;
}

export function imageDataFromDataUrl(dataUrl: string): ImageDataUrlParts;

export interface ResponsesImageBodyOpts {
  model: string;
  instructions: string;
  userPrompt: string;
  imageDataUrl: string;
}

export interface ResponsesTextBodyOpts {
  model: string;
  instructions: string;
  input: unknown;
}

export interface ResponsesFollowUpBodyOpts {
  model: string;
  instructions: string;
  input: unknown;
  previousResponseId?: string;
}

export function buildResponsesImageBody(opts: ResponsesImageBodyOpts): Record<string, unknown>;
export function buildResponsesTextBody(opts: ResponsesTextBodyOpts): Record<string, unknown>;
export function buildResponsesFollowUpBody(opts: ResponsesFollowUpBodyOpts): Record<string, unknown>;

export interface ChatImageBodyOpts {
  model: string;
  instructions: string;
  userPrompt: string;
  imageDataUrl: string;
}

export interface ChatTextBodyOpts {
  model: string;
  instructions: string;
  userContent: unknown;
}

export function buildChatImageBody(opts: ChatImageBodyOpts): Record<string, unknown>;
export function buildChatTextBody(opts: ChatTextBodyOpts): Record<string, unknown>;

export interface GeminiImageBodyOpts {
  instructions: string;
  userPrompt: string;
  imageDataUrl: string;
}

export interface GeminiTextBodyOpts {
  instructions: string;
  userText: string;
}

export function buildGeminiImageBody(opts: GeminiImageBodyOpts): Record<string, unknown>;
export function buildGeminiTextBody(opts: GeminiTextBodyOpts): Record<string, unknown>;

export interface AnthropicImageBodyOpts {
  model: string;
  instructions: string;
  userPrompt: string;
  imageDataUrl: string;
}

export interface AnthropicTextBodyOpts {
  model: string;
  instructions: string;
  userText: string;
}

export function buildAnthropicImageBody(opts: AnthropicImageBodyOpts): Record<string, unknown>;
export function buildAnthropicTextBody(opts: AnthropicTextBodyOpts): Record<string, unknown>;
