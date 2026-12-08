import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import authService from '../api/authService';
import {
  SESSION_KEYS,
  buildPortalSwitchLoginUrl,
  canAutoSwitchPortal,
  clearSession,
  isDifferentUserSession,
  isIdleExpired,
  migrateLegacyStorage,
  readSession,
  resolveLoginPathForPortal,
  resolvePortalFromPath,
  touchSessionActivity,
  writeSession,
} from '../utils/portalSession';

const AuthContext = createContext(null);

const IDLE_CHECK_INTERVAL_MS = 15 * 1000;
const DOM_ACTIVITY_THROTTLE_MS = 30 * 1000;
const SERVER_KEEPALIVE_INTERVAL_MS = 5 * 60 * 1000;

export const AuthProvider = ({ children }) => {
  const location = useLocation();
  const navigate = useNavigate();

  const [sessions, setSessions] = useState(() => {
    migrateLegacyStorage(localStorage);
    return {
      presence: readSession(localStorage, 'presence'),
      admin: readSession(localStorage, 'admin'),
    };
  });
  const [loading, setLoading] = useState(true);

  const lastDomActivityRef = useRef(0);
  const lastApiSyncRef = useRef({ presence: 0, admin: 0 });

  const searchParams = new URLSearchParams(location.search);
  const queryPortal = searchParams.get('portal');
  const routePortal =
    location.pathname === '/change-password' && (queryPortal === 'admin' || queryPortal === 'presence')
      ? queryPortal
      : resolvePortalFromPath(location.pathname);

  const setPortalSessionState = useCallback((portal, nextSession) => {
    setSessions((prev) => ({ ...prev, [portal]: nextSession }));
  }, []);

  const redirectOnPortalLoss = useCallback(
    (portal, reason = 'idle') => {
      const loginPath = resolveLoginPathForPortal(portal);
      const currentFull = `${location.pathname}${location.search}`;
      const isPublic = ['/login', '/presensi/login', '/admin/login', '/forgot-password', '/reset-password', '/unauthorized'].includes(
        location.pathname
      );

      if (isPublic) return;

      const currentActivePortal =
        location.pathname === '/change-password' && (queryPortal === 'admin' || queryPortal === 'presence')
          ? queryPortal
          : resolvePortalFromPath(location.pathname);

      if (currentActivePortal !== portal) return;

      const params = new URLSearchParams();
      if (currentFull && currentFull !== loginPath && currentFull !== '/change-password') {
        params.set('redirect', currentFull);
      }
      if (reason === 'idle') {
        params.set('reason', 'idle');
      }
      const queryStr = params.toString();
      navigate(queryStr ? `${loginPath}?${queryStr}` : loginPath, { replace: true });
    },
    [location.pathname, location.search, navigate, queryPortal]
  );

  // Verifikasi kedua sesi tersimpan saat aplikasi dimuat (tanpa saling mengganggu)
  const verifyStoredSessions = useCallback(async () => {
    migrateLegacyStorage(localStorage);
    const portals = ['presence', 'admin'];

    const results = await Promise.all(
      portals.map(async (portal) => {
        const stored = readSession(localStorage, portal);
        if (!stored?.token) {
          return [portal, null];
        }

        try {
          const response = await authService.getMe(portal, { skipActivityTouch: true });
          const userData = response.data || response.user || response;
          const preserved = writeSession(localStorage, portal, {
            token: stored.token,
            user: userData,
            lastActivityAt: stored.lastActivityAt,
          });
          return [portal, preserved];
        } catch {
          clearSession(localStorage, portal);
          return [portal, null];
        }
      })
    );

    const now = Date.now();
    lastDomActivityRef.current = now;
    lastApiSyncRef.current = { presence: now, admin: now };
    setSessions({
      presence: results.find(([p]) => p === 'presence')?.[1] ?? null,
      admin: results.find(([p]) => p === 'admin')?.[1] ?? null,
    });
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      if (active) {
        await verifyStoredSessions();
      }
    })();
    return () => {
      active = false;
    };
  }, [verifyStoredSessions]);

  // Sinkronkan event 401 / idle / aktivitas antar interceptor & antar tab
  useEffect(() => {
    const handlePortalExpiredOrUnauthorized = (portal, reason) => {
      clearSession(localStorage, portal);
      setPortalSessionState(portal, null);
      redirectOnPortalLoss(portal, reason);
    };

    const onUnauthorized = (e) => {
      const { portal, reason } = e.detail || {};
      if (portal) handlePortalExpiredOrUnauthorized(portal, reason || 'unauthorized');
    };

    const onExpired = (e) => {
      const { portal, reason } = e.detail || {};
      if (portal) handlePortalExpiredOrUnauthorized(portal, reason || 'idle');
    };

    const onActivity = (e) => {
      const { portal } = e.detail || {};
      if (portal) {
        lastApiSyncRef.current[portal] = Date.now();
        const latest = readSession(localStorage, portal);
        setPortalSessionState(portal, latest);
      }
    };

    const onStorage = (e) => {
      if (e.key === SESSION_KEYS.presence) {
        const next = readSession(localStorage, 'presence');
        setPortalSessionState('presence', next);
        if (!next) redirectOnPortalLoss('presence', 'logout');
      } else if (e.key === SESSION_KEYS.admin) {
        const next = readSession(localStorage, 'admin');
        setPortalSessionState('admin', next);
        if (!next) redirectOnPortalLoss('admin', 'logout');
      }
    };

    window.addEventListener('auth:portal-unauthorized', onUnauthorized);
    window.addEventListener('auth:portal-expired', onExpired);
    window.addEventListener('auth:portal-activity', onActivity);
    window.addEventListener('storage', onStorage);

    return () => {
      window.removeEventListener('auth:portal-unauthorized', onUnauthorized);
      window.removeEventListener('auth:portal-expired', onExpired);
      window.removeEventListener('auth:portal-activity', onActivity);
      window.removeEventListener('storage', onStorage);
    };
  }, [redirectOnPortalLoss, setPortalSessionState]);

  // Monitor aktivitas DOM & idle timeout 30 menit untuk portal yang sedang dibuka
  useEffect(() => {
    const activeSession = sessions[routePortal];
    const isProtectedRoute =
      location.pathname.startsWith('/admin') && location.pathname !== '/admin/login'
        ? true
        : location.pathname.startsWith('/supervisor') ||
          location.pathname === '/presensi' ||
          location.pathname === '/attendance' ||
          location.pathname === '/history' ||
          location.pathname === '/change-password';

    if (!isProtectedRoute || !activeSession?.token) {
      return undefined;
    }

    lastDomActivityRef.current = Date.now();
    let lastTouchWrite = 0;

    const handleUserInteraction = () => {
      const now = Date.now();
      lastDomActivityRef.current = now;
      if (now - lastTouchWrite >= DOM_ACTIVITY_THROTTLE_MS) {
        lastTouchWrite = now;
        touchSessionActivity(localStorage, routePortal, now);
      }
    };

    const evaluateIdle = async () => {
      const now = Date.now();
      const currentStored = readSession(localStorage, routePortal, now);

      if (!currentStored || isIdleExpired(currentStored, now)) {
        clearSession(localStorage, routePortal);
        setPortalSessionState(routePortal, null);
        redirectOnPortalLoss(routePortal, 'idle');
        return;
      }

      // Sinkronkan aktivitas DOM dengan server agar token Sanctum tidak kadaluwarsa saat user mengetik lama
      const hadRecentDomActivity = now - lastDomActivityRef.current < SERVER_KEEPALIVE_INTERVAL_MS;
      const needsServerSync = now - (lastApiSyncRef.current[routePortal] || 0) >= SERVER_KEEPALIVE_INTERVAL_MS;

      if (hadRecentDomActivity && needsServerSync) {
        lastApiSyncRef.current[routePortal] = now;
        try {
          await authService.getMe(routePortal, { skipActivityTouch: true });
        } catch {
          // 401 ditangani oleh interceptor response
        }
      }
    };

    const events = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart'];
    events.forEach((evt) => window.addEventListener(evt, handleUserInteraction, { passive: true }));
    window.addEventListener('visibilitychange', evaluateIdle);
    window.addEventListener('focus', evaluateIdle);
    const intervalId = window.setInterval(evaluateIdle, IDLE_CHECK_INTERVAL_MS);

    return () => {
      events.forEach((evt) => window.removeEventListener(evt, handleUserInteraction));
      window.removeEventListener('visibilitychange', evaluateIdle);
      window.removeEventListener('focus', evaluateIdle);
      window.clearInterval(intervalId);
    };
  }, [location.pathname, redirectOnPortalLoss, routePortal, sessions, setPortalSessionState]);

  const performPortalLogin = useCallback(
    async (portal, employee_id, password) => {
      const response =
        portal === 'admin'
          ? await authService.adminLogin({ employee_id, password })
          : await authService.login({ employee_id, password });

      const payload = response.data || response;
      const { token: receivedToken, user: receivedUser } = payload;

      // Akhiri sesi portal seberang agar perpindahan portal selalu mewajibkan login ulang & bebas sesi user lama
      const otherPortal = portal === 'admin' ? 'presence' : 'admin';
      const otherStored = readSession(localStorage, otherPortal);
      if (otherStored?.token || isDifferentUserSession(otherStored, receivedUser)) {
        try {
          if (otherStored?.token) {
            await authService.logout(otherPortal);
          }
        } catch {
          // Tetap bersihkan sesi lokal meskipun token seberang sudah tidak valid
        }
        clearSession(localStorage, otherPortal);
        setPortalSessionState(otherPortal, null);
      }

      const now = Date.now();
      const saved = writeSession(localStorage, portal, {
        token: receivedToken,
        user: receivedUser,
        lastActivityAt: now,
      });

      lastDomActivityRef.current = now;
      lastApiSyncRef.current[portal] = now;
      setPortalSessionState(portal, saved);
      return payload;
    },
    [setPortalSessionState]
  );

  const loginPresensi = useCallback(
    (employee_id, password) => performPortalLogin('presence', employee_id, password),
    [performPortalLogin]
  );

  const loginAdmin = useCallback(
    (employee_id, password) => performPortalLogin('admin', employee_id, password),
    [performPortalLogin]
  );

  const logoutPortal = useCallback(
    async (portal) => {
      const current = readSession(localStorage, portal);
      try {
        if (current?.token) {
          await authService.logout(portal);
        }
      } catch (error) {
        console.warn(`Gagal memanggil endpoint logout portal ${portal}:`, error);
      } finally {
        clearSession(localStorage, portal);
        setPortalSessionState(portal, null);
      }
    },
    [setPortalSessionState]
  );

  const logoutPresensi = useCallback(() => logoutPortal('presence'), [logoutPortal]);
  const logoutAdmin = useCallback(() => logoutPortal('admin'), [logoutPortal]);

  const updateUserForPortal = useCallback(
    (portal, updatedFields) => {
      setSessions((prev) => {
        const current = prev[portal];
        if (!current) return prev;
        const nextUser = { ...current.user, ...updatedFields };
        const next = writeSession(localStorage, portal, {
          token: current.token,
          user: nextUser,
          lastActivityAt: Date.now(),
        });

        const nextState = { ...prev, [portal]: next };
        // Jika password baru saja diganti oleh user yang sama, sinkronkan flag di portal lainnya juga
        const otherPortal = portal === 'admin' ? 'presence' : 'admin';
        const other = prev[otherPortal];
        if (
          other?.user &&
          Number(other.user.id) === Number(current.user.id) &&
          Object.prototype.hasOwnProperty.call(updatedFields, 'must_change_password')
        ) {
          nextState[otherPortal] = writeSession(localStorage, otherPortal, {
            token: other.token,
            user: { ...other.user, must_change_password: updatedFields.must_change_password },
            lastActivityAt: other.lastActivityAt,
          });
        }

        return nextState;
      });
    },
    []
  );

  const getPortalSwitchTarget = useCallback(
    (targetPortal, sourcePortal = routePortal) => {
      const sourceSession = readSession(localStorage, sourcePortal) || sessions[sourcePortal];
      const targetSession = readSession(localStorage, targetPortal);
      const canSwitch = canAutoSwitchPortal({
        sourceSession,
        targetSession,
        targetPortal,
        now: Date.now(),
      });

      const targetPath = targetPortal === 'admin' ? '/admin/dashboard' : '/presensi';
      if (canSwitch) {
        return targetPath;
      }

      return buildPortalSwitchLoginUrl(targetPortal);
    },
    [routePortal, sessions]
  );

  // Berpindah portal selalu menghapus sesi portal tujuan (bila ada) lalu mewajibkan login ulang
  const switchPortal = useCallback(
    async (targetPortal) => {
      await logoutPortal(targetPortal);
      navigate(buildPortalSwitchLoginUrl(targetPortal));
    },
    [logoutPortal, navigate]
  );

  const contextValue = {
    sessions,
    presensiSession: sessions.presence,
    adminSession: sessions.admin,
    loading,
    routePortal,
    loginPresensi,
    loginAdmin,
    logoutPresensi,
    logoutAdmin,
    logoutPortal,
    switchPortal,
    updateUserForPortal,
    refreshSessions: verifyStoredSessions,
    getPortalSwitchTarget,
  };

  return <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>;
};

