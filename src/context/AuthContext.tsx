"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { ApiError, authApi, clearTokens, getAccessToken } from "@/lib/api";
import type { ApplicantProfile, RegisterPayload } from "@/types/api";

interface AuthContextValue {
  profile: ApplicantProfile | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<ApplicantProfile>;
  register: (payload: RegisterPayload) => Promise<ApplicantProfile>;
  loginWithGoogle: (idToken: string) => Promise<{ profile: ApplicantProfile; created: boolean }>;
  logout: () => void;
  refreshProfile: () => Promise<ApplicantProfile | null>;
  setProfile: React.Dispatch<React.SetStateAction<ApplicantProfile | null>>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);
const PROFILE_CACHE_KEY = "globed_profile_cache";

function readCachedProfile(): ApplicantProfile | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(PROFILE_CACHE_KEY);
    return raw ? (JSON.parse(raw) as ApplicantProfile) : null;
  } catch {
    return null;
  }
}

function writeCachedProfile(next: ApplicantProfile | null): void {
  if (typeof window === "undefined") return;
  try {
    if (next) window.sessionStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(next));
    else window.sessionStorage.removeItem(PROFILE_CACHE_KEY);
  } catch {
    // Ignore storage quota errors
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfileState] = useState<ApplicantProfile | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const setProfile: React.Dispatch<React.SetStateAction<ApplicantProfile | null>> = useCallback((action) => {
    setProfileState((prev) => {
      const next = typeof action === "function" ? action(prev) : action;
      writeCachedProfile(next);
      return next;
    });
  }, []);

  const refreshProfile = useCallback(async (): Promise<ApplicantProfile | null> => {
    const token = getAccessToken();
    if (!token) {
      setProfile(null);
      setIsLoading(false);
      return null;
    }

    try {
      const data = await authApi.getProfile();
      setProfile(data);
      return data;
    } catch (err) {
      const isAuthFailure =
        !getAccessToken() ||
        (err instanceof ApiError && (err.status === 401 || err.status === 403));
      if (isAuthFailure) {
        clearTokens();
        setProfile(null);
        return null;
      }
      // Keep cached/existing session on transient network/5xx errors
      return readCachedProfile();
    } finally {
      setIsLoading(false);
    }
  }, [setProfile]);

  useEffect(() => {
    let active = true;
    const token = getAccessToken();
    if (!token) {
      Promise.resolve().then(() => {
        if (!active) return;
        setProfile(null);
        setIsLoading(false);
      });
      return () => {
        active = false;
      };
    }

    const cached = readCachedProfile();
    if (cached) {
      Promise.resolve().then(() => {
        if (!active) return;
        setProfileState(cached);
        setIsLoading(false);
      });
    }

    authApi
      .getProfile()
      .then((data) => {
        if (active) setProfile(data);
      })
      .catch((err) => {
        if (!active) return;
        const isAuthFailure =
          !getAccessToken() ||
          (err instanceof ApiError && (err.status === 401 || err.status === 403));
        if (isAuthFailure) {
          clearTokens();
          setProfile(null);
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [setProfile]);

  const login = async (email: string, password: string): Promise<ApplicantProfile> => {
    await authApi.login(email, password);
    const loaded = await authApi.getProfile();
    setProfile(loaded);
    return loaded;
  };

  const register = async (payload: RegisterPayload): Promise<ApplicantProfile> => {
    const res = await authApi.register(payload);
    setProfile(res.profile);
    return res.profile;
  };

  const loginWithGoogle = async (idToken: string) => {
    const res = await authApi.google(idToken);
    setProfile(res.profile);
    return { profile: res.profile, created: res.created };
  };

  const logout = () => {
    clearTokens();
    setProfile(null);
  };

  return (
    <AuthContext.Provider
      value={{
        profile,
        isAuthenticated: Boolean(profile),
        isLoading,
        login,
        register,
        loginWithGoogle,
        logout,
        refreshProfile,
        setProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
