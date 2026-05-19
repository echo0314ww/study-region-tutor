import { describe, expect, it } from 'vitest';
import {
  PROXY_TOKEN_INVALID_MARKER,
  TUTOR_ERROR_CODES,
  TutorError,
  isProxyTokenInvalidMarker,
  isTutorError,
  serializeTutorError,
  stampProxyTokenInvalid,
  stripProxyTokenInvalidMarker,
  tutorErrorCode
} from '../src/shared/errors';

describe('TutorError', () => {
  it('preserves code, message, technicalDetail and status', () => {
    const error = new TutorError({
      code: TUTOR_ERROR_CODES.upstream5xx,
      message: '上游异常',
      technicalDetail: 'HTTP 503',
      status: 503
    });

    expect(error.code).toBe('upstream/5xx');
    expect(error.message).toBe('上游异常');
    expect(error.technicalDetail).toBe('HTTP 503');
    expect(error.status).toBe(503);
    expect(error.name).toBe('TutorError');
    expect(isTutorError(error)).toBe(true);
  });

  it('tutorErrorCode returns cancelled for AbortError-like errors', () => {
    const abort = Object.assign(new Error('aborted'), { name: 'AbortError' });
    expect(tutorErrorCode(abort)).toBe(TUTOR_ERROR_CODES.cancelled);

    const op = Object.assign(new Error('cancel'), { name: 'OperationCanceledError' });
    expect(tutorErrorCode(op)).toBe(TUTOR_ERROR_CODES.cancelled);
  });

  it('tutorErrorCode returns unknown for plain errors', () => {
    expect(tutorErrorCode(new Error('boom'))).toBe(TUTOR_ERROR_CODES.unknown);
    expect(tutorErrorCode('string')).toBe(TUTOR_ERROR_CODES.unknown);
  });

  it('serializeTutorError returns undefined for non-TutorError', () => {
    expect(serializeTutorError(new Error('boom'))).toBeUndefined();
    expect(serializeTutorError('x')).toBeUndefined();
  });

  it('serializeTutorError returns the IPC-safe payload', () => {
    const error = new TutorError({
      code: TUTOR_ERROR_CODES.configMissingApiKey,
      message: '请填写 API Key'
    });

    expect(serializeTutorError(error)).toEqual({
      name: 'TutorError',
      code: 'config/missing-api-key',
      message: '请填写 API Key'
    });
  });
});

describe('proxy token invalid marker', () => {
  it('stamps the marker exactly once', () => {
    const stamped = stampProxyTokenInvalid('Token expired');
    expect(stamped.startsWith(PROXY_TOKEN_INVALID_MARKER)).toBe(true);
    expect(stampProxyTokenInvalid(stamped)).toBe(stamped);
  });

  it('detects messages carrying the marker', () => {
    expect(isProxyTokenInvalidMarker('plain message')).toBe(false);
    expect(isProxyTokenInvalidMarker(stampProxyTokenInvalid('expired'))).toBe(true);
  });

  it('strips the marker and collapses extra whitespace for display', () => {
    const message = stampProxyTokenInvalid('Token expired');
    expect(stripProxyTokenInvalidMarker(message)).toBe('Token expired');
    expect(stripProxyTokenInvalidMarker('plain message')).toBe('plain message');
  });
});
