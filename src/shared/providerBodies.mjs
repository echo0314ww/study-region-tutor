// Pure body-shape constructors and parsers for the four third-party API
// protocols. Both `src/main/openaiClient.ts` and `server/proxy-server.mjs`
// consume these so the wire shapes stay defined in exactly one place.
//
// The reasoning / thinking wrapper (`withReasoning`, `withGeminiThinking`,
// etc.) is intentionally *not* applied here — the main process and the proxy
// service take their wrapper config from different shapes (`ApiConfig` vs
// runtime `payload`) and stay responsible for applying it on top of the body
// this module returns.

const DATA_URL_RE = /^data:([^;,]+)(?:;[^,]*)*;base64,(.*)$/s;

export function imageDataFromDataUrl(dataUrl) {
  const match = DATA_URL_RE.exec(dataUrl);

  if (!match) {
    throw new Error('Invalid image data URL: expected `data:<mime>;base64,<data>`.');
  }

  return {
    mimeType: match[1],
    data: match[2]
  };
}

// ----- Responses (OpenAI-compatible Responses API) -----

export function buildResponsesImageBody({ model, instructions, userPrompt, imageDataUrl }) {
  return {
    model,
    instructions,
    input: [
      {
        role: 'user',
        content: [
          { type: 'input_text', text: userPrompt },
          { type: 'input_image', image_url: imageDataUrl, detail: 'auto' }
        ]
      }
    ]
  };
}

export function buildResponsesTextBody({ model, instructions, input }) {
  return {
    model,
    instructions,
    input
  };
}

export function buildResponsesFollowUpBody({ model, instructions, input, previousResponseId }) {
  const body = {
    model,
    instructions,
    input
  };
  if (previousResponseId) {
    body.previous_response_id = previousResponseId;
  }
  return body;
}

// ----- Chat Completions -----

export function buildChatImageBody({ model, instructions, userPrompt, imageDataUrl }) {
  return {
    model,
    messages: [
      { role: 'system', content: instructions },
      {
        role: 'user',
        content: [
          { type: 'text', text: userPrompt },
          { type: 'image_url', image_url: { url: imageDataUrl } }
        ]
      }
    ]
  };
}

export function buildChatTextBody({ model, instructions, userContent }) {
  return {
    model,
    messages: [
      { role: 'system', content: instructions },
      { role: 'user', content: userContent }
    ]
  };
}

// ----- Gemini -----

export function buildGeminiImageBody({ instructions, userPrompt, imageDataUrl }) {
  const image = imageDataFromDataUrl(imageDataUrl);
  return {
    system_instruction: { parts: [{ text: instructions }] },
    contents: [
      {
        role: 'user',
        parts: [
          { text: userPrompt },
          { inline_data: { mime_type: image.mimeType, data: image.data } }
        ]
      }
    ]
  };
}

export function buildGeminiTextBody({ instructions, userText }) {
  return {
    system_instruction: { parts: [{ text: instructions }] },
    contents: [
      {
        role: 'user',
        parts: [{ text: userText }]
      }
    ]
  };
}

// ----- Anthropic -----

export function buildAnthropicImageBody({ model, instructions, userPrompt, imageDataUrl }) {
  const image = imageDataFromDataUrl(imageDataUrl);
  return {
    model,
    system: instructions,
    messages: [
      {
        role: 'user',
        content: [
          { type: 'text', text: userPrompt },
          {
            type: 'image',
            source: { type: 'base64', media_type: image.mimeType, data: image.data }
          }
        ]
      }
    ]
  };
}

export function buildAnthropicTextBody({ model, instructions, userText }) {
  return {
    model,
    system: instructions,
    messages: [
      {
        role: 'user',
        content: [{ type: 'text', text: userText }]
      }
    ]
  };
}
