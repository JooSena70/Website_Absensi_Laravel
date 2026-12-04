import axios from 'axios';
import {
  SESSION_KEYS,
  clearSession,
  isIdleExpired,
  readSession,
  resolvePortalFromApiUrl,
  touchSessionActivity,
} from '../utils/portalSession';

const PUBLIC_AUTH_PATHS = [
  '/auth/login',
  '/auth/admin/login',
  '/auth/forgot-password',
  '/auth/reset-password',
  '/server-time',
];

const client = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8000/api',
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
});

// Request Interceptor: sisipkan Bearer token sesuai portal aktif/tujuan
client.interceptors.request.use(
  (config) => {
    const pathname = typeof window !== 'undefined' ? window.location.pathname : '';
    const portal = config.portal || resolvePortalFromApiUrl(config.url, pathname);
    config._portal = portal;

    const cleanUrl = String(config.url || '').split('?')[0];
    const isPublicEndpoint = PUBLIC_AUTH_PATHS.some((path) => cleanUrl.startsWith(path));

    if (!isPublicEndpoint) {
      const hadRaw = Boolean(localStorage.getItem(SESSION_KEYS[portal]));
      const session = readSession(localStorage, portal);

      if (session?.token) {
        config.headers.Authorization = `Bearer ${session.token}`;
      } else if (hadRaw) {
        // Sesi kedaluwarsa karena idle 30 menit sebelum request terkirim
        window.dispatchEvent(new CustomEvent('auth:portal-expired', { detail: { portal, reason: 'idle' } }));
      } else if (hadRaw === false) {
        // Check if session had expired earlier cleanly without noisy event on public pages
      }
    }

    if (config.data instanceof FormData) {
      delete config.headers['Content-Type'];
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor: catat aktivitas portal & tangani 401 per portal secara independen
client.interceptors.response.use(
  (response) => {
    const portal = response.config?._portal;
    const cleanUrl = String(response.config?.url || '').split('?')[0];
    const isPublicEndpoint = PUBLIC_AUTH_PATHS.some((path) => cleanUrl.startsWith(path));

    if (portal && !isPublicEndpoint && !response.config?.skipActivityTouch) {
      touchSessionActivity(localStorage, portal);
      window.dispatchEvent(new CustomEvent('auth:portal-activity', { detail: { portal } }));
    }

    return response;
  },
  (error) => {
    const config = error.config || {};
    const cleanUrl = String(config.url || '').split('?')[0];
    const isLoginAttempt = cleanUrl.includes('/auth/login') || cleanUrl.includes('/auth/admin/login');

    if (error.response?.status === 401 && !isLoginAttempt) {
      const pathname = typeof window !== 'undefined' ? window.location.pathname : '';
      const portal = config._portal || resolvePortalFromApiUrl(cleanUrl, pathname);
      const rawSession = localStorage.getItem(SESSION_KEYS[portal]);
      let reason = 'unauthorized';
      if (rawSession) {
        try {
          if (isIdleExpired(JSON.parse(rawSession))) {
            reason = 'idle';
          }
        } catch {
          // Abaikan error parsing
        }
      }
      clearSession(localStorage, portal);
      window.dispatchEvent(new CustomEvent('auth:portal-unauthorized', { detail: { portal, reason } }));
    }

    return Promise.reject(error);
  }
);

export default client;
