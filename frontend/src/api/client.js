/**
 * HTTP client used when VITE_API_MODE=live.
 *
 * Talks to the two Spring Cloud Gateways:
 *   gateway-1 (:9000) -> auth, contractors, equipment
 *   gateway-2 (:9001) -> rentals, dispatch
 *
 * Every call carries the JWT in an `Authorization: Bearer` header, and every
 * error is normalised into an `ApiError { status, message, details }` that is
 * shaped exactly like the mock API's errors — so the UI needs no changes.
 */

import { GATEWAY_1, GATEWAY_2, TOKEN_KEY } from '../config.js';
import { ApiError } from './errors.js';

export { ApiError };

export function getToken() {
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

const NETWORK_MSG =
  'Cannot reach the backend. Start gateway-1 (:9000) and gateway-2 (:9001), or set VITE_API_MODE=mock.';

async function request(base, path, { method = 'GET', body, signal } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(`${base}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
  } catch {
    throw new ApiError(0, NETWORK_MSG);
  }

  if (res.status === 204) return null;

  let payload = null;
  const text = await res.text();
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = { message: text };
    }
  }

  if (!res.ok) {
    const message =
      payload?.message ||
      payload?.error ||
      `Request failed with status ${res.status}`;
    throw new ApiError(res.status, message, payload?.fields || payload?.details);
  }

  return payload;
}

/** Prefix helper: `/api/contractors/5` -> full URL against a gateway. */
const g1 = (p) => request(GATEWAY_1, p);
const g2 = (p) => request(GATEWAY_2, p);

export const http = {
  get1: (p) => g1(p),
  post1: (p, body) => g1(p, { method: 'POST', body }),
  put1: (p, body) => g1(p, { method: 'PUT', body }),
  del1: (p) => g1(p, { method: 'DELETE' }),

  get2: (p) => g2(p),
  post2: (p, body) => g2(p, { method: 'POST', body }),
  put2: (p, body) => g2(p, { method: 'PUT', body }),
  del2: (p) => g2(p, { method: 'DELETE' }),
};
