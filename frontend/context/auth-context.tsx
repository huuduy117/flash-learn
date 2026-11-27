"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import authService, { AuthUser } from "@/services/auth.service";
import { SESSION_EXPIRED_EVENT } from "@/lib/api-client";

export type User = AuthUser;

interface AuthContextType {
  user: User | null;
  loading: boolean;
  isInitializing: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateUser: (partial: Partial<User>) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);
  const queryClient = useQueryClient();

  // Restore the session from the httpOnly cookie. There is no token in
  // localStorage anymore: if the cookie is valid, /api/auth/profile answers;
  // if the access cookie expired, the API client silently refreshes first.
  useEffect(() => {
    let cancelled = false;

    const restoreSession = async () => {
      try {
        const profile = await authService.getProfile();
        if (!cancelled) setUser(profile);
      } catch {
        if (!cancelled) {
          setUser(null);
          queryClient.clear();
        }
      } finally {
        if (!cancelled) setIsInitializing(false);
      }
    };

    restoreSession();

    return () => {
      cancelled = true;
    };
  }, [queryClient]);

  // Fired by the API client when a refresh attempt fails (token revoked,
  // reuse detected, or the refresh cookie expired).
  useEffect(() => {
    const onSessionExpired = () => {
      setUser(null);
      queryClient.clear();
    };

    window.addEventListener(SESSION_EXPIRED_EVENT, onSessionExpired);
    return () =>
      window.removeEventListener(SESSION_EXPIRED_EVENT, onSessionExpired);
  }, [queryClient]);

  const login = useCallback(
    async (email: string, password: string) => {
      setLoading(true);
      try {
        // Drop cached data from any previously signed-in account first.
        queryClient.clear();
        const response = await authService.signin({ email, password });
        setUser(response.user);
      } catch (error) {
        setUser(null);
        throw error;
      } finally {
        setLoading(false);
      }
    },
    [queryClient],
  );

  const signup = useCallback(
    async (name: string, email: string, password: string) => {
      setLoading(true);
      try {
        queryClient.clear();
        const response = await authService.signup({ name, email, password });
        setUser(response.user);
      } catch (error) {
        setUser(null);
        throw error;
      } finally {
        setLoading(false);
      }
    },
    [queryClient],
  );

  const logout = useCallback(async () => {
    // Revoke the refresh token server-side, then clear client caches.
    await authService.logout();
    queryClient.clear();
    setUser(null);
  }, [queryClient]);

  const refreshProfile = useCallback(async () => {
    try {
      const profile = await authService.getProfile();
      setUser(profile);
    } catch {
      // Ignore silent refresh error
    }
  }, []);

  const updateUser = useCallback((partial: Partial<User>) => {
    setUser((prev) => (prev ? { ...prev, ...partial } : prev));
  }, []);

  const value = React.useMemo(
    () => ({
      user,
      loading,
      isInitializing,
      isAuthenticated: !!user,
      login,
      signup,
      logout,
      refreshProfile,
      updateUser,
    }),
    [user, loading, isInitializing, login, signup, logout, refreshProfile, updateUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
}
