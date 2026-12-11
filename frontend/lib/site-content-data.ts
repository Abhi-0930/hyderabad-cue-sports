/* Homepage banners and section order: shared types, the built-in default
   copy (exactly what the homepage shows by default) and input clean-up.
   Neutral module so both the server page and client components can use it. */

export type SectionKey =
  | "hero" | "categories" | "featured" | "promo" | "equipment" | "accessories"
  | "statement" | "sizes" | "reviews" | "consultation" | "newsletter";

export type SiteBanner = {
  id: string;
  placement: "hero" | "promo" | "statement";
  position: number;
  kicker?: string | null;
  title: string;
  highlight?: string | null;
  subtitle?: string | null;
  ctaLabel: string;
  ctaHref: string;
  cta2Label?: string | null;
  cta2Href?: string | null;
  image: string;
  imageAlt?: string | null;
  theme: string;
  customColor?: string | null;
};

export type LayoutItem = { key: SectionKey; visible: boolean };

export type SiteContent = { banners: SiteBanner[]; layout: LayoutItem[] };

export const SECTION_KEYS: SectionKey[] = [
  "hero", "categories", "featured", "promo", "equipment", "accessories",
  "statement", "sizes", "reviews", "consultation", "newsletter",
];

export const DEFAULT_SITE_CONTENT: SiteContent = {
  layout: SECTION_KEYS.map((key) => ({ key, visible: true })),
  banners: [
    {
      id: "hero", placement: "hero", position: 0,
      title: "Where every\nshot begins with", highlight: "excellence.",
      ctaLabel: "Shop Tables", ctaHref: "/shop?category=Snooker+Tables",
      cta2Label: "Shop Equipment", cta2Href: "/shop",
      image: "/images/snooker-hero.jpg", imageAlt: "Professional snooker table in an elegant room",
      theme: "default",
    },
    {
      id: "promo-premium-snooker-tables", placement: "promo", position: 0,
      kicker: "Premium", title: "Snooker Tables",
      ctaLabel: "Shop Now", ctaHref: "/shop?category=Snooker+Tables",
      image: "/images/banners/banner-snooker-tables-clean.jpg",
      imageAlt: "Luxury tournament snooker table with dark wood carved legs in an elegant hall",
      theme: "dark",
    },
    {
      id: "promo-professional-cue-equipment", placement: "promo", position: 1,
      kicker: "Professional", title: "Cue Equipment",
      ctaLabel: "Explore Range", ctaHref: "/shop?category=Cues",
      image: "/images/banners/banner-cue-equipment-clean.jpg",
      imageAlt: "Handcrafted professional snooker cue sticks, tips and chalk on green billiard cloth",
      theme: "light",
    },
    {
      id: "promo-essential-table-accessories", placement: "promo", position: 2,
      kicker: "Essential", title: "Table Accessories",
      ctaLabel: "Shop Now", ctaHref: "/shop?category=Table+Accessories",
      image: "/images/banners/banner-table-accessories-clean.jpg",
      imageAlt: "Snooker table accessories with green cloth, balls, triangle rack, and brass net pockets",
      theme: "accessories",
    },
    {
      id: "promo-craft-scoreboards", placement: "promo", position: 3,
      title: "Scoreboards", subtitle: "Keep Track of Every Frame",
      ctaLabel: "Shop Now", ctaHref: "/shop?category=Scoreboards",
      image: "/images/banners/banner-scoreboards-clean.jpg",
      imageAlt: "Handcrafted mahogany snooker scoreboard with brass rails and pointers on wall",
      theme: "scoreboards",
    },
    {
      id: "statement", placement: "statement", position: 0,
      title: "Create your perfect", highlight: "snooker space.",
      subtitle: "Explore premium snooker tables for homes, clubs and professional playing environments.",
      ctaLabel: "Explore collection", ctaHref: "/shop",
      image: "/images/snooker-detail.jpg", imageAlt: "Close view of a professional snooker table",
      theme: "default",
    },
  ],
};

/** Keep only known sections; any missing section goes at the end, shown */
export function normalizeSiteContent(data: unknown): SiteContent | null {
  const d = data as Partial<SiteContent> | null;
  if (!d || !Array.isArray(d.banners) || !Array.isArray(d.layout)) return null;
  const layout = d.layout.filter((l): l is LayoutItem => !!l && SECTION_KEYS.includes(l.key as SectionKey));
  for (const key of SECTION_KEYS) if (!layout.some((l) => l.key === key)) layout.push({ key, visible: true });
  return { banners: d.banners as SiteBanner[], layout };
}
