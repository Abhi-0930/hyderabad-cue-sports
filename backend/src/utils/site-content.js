/* =========================================================
   Homepage banners and section order — shared definitions.
   The storefront keeps the same copy as its built-in fallback, so the
   seeded rows below must match what the homepage shows today.
   ========================================================= */

/** Homepage sections, in today's order. Keys are fixed: the admin can only reorder / hide them. */
const SECTIONS = [
  { key: "hero", label: "Hero banner" },
  { key: "categories", label: "Category cards" },
  { key: "featured", label: "Featured Products" },
  { key: "promo", label: "In The Spotlight (promo banners)" },
  { key: "equipment", label: "Shop by Equipment" },
  { key: "accessories", label: "Everything you need for the game" },
  { key: "statement", label: "Create your perfect snooker space" },
  { key: "sizes", label: "Shop tables by size" },
  { key: "reviews", label: "What our customers say" },
  { key: "consultation", label: "Not sure which table fits your room?" },
  { key: "newsletter", label: "Get new arrivals & offers first" },
];
const SECTION_KEYS = SECTIONS.map((s) => s.key);

/** Banner spots on the homepage */
const PLACEMENTS = ["hero", "promo", "statement"];

/** Colour themes. Promo banners pick one; hero and statement use "default". */
const THEMES = {
  hero: ["default"],
  statement: ["default"],
  promo: ["dark", "light", "accessories", "scoreboards"],
};

