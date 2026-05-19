// Small parsers shared between proxy-server.mjs and tests. Kept side-effect
// free so tests can import without booting the HTTP server.

const DEFAULT_BIND_HOST = '0.0.0.0';

export function resolveBindHost(env) {
  const raw = typeof env?.TUTOR_PROXY_BIND_HOST === 'string' ? env.TUTOR_PROXY_BIND_HOST.trim() : '';
  return raw || DEFAULT_BIND_HOST;
}

export function shouldHideHealthDetails(env) {
  if (!env || typeof env.TUTOR_PROXY_HIDE_HEALTH_DETAILS !== 'string') {
    return false;
  }
  return /^(1|true|yes|on)$/i.test(env.TUTOR_PROXY_HIDE_HEALTH_DETAILS.trim());
}

export function shouldLogAccess(env) {
  const raw = typeof env?.TUTOR_PROXY_ACCESS_LOG === 'string' ? env.TUTOR_PROXY_ACCESS_LOG.trim().toLowerCase() : '';
  if (!raw) {
    return true;
  }
  return raw === '1' || raw === 'true' || raw === 'yes' || raw === 'on';
}

export function validateModelsPayload(payload) {
  if (typeof payload !== 'object' || payload === null) {
    const err = new Error('Invalid payload: expected JSON object.');
    err.status = 400;
    throw err;
  }
  if (typeof payload.providerId !== 'string' || !payload.providerId.trim()) {
    const err = new Error('Missing or invalid providerId.');
    err.status = 400;
    throw err;
  }
  if (payload.providerId.length > 256) {
    const err = new Error('providerId exceeds the 256 character limit.');
    err.status = 400;
    throw err;
  }
}
