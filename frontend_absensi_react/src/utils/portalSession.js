export const SESSION_KEYS = {
  presence: 'presensi_session',
  admin: 'admin_session',
};

export const IDLE_TIMEOUT_MS = 30 * 60 * 1000;
export const ADMIN_ROLES = ['super_admin', 'admin', 'atasan'];

const PRESENCE_ONLY_PREFIXES = ['/presence/', '/attendance/', '/auth/login'];
const ADMIN_ONLY_PREFIXES = [
  '/auth/admin/login',
  '/dashboard/',
  '/admin/',
  '/attendance-corrections',
  '/users',
  '/dashboard-users',
  '/divisions',
  '/locations',
  '/shifts',
  '/holidays',
  '/settings',
  '/activity-logs',
  '/schedules',
  '/reports/',
  '/calendar/summary',
  '/calendar/users/',
  '/leave-requests/export',
];

export function resolvePortalFromPath(pathname = '') {
  if (pathname.startsWith('/admin') || pathname.startsWith('/supervisor')) {
    return 'admin';
  }
  return 'presence';
}

export function resolveLoginPathForPortal(portal) {
  return portal === 'admin' ? '/admin/login' : '/presensi/login';
}

export function isIdleExpired(session, now = Date.now()) {
  if (!session || typeof session !== 'object') return true;
  if (typeof session.lastActivityAt !== 'number' || Number.isNaN(session.lastActivityAt)) {
    return true;
  }
  return now - session.lastActivityAt >= IDLE_TIMEOUT_MS;
}

export function readSession(storage, portal, now = Date.now()) {
  if (!storage) return null;
  const key = SESSION_KEYS[portal];
  if (!key) return null;

  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.token || !parsed?.user || isIdleExpired(parsed, now)) {
      storage.removeItem(key);
      return null;
    }
    return parsed;
  } catch {
    storage.removeItem(key);
    return null;
  }
}

export function writeSession(storage, portal, { token, user, lastActivityAt = Date.now() }) {
  const key = SESSION_KEYS[portal];
  if (!storage || !key || !token || !user) return null;
  const payload = { token, user, lastActivityAt };
  storage.setItem(key, JSON.stringify(payload));
  return payload;
}

export function touchSessionActivity(storage, portal, now = Date.now()) {
  const session = readSession(storage, portal, now);
  if (!session) return false;
  writeSession(storage, portal, { ...session, lastActivityAt: now });
  return true;
}

export function clearSession(storage, portal) {
  const key = SESSION_KEYS[portal];
  if (storage && key) {
    storage.removeItem(key);
  }
}

export function migrateLegacyStorage(storage) {
  if (!storage) return;
  storage.removeItem('token');
  storage.removeItem('user');
}

export function canAutoSwitchPortal() {
  // Perpindahan antar portal selalu mewajibkan login ulang meskipun akun sama atau sesi belum habis
  return false;
}

export function buildPortalSwitchLoginUrl(targetPortal) {
  const targetPath = targetPortal === 'admin' ? '/admin/dashboard' : '/presensi';
  return `${resolveLoginPathForPortal(targetPortal)}?redirect=${encodeURIComponent(targetPath)}`;
}

export function isDifferentUserSession(otherSession, currentUser) {
  if (!otherSession?.user || !currentUser) return false;
  return Number(otherSession.user.id) !== Number(currentUser.id);
}

export function resolvePortalFromApiUrl(url = '', currentPathname = '') {
  const cleanUrl = String(url).split('?')[0];

  if (PRESENCE_ONLY_PREFIXES.some((prefix) => cleanUrl.startsWith(prefix))) {
    return 'presence';
  }
  if (/^\/leave-requests\/\d+\/approval$/.test(cleanUrl)) {
    return 'admin';
  }
  if (cleanUrl === '/attendances' || /^\/attendances\/\d+$/.test(cleanUrl) || cleanUrl === '/attendances/export') {
    return 'admin';
  }
  if (ADMIN_ONLY_PREFIXES.some((prefix) => cleanUrl.startsWith(prefix))) {
    return 'admin';
  }
  return resolvePortalFromPath(currentPathname);
}

export function sanitizeRedirectPath(rawRedirect, portal) {
  const fallback = portal === 'admin' ? '/admin/dashboard' : '/presensi';
  if (!rawRedirect || typeof rawRedirect !== 'string') return fallback;

  const trimmed = rawRedirect.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return fallback;

  const pathname = trimmed.split('?')[0];
  if (portal === 'admin') {
    if (pathname === '/admin/login') return fallback;
    if (pathname.startsWith('/admin/') || pathname.startsWith('/supervisor/')) {
      return trimmed;
    }
    return fallback;
  }

  if (pathname === '/login' || pathname === '/presensi/login') return fallback;
  if (pathname === '/presensi' || pathname === '/attendance' || pathname === '/history') {
    return trimmed;
  }
  return fallback;
}
