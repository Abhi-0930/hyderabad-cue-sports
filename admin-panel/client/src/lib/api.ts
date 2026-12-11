/**
 * Dynamic Fastify API base URL resolver.
 * Supports:
 * - import.meta.env.VITE_API_URL or VITE_BACKEND_URL (if provided)
 * - Dynamic browser hostname: http://${window.location.hostname}:5000 (preserves localhost, 127.0.0.1, or LAN IPs)
 * - Fallback: http://localhost:5000
 */
export function getApiBaseUrl(): string {
  if (typeof window !== "undefined") {
    const envUrl =
      (import.meta as any).env?.VITE_API_URL ||
      (import.meta as any).env?.VITE_BACKEND_URL;
    if (envUrl) return envUrl;

    const hostname = window.location.hostname || "localhost";
    return `http://${hostname}:5000`;
  }
  return "http://localhost:5000";
}

export const API_BASE = getApiBaseUrl();

/**
 * Fetch for signed-in admin requests: sends the session cookie and, when the
 * login returned one, the bearer token kept in localStorage.
 */
export async function adminFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  try {
    const saved = localStorage.getItem("hcs_admin_user");
    const token = saved ? (JSON.parse(saved) as { token?: string }).token : undefined;
    if (token && !headers.has("Authorization")) headers.set("Authorization", `Bearer ${token}`);
  } catch {
    /* no saved session */
  }
  return fetch(`${API_BASE}${path}`, { ...init, headers, credentials: "include" });
}
