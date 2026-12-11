import { normalizeSiteContent, type SiteContent } from "@/lib/site-content-data";

/**
 * Banners and section order for the homepage, fetched on the server so the
 * page arrives with the admin's latest content (cached for 30 seconds).
 * Returns null when no backend is configured, it is slow (3 s) or it fails:
 * the homepage then uses its built-in copy.
 */
export async function fetchSiteContent(): Promise<SiteContent | null> {
  const base = process.env.NEXT_PUBLIC_API_URL;
  if (!base) return null;
  try {
    const res = await fetch(`${base}/api/site/content`, {
      next: { revalidate: 30 },
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return null;
    const json = await res.json();
    return json?.success ? normalizeSiteContent(json.data) : null;
  } catch {
    return null;
  }
}