export const useAuth = (portalOverride) => {
  const context = useContext(AuthContext);
  const location = useLocation();

  if (!context) {
    throw new Error('useAuth harus digunakan di dalam AuthProvider');
  }

  const searchParams = new URLSearchParams(location.search);
  const queryPortal = searchParams.get('portal');
  const changePasswordFallback = context.sessions.admin?.user?.must_change_password
    ? 'admin'
    : context.sessions.presence?.user?.must_change_password
    ? 'presence'
    : context.sessions.admin
    ? 'admin'
    : 'presence';
  const activePortal =
    portalOverride ||
    (location.pathname === '/change-password'
      ? queryPortal === 'admin' || queryPortal === 'presence'
        ? queryPortal
        : changePasswordFallback
      : resolvePortalFromPath(location.pathname));

  const activeSession = context.sessions[activePortal];

  return {
    ...context,
    activePortal,
    user: activeSession?.user || null,
    token: activeSession?.token || null,
    isAuthenticated: Boolean(activeSession?.token && activeSession?.user),
    login: activePortal === 'admin' ? context.loginAdmin : context.loginPresensi,
    logout: activePortal === 'admin' ? context.logoutAdmin : context.logoutPresensi,
    updateUser: (fields) => context.updateUserForPortal(activePortal, fields),
  };
};