const HEX = /^#[0-9a-fA-F]{6}$/;
const SAFE_HREF = /^\/(?!\/)[^\s<>"'`]*$/; // same-site paths only
const SAFE_IMAGE = /^(\/(?!\/)[^\s<>"'`]+|https:\/\/[^\s<>"'`]+)$/;

const DEFAULT_LAYOUT = SECTION_KEYS.map((key) => ({ key, visible: true }));

/** Exactly what the homepage shows today */
const DEFAULT_BANNERS = [
  {
    id: "hero",
    placement: "hero",
    position: 0,
    is_active: true,
    kicker: null,
    title: "Where every\nshot begins with",
    highlight: "excellence.",
    subtitle: null,
    cta_label: "Shop Tables",
    cta_href: "/shop?category=Snooker+Tables",
    cta2_label: "Shop Equipment",
    cta2_href: "/shop",
    image: "/images/snooker-hero.jpg",
    image_alt: "Professional snooker table in an elegant room",
    theme: "default",
    custom_color: null,
  },
  {
    id: "promo-premium-snooker-tables",
    placement: "promo",
    position: 0,
    is_active: true,
    kicker: "Premium",
    title: "Snooker Tables",
    highlight: null,
    subtitle: null,
    cta_label: "Shop Now",
    cta_href: "/shop?category=Snooker+Tables",
    cta2_label: null,
    cta2_href: null,
    image: "/images/banners/banner-snooker-tables-clean.jpg",
    image_alt: "Luxury tournament snooker table with dark wood carved legs in an elegant hall",
    theme: "dark",
    custom_color: null,
  },
  {
    id: "promo-professional-cue-equipment",
    placement: "promo",
    position: 1,
    is_active: true,
    kicker: "Professional",
    title: "Cue Equipment",
    highlight: null,
    subtitle: null,
    cta_label: "Explore Range",
    cta_href: "/shop?category=Cues",
    cta2_label: null,
    cta2_href: null,
    image: "/images/banners/banner-cue-equipment-clean.jpg",
    image_alt: "Handcrafted professional snooker cue sticks, tips and chalk on green billiard cloth",
    theme: "light",
    custom_color: null,
  },
  {
    id: "promo-essential-table-accessories",
    placement: "promo",
    position: 2,
    is_active: true,
    kicker: "Essential",
    title: "Table Accessories",
    highlight: null,
    subtitle: null,
    cta_label: "Shop Now",
    cta_href: "/shop?category=Table+Accessories",
    cta2_label: null,
    cta2_href: null,
    image: "/images/banners/banner-table-accessories-clean.jpg",
    image_alt: "Snooker table accessories with green cloth, balls, triangle rack, and brass net pockets",
    theme: "accessories",
    custom_color: null,
  },
  {
    id: "promo-craft-scoreboards",
    placement: "promo",
    position: 3,
    is_active: true,
    kicker: null,
    title: "Scoreboards",
    highlight: null,
    subtitle: "Keep Track of Every Frame",
    cta_label: "Shop Now",
    cta_href: "/shop?category=Scoreboards",
    cta2_label: null,
    cta2_href: null,
    image: "/images/banners/banner-scoreboards-clean.jpg",
    image_alt: "Handcrafted mahogany snooker scoreboard with brass rails and pointers on wall",
    theme: "scoreboards",
    custom_color: null,
  },
  {
    id: "statement",
    placement: "statement",
    position: 0,
    is_active: true,
    kicker: null,
    title: "Create your perfect",
    highlight: "snooker space.",
    subtitle: "Explore premium snooker tables for homes, clubs and professional playing environments.",
    cta_label: "Explore collection",
    cta_href: "/shop",
    cta2_label: null,
    cta2_href: null,
    image: "/images/snooker-detail.jpg",
    image_alt: "Close view of a professional snooker table",
    theme: "default",
    custom_color: null,
  },
];

const BANNER_COLUMNS = [
  "placement", "position", "is_active", "kicker", "title", "highlight", "subtitle",
  "cta_label", "cta_href", "cta2_label", "cta2_href", "image", "image_alt", "theme", "custom_color",
];

const clean = (v, max) => {
  if (v === undefined || v === null) return null;
  const s = String(v).trim();
  return s ? s.slice(0, max) : null;
};

/**
 * Validate and normalise a banner from the admin panel.
 * Returns { banner } or { error }.
 */
function validateBanner(input, placementHint) {
  const placement = input.placement || placementHint;
  if (!PLACEMENTS.includes(placement)) return { error: "Unknown banner placement" };

  const title = clean(input.title, 120);
  if (!title) return { error: "Title is required" };

  const theme = input.theme || THEMES[placement][0];
  if (!THEMES[placement].includes(theme)) return { error: `Theme must be one of: ${THEMES[placement].join(", ")}` };

  const custom_color = clean(input.custom_color, 7);
  if (custom_color && !HEX.test(custom_color)) return { error: "Custom colour must look like #1A2B3C" };

  const image = clean(input.image, 500);
  if (!image || !SAFE_IMAGE.test(image)) return { error: "Image must be a site path (/images/…) or an https:// link" };

  const cta_label = clean(input.cta_label, 40);
  const cta_href = clean(input.cta_href, 300);
  if (!cta_label || !cta_href) return { error: "Button text and link are required" };
  if (!SAFE_HREF.test(cta_href)) return { error: "Button link must start with / (a page on this site)" };

  const cta2_label = clean(input.cta2_label, 40);
  const cta2_href = clean(input.cta2_href, 300);
  if ((cta2_label && !cta2_href) || (!cta2_label && cta2_href)) return { error: "Second button needs both text and a link" };
  if (cta2_href && !SAFE_HREF.test(cta2_href)) return { error: "Second button link must start with /" };

  const position = Number.isFinite(Number(input.position)) ? Math.max(0, Math.min(99, Math.round(Number(input.position)))) : 0;

  return {
    banner: {
      placement,
      position,
      is_active: input.is_active !== false,
      kicker: clean(input.kicker, 40),
      title,
      highlight: clean(input.highlight, 60),
      subtitle: clean(input.subtitle, 200),
      cta_label,
      cta_href,
      cta2_label,
      cta2_href,
      image,
      image_alt: clean(input.image_alt, 200) || title,
      theme,
      custom_color: custom_color ? custom_color.toLowerCase() : null,
    },
  };
}

/** Validate the homepage order: every known section exactly once, unknown keys dropped */
function validateLayout(input) {
  if (!Array.isArray(input)) return { error: "Layout must be a list of sections" };
  const seen = new Set();
  const layout = [];
  for (const item of input) {
    const key = item && typeof item.key === "string" ? item.key : null;
    if (!key || !SECTION_KEYS.includes(key) || seen.has(key)) continue;
    seen.add(key);
    layout.push({ key, visible: item.visible !== false });
  }
  for (const key of SECTION_KEYS) if (!seen.has(key)) layout.push({ key, visible: true });
  return { layout };
}

/** Database row → API shape */
function toApiBanner(r) {
  return {
    id: r.id,
    placement: r.placement,
    position: r.position,
    isActive: r.is_active,
    kicker: r.kicker,
    title: r.title,
    highlight: r.highlight,
    subtitle: r.subtitle,
    ctaLabel: r.cta_label,
    ctaHref: r.cta_href,
    cta2Label: r.cta2_label,
    cta2Href: r.cta2_href,
    image: r.image,
    imageAlt: r.image_alt,
    theme: r.theme,
    customColor: r.custom_color,
    updatedAt: r.updated_at,
  };
}

module.exports = {
  SECTIONS,
  SECTION_KEYS,
  PLACEMENTS,
  THEMES,
  DEFAULT_LAYOUT,
  DEFAULT_BANNERS,
  BANNER_COLUMNS,
  validateBanner,
  validateLayout,
  toApiBanner,
};
