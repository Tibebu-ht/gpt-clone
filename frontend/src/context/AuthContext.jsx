import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { API_BASE_URL, api } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [providers, setProviders] = useState({ google: false, github: false });
  const [authError, setAuthError] = useState('');

  const refreshSession = useCallback(async () => {
    try {
      const response = await api.get('/auth/me');
      if (response.data?.success && response.data.data?.user) {
        setUser(response.data.data.user);
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setIsCheckingAuth(false);
    }
  }, []);

  useEffect(() => {
    // Capture OAuth callback outcome from URL query string, then clean URL
    const params = new URLSearchParams(window.location.search);
    const oauthError = params.get('auth_error');
    const oauthStatus = params.get('auth');

    if (oauthError) {
      setAuthError(oauthError);
    }
    if (oauthError || oauthStatus) {
      params.delete('auth_error');
      params.delete('auth');
      const nextSearch = params.toString();
      const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
      window.history.replaceState({}, document.title, nextUrl);
    }

    api
      .get('/auth/providers')
      .then(res => {
        if (res.data?.success && res.data.data) {
          setProviders(res.data.data);
        }
      })
      .catch(() => {
        // Keep defaults false if backend is unreachable
      });

    refreshSession();
  }, [refreshSession]);

  const login = useCallback(async ({ email, password }) => {
    setAuthError('');
    const response = await api.post('/auth/login', { email, password });
    const loggedInUser = response.data?.data?.user;
    setUser(loggedInUser || null);
    return loggedInUser;
  }, []);

  const register = useCallback(async ({ name, email, password }) => {
    setAuthError('');
    const response = await api.post('/auth/register', { name, email, password });
    const createdUser = response.data?.data?.user;
    setUser(createdUser || null);
    return createdUser;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Clear local session regardless of network outcome
    } finally {
      setUser(null);
    }
  }, []);

  const startOAuth = useCallback(
    provider => {
      if (!providers[provider]) {
        const label = provider === 'github' ? 'GitHub' : 'Google';
        const prefix = provider === 'github' ? 'GITHUB' : 'GOOGLE';
        setAuthError(
          `${label} login is not configured yet. Add ${prefix}_CLIENT_ID and ${prefix}_CLIENT_SECRET to BackEnd/.env and restart the server.`,
        );
        return;
      }
      setAuthError('');
      window.location.href = `${API_BASE_URL}/auth/${provider}`;
    },
    [providers],
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        isCheckingAuth,
        providers,
        authError,
        setAuthError,
        login,
        register,
        logout,
        startOAuth,
        clearUser: () => setUser(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
