/* Creates the homepage banner + layout tables and fills them with what the
   homepage shows today. Safe to run more than once: existing rows are kept.
   Run: node src/scripts/setup-site-content.js */
const path = require("path");
const dotenv = require("dotenv");

dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const db = require("../db");
const { DEFAULT_BANNERS, DEFAULT_LAYOUT, BANNER_COLUMNS } = require("../utils/site-content");

async function setup() {
  console.log("Creating site_banners and site_settings…");

  await db.query(`
    CREATE TABLE IF NOT EXISTS public.site_banners (
      id TEXT PRIMARY KEY,
      placement TEXT NOT NULL CHECK (placement IN ('hero', 'promo', 'statement')),
      position INTEGER NOT NULL DEFAULT 0,
      is_active BOOLEAN NOT NULL DEFAULT true,
      kicker TEXT,
      title TEXT NOT NULL,
      highlight TEXT,
      subtitle TEXT,
      cta_label TEXT NOT NULL,
      cta_href TEXT NOT NULL,
      cta2_label TEXT,
      cta2_href TEXT,
      image TEXT NOT NULL,
      image_alt TEXT,
      theme TEXT NOT NULL DEFAULT 'default',
      custom_color TEXT CHECK (custom_color IS NULL OR custom_color ~ '^#[0-9a-fA-F]{6}$'),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_site_banners_placement ON public.site_banners (placement, position);

    CREATE TABLE IF NOT EXISTS public.site_settings (
      key TEXT PRIMARY KEY,
      value JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    -- Only the backend (service connection) may read or write these tables
    ALTER TABLE public.site_banners ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS "Deny public direct access to site_banners" ON public.site_banners;
    CREATE POLICY "Deny public direct access to site_banners"
      ON public.site_banners FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

    DROP POLICY IF EXISTS "Deny public direct access to site_settings" ON public.site_settings;
    CREATE POLICY "Deny public direct access to site_settings"
      ON public.site_settings FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
  `);

  for (const b of DEFAULT_BANNERS) {
    const cols = ["id", ...BANNER_COLUMNS];
    const values = cols.map((c) => b[c] ?? null);
    const params = cols.map((_, i) => `$${i + 1}`).join(", ");
    await db.query(
      `INSERT INTO public.site_banners (${cols.join(", ")}) VALUES (${params}) ON CONFLICT (id) DO NOTHING`,
      values
    );
  }

  await db.query(
    `INSERT INTO public.site_settings (key, value) VALUES ('homepage_layout', $1::jsonb) ON CONFLICT (key) DO NOTHING`,
    [JSON.stringify(DEFAULT_LAYOUT)]
  );

  const { rows } = await db.query("SELECT placement, COUNT(*)::int AS n FROM public.site_banners GROUP BY placement ORDER BY placement");
  console.log("Banners:", rows.map((r) => `${r.placement}=${r.n}`).join(", "));
  console.log("Done.");
}

setup()
  .catch((err) => {
    console.error("Setup failed:", err.message);
    process.exitCode = 1;
  })
  .finally(() => db.pool.end());
