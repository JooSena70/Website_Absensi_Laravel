import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SESSION_KEYS,
  IDLE_TIMEOUT_MS,
  readSession,
  writeSession,
  touchSessionActivity,
  clearSession,
  migrateLegacyStorage,
  isIdleExpired,
  canAutoSwitchPortal,
  resolvePortalFromApiUrl,
  resolveLoginPathForPortal,
  sanitizeRedirectPath,
} from '../src/utils/portalSession.js';

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, val) => map.set(key, String(val)),
    removeItem: (key) => map.delete(key),
  };
}

test('30 minute idle timeout expires only the idle portal session', () => {
  const storage = createMemoryStorage();
  const t0 = 1_700_000_000_000;

  writeSession(storage, 'admin', { token: 'adm-tok', user: { id: 1, role: 'admin' }, lastActivityAt: t0 });
  writeSession(storage, 'presence', { token: 'pre-tok', user: { id: 1, role: 'admin' }, lastActivityAt: t0 + 10_000 });

  assert.equal(isIdleExpired(readSession(storage, 'admin', t0 + IDLE_TIMEOUT_MS - 1), t0 + IDLE_TIMEOUT_MS - 1), false);
  assert.ok(readSession(storage, 'admin', t0 + IDLE_TIMEOUT_MS - 1));

  // Admin hits exactly 30 min idle -> cleared; presence was touched 10s later -> still active!
  assert.equal(readSession(storage, 'admin', t0 + IDLE_TIMEOUT_MS), null);
  assert.equal(storage.getItem(SESSION_KEYS.admin), null);
  assert.equal(readSession(storage, 'presence', t0 + IDLE_TIMEOUT_MS)?.token, 'pre-tok');

  touchSessionActivity(storage, 'presence', t0 + IDLE_TIMEOUT_MS);
  assert.equal(readSession(storage, 'presence', t0 + IDLE_TIMEOUT_MS + 60_000)?.token, 'pre-tok');
});

test('canAutoSwitchPortal enforces active status, non-idle, allowed role, and matching user.id (Opsi 1)', () => {
  const now = 1_700_000_000_000;
  const adminUser = { id: 2, role: 'admin' };
  const otherAdminUser = { id: 9, role: 'super_admin' };
  const empUser = { id: 5, role: 'karyawan' };

  const activeAdmin = { token: 'a', user: adminUser, lastActivityAt: now - 5_000 };
  const activePresenceSameUser = { token: 'p', user: adminUser, lastActivityAt: now - 5_000 };
  const activePresenceOtherUser = { token: 'p2', user: empUser, lastActivityAt: now - 5_000 };
  const expiredAdmin = { token: 'a-old', user: otherAdminUser, lastActivityAt: now - IDLE_TIMEOUT_MS - 1000 };

  assert.equal(
    canAutoSwitchPortal({ sourceSession: activeAdmin, targetSession: activePresenceSameUser, targetPortal: 'presence', now }),
    true
  );

  // Mismatched user.id in shared browser -> must re-login
  assert.equal(
    canAutoSwitchPortal({ sourceSession: activeAdmin, targetSession: activePresenceOtherUser, targetPortal: 'presence', now }),
    false
  );

  // Presence admin switching to other admin's session -> must re-login
  assert.equal(
    canAutoSwitchPortal({ sourceSession: activePresenceSameUser, targetSession: { token: 'x', user: otherAdminUser, lastActivityAt: now }, targetPortal: 'admin', now }),
    false
  );

  // Karyawan cannot auto-switch to admin even if empty/expired
  assert.equal(
    canAutoSwitchPortal({ sourceSession: { token: 'e', user: empUser, lastActivityAt: now }, targetSession: activeAdmin, targetPortal: 'admin', now }),
    false
  );

  // Expired target cannot auto-switch
  assert.equal(
    canAutoSwitchPortal({ sourceSession: { token: 'p9', user: otherAdminUser, lastActivityAt: now }, targetSession: expiredAdmin, targetPortal: 'admin', now }),
    false
  );
});

