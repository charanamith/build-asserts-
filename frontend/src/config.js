/**
 * Central configuration for the frontend.
 *
 * Everything that differs between the "demo with mock data" mode and the
 * "real backend" mode lives here, so switching is a one-line change.
 */

const rawMode = import.meta.env.VITE_API_MODE;

/** 'mock' = in-browser demo data, 'live' = real gateways. */
export const API_MODE = rawMode === 'live' ? 'live' : 'mock';

/** Primary gateway: contractor, equipment and auth APIs. */
export const GATEWAY_1 =
  import.meta.env.VITE_GATEWAY_1_URL || 'http://localhost:9000';

/** Secondary gateway: rental and dispatch APIs. */
export const GATEWAY_2 =
  import.meta.env.VITE_GATEWAY_2_URL || 'http://localhost:9001';

/** localStorage key for the JWT. */
export const TOKEN_KEY = 'buildasset.token';

/** localStorage key for the cached user profile. */
export const USER_KEY = 'buildasset.user';

/** How long (ms) the mock API pretends to take, so the UI shows real loading states. */
export const MOCK_LATENCY = 350;
