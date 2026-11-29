import { useState, useEffect, useCallback } from 'react';
import { apiRequest, AUTH_STORAGE_KEYS, clearStoredAuth } from '../api/client';

function readAuthSnapshot(role) {
  const keys = AUTH_STORAGE_KEYS[role];
  const token = localStorage.getItem(keys.token);
  const rawUser = localStorage.getItem(keys.user);
  let user = null;
  if (rawUser) {
    try {
      user = JSON.parse(rawUser);
    } catch {
      user = null;
    }
  }
  const otherRole = role === 'customer' ? 'merchant' : 'customer';
  const hasConflictingSession = Boolean(localStorage.getItem(AUTH_STORAGE_KEYS[otherRole].token));

  return {
    token,
    user,
    isAuthenticated: Boolean(token && user),
    hasConflictingSession,
    conflictingRole: otherRole,
  };
}

export function useAuth(role) {
  const [auth, setAuth] = useState(() => readAuthSnapshot(role));
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const syncFromStorage = useCallback(() => {
    setAuth(readAuthSnapshot(role));
  }, [role]);

  useEffect(() => {
    window.addEventListener('selfpie:auth-changed', syncFromStorage);
    window.addEventListener('storage', syncFromStorage);
    return () => {
      window.removeEventListener('selfpie:auth-changed', syncFromStorage);
      window.removeEventListener('storage', syncFromStorage);
    };
  }, [syncFromStorage]);

  const authenticate = async ({ mode, email, password, shopName, location, upiId, prepTime }) => {
    setIsLoading(true);
    setError('');
    const endpoint = mode === 'signup' ? '/api/auth/signup' : '/api/auth/login';
    const payload =
      mode === 'signup'
        ? { email, password, role, shopName, location, upiId, prepTime }
        : { email, password, role, location };

    try {
      const res = await apiRequest(endpoint, {
        method: 'POST',
        body: payload,
        skipAuth: true,
        role,
      });

      const keys = AUTH_STORAGE_KEYS[role];
      localStorage.setItem(keys.token, res.token);
      localStorage.setItem(keys.user, JSON.stringify(res.user));
      window.dispatchEvent(new CustomEvent('selfpie:auth-changed', { detail: { role } }));
      setAuth(readAuthSnapshot(role));
      return { success: true, user: res.user };
    } catch (err) {
      const msg = err.message || 'Authentication failed';
      setError(msg);
      return { success: false, error: msg };
    } finally {
      setIsLoading(false);
    }
  };

  const logout = useCallback(() => {
    clearStoredAuth(role);
    setAuth(readAuthSnapshot(role));
  }, [role]);

  const clearConflictingSession = useCallback(() => {
    const otherRole = role === 'customer' ? 'merchant' : 'customer';
    clearStoredAuth(otherRole);
    setAuth(readAuthSnapshot(role));
  }, [role]);

  return {
    ...auth,
    isLoading,
    error,
    setError,
    authenticate,
    logout,
    clearConflictingSession,
  };
}
