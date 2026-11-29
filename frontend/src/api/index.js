/**
 * The single API surface the UI talks to.
 *
 *   API_MODE === 'mock'  -> in-browser demo data (no backend required)
 *   API_MODE ===  'live' -> real Spring Cloud Gateways
 *
 * Both implementations expose identical methods and identical errors, so
 * flipping `VITE_API_MODE` in `.env` is the ONLY change needed to go from the
 * demo to the real microservices.
 */

import { API_MODE } from '../config.js';
import { mockApi, resetDatabase } from './mockApi.js';
import { http } from './client.js';

const live = {
  auth: {
    login: (dto) => http.post1('/api/auth/login', dto),
    register: (dto) => http.post1('/api/auth/register', dto),
    me: () => http.get1('/api/auth/me'),
  },

  contractors: {
    list: () => http.get1('/api/contractors'),
    get: (id) => http.get1(`/api/contractors/${id}`),
    create: (dto) => http.post1('/api/contractors', dto),
    update: (id, dto) => http.put1(`/api/contractors/${id}`, dto),
    remove: (id) => http.del1(`/api/contractors/${id}`),
  },

  equipment: {
    list: () => http.get1('/api/equipment'),
    get: (id) => http.get1(`/api/equipment/${id}`),
    search: (q) => http.get1(`/api/equipment/search?q=${encodeURIComponent(q)}`),
    create: (dto) => http.post1('/api/equipment', dto),
    update: (id, dto) => http.put1(`/api/equipment/${id}`, dto),
    updateStatus: (id, status) =>
      http.put1(`/api/equipment/${id}/status`, { status }),
    remove: (id) => http.del1(`/api/equipment/${id}`),
  },

  rentals: {
    list: () => http.get2('/api/rentals'),
    get: (id) => http.get2(`/api/rentals/${id}`),
    create: (dto) => http.post2('/api/rentals', dto),
    cancel: (id) => http.put2(`/api/rentals/${id}/cancel`),
  },

  dispatches: {
    list: () => http.get2('/api/dispatch'),
    get: (id) => http.get2(`/api/dispatch/${id}`),
    create: (dto) => http.post2('/api/dispatch', dto),
    updateStatus: (id, status, notes) =>
      http.put2(`/api/dispatch/${id}/status`, { status, notes }),
    completeReturn: (id) => http.put2(`/api/dispatch/${id}/return`),
  },
};

export const api = API_MODE === 'live' ? live : mockApi;

export const isMock = API_MODE === 'mock';

export { resetDatabase };
export { ApiError } from './errors.js';
