"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface AccountSession {
  isLoggedIn: boolean;
  userName: string | null;
}

const STORAGE_KEY = "indevie:account-session";
const GUEST: AccountSession = { isLoggedIn: false, userName: null };

// Pages where the sign-in state can change, so the cached answer is re-checked.
const AUTH_PATHS = /^\/(account|login|register|forgot-password)/;

/**
 * Signed-in state for the header. Checked with the server once per browser session (and again
 * on the account / login pages), then remembered in sessionStorage, so ordinary page views cost
 * no extra request.
 */
export function useAccountSession(pathname: string) {
  const [session, setSession] = useState<AccountSession>(GUEST);
  const previousPath = useRef(pathname);

  useEffect(() => {
    // Re-check on the account / login pages and right after leaving them (logout lands on "/").
    const recheck = AUTH_PATHS.test(pathname) || AUTH_PATHS.test(previousPath.current);
    previousPath.current = pathname;

    let cached: AccountSession | null = null;
    try {
      cached = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || "null");
    } catch {
      cached = null;
    }

    if (cached && !recheck) {
      setSession(cached);
      return;
    }

    let cancelled = false;
    fetch("/api/auth/session", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        const next: AccountSession = { isLoggedIn: !!data.isLoggedIn, userName: data.userName ?? null };
        setSession(next);
        try {
          sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch {
          /* storage unavailable: the check just repeats on the next page */
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [pathname]);

  /** Forget the signed-in state right away (used when the customer logs out). */
  const clearSession = useCallback(() => {
    setSession(GUEST);
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
  }, []);

  return { ...session, clearSession };
}
