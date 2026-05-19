/**
 * Project-wide error taxonomy.
 *
 * The renderer needs to decide UI behavior (retry button, OCR fallback,
 * "open settings" prompt, etc.) without parsing Chinese error message
 * substrings. Wrap domain errors in {@link TutorError} with a machine-readable
 * `code` so callers can branch on `error.code`. The original `message` stays
 * human-readable; `technicalDetail` carries upstream/raw info for diagnostics.
 *
 * Adding a new code: pick the closest category, add it here, and update any
 * UI that needs to react. Unknown codes should be treated as `unknown`.
 */
export const TUTOR_ERROR_CODES = {
  // Generic / fallthrough
  unknown: 'unknown',
  cancelled: 'cancelled',
  validation: 'validation',
  ipcUntrustedSender: 'ipc/untrusted-sender',

  // Networking & upstream
  networkTimeout: 'network/timeout',
  networkUnreachable: 'network/unreachable',
  upstream4xx: 'upstream/4xx',
  upstream5xx: 'upstream/5xx',
  upstreamUnauthorized: 'upstream/unauthorized',
  upstreamRateLimited: 'upstream/rate-limited',
  upstreamInvalidResponse: 'upstream/invalid-response',

  // Configuration
  configMissingApiKey: 'config/missing-api-key',
  configMissingBaseUrl: 'config/missing-base-url',
  configInvalidBaseUrl: 'config/invalid-base-url',
  configSsrfBlocked: 'config/ssrf-blocked',
  configMissingProxy: 'config/missing-proxy',

  // OCR
  ocrEmpty: 'ocr/empty',
  ocrFailed: 'ocr/failed',
  ocrLanguageDataMissing: 'ocr/language-data-missing',

  // Capture
  captureNoDisplay: 'capture/no-display',
  capturePermissionDenied: 'capture/permission-denied',
  captureFailed: 'capture/failed',

  // Metadata extraction
  metadataInvalidJson: 'metadata/invalid-json',
  metadataMissing: 'metadata/missing',

  // Proxy
  proxyTokenInvalid: 'proxy/token-invalid',
  proxyConfigError: 'proxy/config-error'
} as const;

/**
 * Locale-independent marker embedded in error messages that need to be detected
 * across the IPC boundary. Electron does not preserve custom Error properties
 * over IPC, so we encode the marker into the message itself. The marker is
 * stripped from the user-facing text by callers.
 */
export const PROXY_TOKEN_INVALID_MARKER = '[E:proxy/token-invalid]';

export function stampProxyTokenInvalid(message: string): string {
  if (message.includes(PROXY_TOKEN_INVALID_MARKER)) {
    return message;
  }
  return `${PROXY_TOKEN_INVALID_MARKER} ${message}`;
}

export function stripProxyTokenInvalidMarker(message: string): string {
  return message.split(PROXY_TOKEN_INVALID_MARKER).join('').replace(/\s{2,}/g, ' ').trim();
}

export function isProxyTokenInvalidMarker(message: string): boolean {
  return message.includes(PROXY_TOKEN_INVALID_MARKER);
}

export type TutorErrorCode = (typeof TUTOR_ERROR_CODES)[keyof typeof TUTOR_ERROR_CODES];

export interface TutorErrorOptions {
  code: TutorErrorCode;
  message: string;
  technicalDetail?: string;
  cause?: unknown;
  status?: number;
}

export class TutorError extends Error {
  readonly code: TutorErrorCode;
  readonly technicalDetail?: string;
  readonly status?: number;

  constructor(options: TutorErrorOptions) {
    super(options.message);
    this.name = 'TutorError';
    this.code = options.code;
    this.technicalDetail = options.technicalDetail;
    this.status = options.status;

    if (options.cause !== undefined) {
      // Node 16+ supports the standard cause property.
      (this as Error & { cause?: unknown }).cause = options.cause;
    }
  }
}

export interface SerializedTutorError {
  name: 'TutorError';
  code: TutorErrorCode;
  message: string;
  technicalDetail?: string;
  status?: number;
}

export function isTutorError(error: unknown): error is TutorError {
  return error instanceof TutorError;
}

export function tutorErrorCode(error: unknown): TutorErrorCode {
  if (isTutorError(error)) {
    return error.code;
  }

  // Best-effort detection for AbortError / OperationCanceledError so the
  // renderer can route cancellations without depending on string matching.
  if (error instanceof Error) {
    if (error.name === 'AbortError' || error.name === 'OperationCanceledError') {
      return TUTOR_ERROR_CODES.cancelled;
    }
  }

  return TUTOR_ERROR_CODES.unknown;
}

export function serializeTutorError(error: unknown): SerializedTutorError | undefined {
  if (!isTutorError(error)) {
    return undefined;
  }

  return {
    name: 'TutorError',
    code: error.code,
    message: error.message,
    ...(error.technicalDetail ? { technicalDetail: error.technicalDetail } : {}),
    ...(error.status ? { status: error.status } : {})
  };
}
