"use client";

import { useEffect, useState } from "react";
import { DEFAULT_SITE_CONTENT, normalizeSiteContent, type SiteContent } from "@/lib/site-content-data";

export type { LayoutItem, SectionKey, SiteBanner, SiteContent } from "@/lib/site-content-data";
export { DEFAULT_SITE_CONTENT, SECTION_KEYS } from "@/lib/site-content-data";

/* =========================================================
   Homepage banners and section order (browser side): the colour helpers
   and the hook the homepage uses. Data, types and defaults live in
   site-content-data.ts; the server fetch in site-content-server.ts.
   ========================================================= */

/** True when text on this colour should be white (WCAG relative luminance) */
export function isDarkColor(hex: string) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return true;
  const n = parseInt(m[1], 16);
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const L = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
  return L < 0.4;
}

/** Inline style + classes for a banner with a custom colour (none when it has none) */
export function tintProps(color?: string | null) {
  if (!color || !/^#[0-9a-f]{6}$/i.test(color)) return { className: "", style: undefined };
  return {
    className: `has-tint ${isDarkColor(color) ? "tint-dark" : "tint-light"}`,
    style: { "--banner-tint": color } as React.CSSProperties,
  };
}

/** Split a title on line breaks so admins can control where it wraps */
export const titleLines = (title: string) => title.split(/\n/);

let cache: SiteContent | null = null;

/**
 * Banners and order from the admin panel. The homepage server page passes
 * them in (no flash of old content); if it couldn't, the browser tries once
 * and the built-in copy is used meanwhile.
 */
export function useSiteContent(initial?: SiteContent | null): SiteContent {
  const [content, setContent] = useState<SiteContent>(initial ?? cache ?? DEFAULT_SITE_CONTENT);

  useEffect(() => {
    if (initial) {
      cache = initial;
      return;
    }
    const base = process.env.NEXT_PUBLIC_API_URL;
    // No backend configured (e.g. a preview deploy): keep the built-in copy
    if (!base || cache) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 4000);
    fetch(`${base}/api/site/content`, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        const data = json?.success ? normalizeSiteContent(json.data) : null;
        if (!data) return;
        cache = data;
        setContent(data);
      })
      .catch(() => undefined)
      .finally(() => window.clearTimeout(timer));
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [initial]);

  return content;
}
