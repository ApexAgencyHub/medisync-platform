import { AuthResponseSchema, type AuthResponse } from "@medisync/contracts";

const SESSION_STORAGE_KEY = "medisync.session.v1";
export const SESSION_CHANGE_EVENT = "medisync:session-changed";
/**
 * Non-secret placeholder stored in localStorage instead of the raw JWT.
 * Actual API authentication is carried strictly by the HttpOnly session cookie.
 */
export const COOKIE_SESSION_TOKEN = "__cookie_session__";

export function isCookieSessionToken(token: string | null | undefined): boolean {
  return !token || token === COOKIE_SESSION_TOKEN;
}

let cachedRawSession: string | null | undefined = undefined;
let cachedParsedSession: AuthResponse | null = null;

export function readStoredSession(): AuthResponse | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (raw === cachedRawSession) {
      return cachedParsedSession;
    }
    cachedRawSession = raw;
    if (!raw) {
      cachedParsedSession = null;
      return null;
    }
    const parsed = AuthResponseSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) {
      cachedParsedSession = null;
      return null;
    }
    if (parsed.data.token !== COOKIE_SESSION_TOKEN) {
      const scrubbed: AuthResponse = {
        token: COOKIE_SESSION_TOKEN,
        user: parsed.data.user,
      };
      const serialized = JSON.stringify(scrubbed);
      window.localStorage.setItem(SESSION_STORAGE_KEY, serialized);
      cachedRawSession = serialized;
      cachedParsedSession = scrubbed;
      return scrubbed;
    }
    cachedParsedSession = parsed.data;
    return cachedParsedSession;
  } catch {
    cachedRawSession = undefined;
    cachedParsedSession = null;
    return null;
  }
}

export function writeStoredSession(session: AuthResponse): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    const sanitized: AuthResponse = {
      token: COOKIE_SESSION_TOKEN,
      user: session.user,
    };
    const serialized = JSON.stringify(sanitized);
    window.localStorage.setItem(SESSION_STORAGE_KEY, serialized);
    cachedRawSession = serialized;
    cachedParsedSession = sanitized;
    window.dispatchEvent(new Event(SESSION_CHANGE_EVENT));
  } catch {
    // Ignore storage quota / private mode restrictions
  }
}

export function clearStoredSession(): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
    cachedRawSession = null;
    cachedParsedSession = null;
    window.dispatchEvent(new Event(SESSION_CHANGE_EVENT));
  } catch {
    // Ignore storage access errors
  }
}

/**
 * Revokes the current JWT on the backend (Redis blacklist + HttpOnly cookie clear
 * + USER_LOGOUT audit log) and clears local browser session storage cleanly.
 */
export function revokeClientSession(apiBaseUrl?: string): void {
  const existing = readStoredSession();
  clearStoredSession();
  if (typeof window === "undefined") {
    return;
  }
  const base = (
    apiBaseUrl ??
    process.env.NEXT_PUBLIC_API_URL ??
    "http://127.0.0.1:4000"
  ).replace(/\/+$/, "");
  const headers: Record<string, string> = {};
  if (existing?.token && !isCookieSessionToken(existing.token)) {
    headers.authorization = `Bearer ${existing.token}`;
  }
  void fetch(`${base}/v1/auth/logout`, {
    method: "POST",
    credentials: "include",
    headers,
    keepalive: true,
  }).catch(() => undefined);
}
