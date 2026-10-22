"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { authService } from "@/services/auth.service";

export interface User {
  id: number;
  name: string;
  email: string;
  avatar?: string | null;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  isInitializing: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
  updateUser: (partial: Partial<User>) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);
  const queryClient = useQueryClient();

  // Restore authentication on mount (and only on mount)
  useEffect(() => {
    const restoreAuth = () => {
      try {
        const storedUser = authService.getUser();
        const token = authService.getToken();

        // Only restore if both token and user data exist
        if (storedUser && token && authService.isAuthenticated()) {
          authService.syncTokenCookie();
          setUser(storedUser);
        } else {
          // Clear if partial data exists
          if (storedUser || token) {
            authService.logout();
          }
          setUser(null);
        }
      } catch (error) {
        console.error("Error restoring auth:", error);
        setUser(null);
      } finally {
        setIsInitializing(false);
      }
    };

    restoreAuth();
  }, []); // Only run on mount

  const login = async (email: string, password: string) => {
    setLoading(true);
    try {
      const response = await authService.signin({ email, password });
      // Drop all cached queries (decks, cards, stats) so data from a
      // previously signed-in account never leaks into this session.
      queryClient.clear();
      authService.setToken(response.token);
      authService.setUser(response.user);
      authService.syncTokenCookie();
      setUser(response.user);
    } catch (error) {
      authService.logout();
      setUser(null);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const signup = async (name: string, email: string, password: string) => {
    setLoading(true);
    try {
      const response = await authService.signup({ name, email, password });
      authService.setToken(response.token);
      authService.setUser(response.user);
      authService.syncTokenCookie();
      setUser(response.user);
    } catch (error) {
      authService.logout();
      queryClient.clear();
      setUser(null);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    authService.logout();
    // Clear all cached data so no decks/cards/stats from this account
    // are visible after switching to another account.
    queryClient.clear();
    setUser(null);
  };

  const updateUser = (partial: Partial<User>) => {
    setUser((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...partial };
      authService.setUser(next);
      return next;
    });
  };

  const value = React.useMemo(
    () => ({
      user,
      loading,
      isInitializing,
      isAuthenticated: !!user,
      login,
      signup,
      logout,
      updateUser,
    }),
    [user, loading, isInitializing] // login, signup, logout, updateUser are stable since they don't depend on changing closure vars or we can assume they just act on state setters
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
}