test('resolvePortalFromApiUrl maps portal-specific and shared endpoints accurately', () => {
  assert.equal(resolvePortalFromApiUrl('/presence/today', '/admin/dashboard'), 'presence');
  assert.equal(resolvePortalFromApiUrl('/attendance/history', '/presensi'), 'presence');
  assert.equal(resolvePortalFromApiUrl('/auth/login', '/admin/login'), 'presence');

  assert.equal(resolvePortalFromApiUrl('/auth/admin/login', '/login'), 'admin');
  assert.equal(resolvePortalFromApiUrl('/dashboard/summary', '/presensi'), 'admin');
  assert.equal(resolvePortalFromApiUrl('/attendances', '/presensi'), 'admin');
  assert.equal(resolvePortalFromApiUrl('/leave-requests/12/approval', '/presensi'), 'admin');
  assert.equal(resolvePortalFromApiUrl('/leave-requests/export', '/presensi'), 'admin');
  assert.equal(resolvePortalFromApiUrl('/calendar/summary', '/presensi'), 'admin');

  // Shared endpoints follow active browser path
  assert.equal(resolvePortalFromApiUrl('/announcements', '/admin/pengumuman'), 'admin');
  assert.equal(resolvePortalFromApiUrl('/announcements', '/presensi'), 'presence');
  assert.equal(resolvePortalFromApiUrl('/leave-requests', '/admin/pengajuan'), 'admin');
  assert.equal(resolvePortalFromApiUrl('/leave-requests', '/presensi'), 'presence');
  assert.equal(resolvePortalFromApiUrl('/attendances/5/photo', '/admin/monitoring'), 'admin');
  assert.equal(resolvePortalFromApiUrl('/attendances/5/photo', '/presensi'), 'presence');
  assert.equal(resolvePortalFromApiUrl('/auth/me', '/supervisor/dashboard'), 'admin');
});

test('sanitizeRedirectPath prevents open redirects and cross-portal mismatch', () => {
  assert.equal(sanitizeRedirectPath('/admin/pengajuan?status=menunggu', 'admin'), '/admin/pengajuan?status=menunggu');
  assert.equal(sanitizeRedirectPath('/supervisor/dashboard', 'admin'), '/supervisor/dashboard');
  assert.equal(sanitizeRedirectPath('https://evil.com', 'admin'), '/admin/dashboard');
  assert.equal(sanitizeRedirectPath('//evil.com/admin/dashboard', 'admin'), '/admin/dashboard');
  assert.equal(sanitizeRedirectPath('/presensi', 'admin'), '/admin/dashboard');
  assert.equal(sanitizeRedirectPath('/admin/login', 'admin'), '/admin/dashboard');

  assert.equal(sanitizeRedirectPath('/presensi', 'presence'), '/presensi');
  assert.equal(sanitizeRedirectPath('/presensi/login', 'presence'), '/presensi');
  assert.equal(sanitizeRedirectPath('/admin/dashboard', 'presence'), '/presensi');
  assert.equal(sanitizeRedirectPath('https://evil.com', 'presence'), '/presensi');
  assert.equal(resolveLoginPathForPortal('presence'), '/presensi/login');
  assert.equal(resolveLoginPathForPortal('admin'), '/admin/login');
});

test('migrateLegacyStorage removes single-session keys and clearSession removes only one portal', () => {
  const storage = createMemoryStorage({ token: 'old', user: '{}' });
  writeSession(storage, 'admin', { token: 'adm', user: { id: 1, role: 'admin' }, lastActivityAt: 100 });
  migrateLegacyStorage(storage);

  assert.equal(storage.getItem('token'), null);
  assert.equal(storage.getItem('user'), null);
  assert.ok(storage.getItem(SESSION_KEYS.admin));

  clearSession(storage, 'admin');
  assert.equal(storage.getItem(SESSION_KEYS.admin), null);
});
