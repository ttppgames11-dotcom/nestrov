import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import axiosClient from '../api/axiosClient';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem('lms_token'));
  const [user, setUser] = useState(() => {
    try {
      const raw = localStorage.getItem('lms_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [initializing, setInitializing] = useState(() => Boolean(localStorage.getItem('lms_token')));

  const clearSession = useCallback(() => {
    localStorage.removeItem('lms_token');
    localStorage.removeItem('lms_user');
    setToken(null);
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const currentToken = localStorage.getItem('lms_token');
    if (!currentToken) {
      setInitializing(false);
      return null;
    }

    try {
      const res = await axiosClient.get('/auth/me');
      const freshUser = res.data?.data?.user || null;
      if (freshUser) {
        localStorage.setItem('lms_user', JSON.stringify(freshUser));
        setUser(freshUser);
      } else {
        clearSession();
      }
      return freshUser;
    } catch {
      clearSession();
      return null;
    } finally {
      setInitializing(false);
    }
  }, [clearSession]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    const handleUnauthorized = () => {
      clearSession();
    };
    window.addEventListener('lms:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('lms:unauthorized', handleUnauthorized);
  }, [clearSession]);

  const login = async (email, password) => {
    const res = await axiosClient.post('/auth/login', { email, password });
    const payload = res.data?.data;
    if (!payload?.token || !payload?.user) {
      throw new Error('Unexpected login response from server.');
    }

    localStorage.setItem('lms_token', payload.token);
    localStorage.setItem('lms_user', JSON.stringify(payload.user));
    setToken(payload.token);
    setUser(payload.user);
    return payload.user;
  };

  const logout = async () => {
    try {
      if (localStorage.getItem('lms_token')) {
        await axiosClient.post('/auth/logout');
      }
    } catch {
      // Stateless token logout; clear local session regardless
    } finally {
      clearSession();
    }
  };

  const value = {
    token,
    user,
    initializing,
    isAuthenticated: Boolean(token && user),
    isAdmin: user?.role === 'admin',
    login,
    logout,
    refreshUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider.');
  }
  return ctx;
}
