"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Fragment, FormEvent, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowDown, ArrowRight, Check, CaretDown as ChevronDown, CaretLeft as ChevronLeft, CaretRight as ChevronRight, Heart, CircleNotch as Loader2, Minus, Plus, Ruler, MagnifyingGlass as Search, ShieldCheck, ShoppingBagOpen as ShoppingBag, ShoppingCartSimple as ShoppingCart, Sparkle as Sparkles, Star, Truck, X } from "@phosphor-icons/react";
import { accessoryCategories, accessoryDeals, collectionCards, formatInr, getProduct, Product, products, fetchStorefrontProducts, fetchStorefrontProductBySlug } from "@/lib/products";
import { ArrowLink, ProductCard, QuickViewModal, SectionHeading, SliderArrows, useStorefront } from "@/components/storefront-shell";
import { AnimatedAddToCart } from "@/components/animated-add-to-cart";
import { PromoBannerCarousel, type PromoSlide } from "@/components/promo-banner-carousel";
import { tintProps, titleLines, useSiteContent, type SectionKey, type SiteBanner, type SiteContent } from "@/lib/site-content";
import { ShopByEquipment } from "@/components/shop-by-equipment";
import { ConsultationPanel, CustomerReviews, NewsletterSignup, ShopBySize } from "@/components/home-sections";
import { applyShopFilters, readShopFilters, ShopToolbar } from "@/components/shop-filters";
import { ProductDetailView } from "@/components/product-detail";
import { ProductCardSkeleton, ProductDetailSkeleton, ProductGridSkeleton } from "@/components/skeletons";
import { buildProductUrl, verifyProductUrlSignature } from "@/lib/url";
import { Pagination, pageSlice } from "@/components/pagination";

/* ---------- Homepage banners (content from the admin panel) ---------- */

/** Promo theme → its built-in decoration */
function toPromoSlide(b: SiteBanner): PromoSlide {
  const theme = (["dark", "light", "accessories", "scoreboards"].includes(b.theme) ? b.theme : "dark") as PromoSlide["theme"];
  return {
    id: b.id,
    kicker: b.kicker ?? undefined,
    title: b.title,
    subtitle: b.subtitle ?? undefined,
    buttonText: b.ctaLabel,
    href: b.ctaHref,
    image: b.image,
    alt: b.imageAlt || b.title,
    theme,
    hasUnderline: theme === "light",
    isRibbonBadge: theme === "accessories",
    hasGoldBar: theme === "scoreboards",
    customColor: b.customColor ?? undefined,
  };
}

function BannerTitle({ banner }: { banner: SiteBanner }) {
  const lines = titleLines(banner.title);
  return (
    <>
      {lines.map((line, i) => (
        <Fragment key={i}>
          {line}
          {i < lines.length - 1 ? <br /> : null}
        </Fragment>
      ))}
      {banner.highlight ? <>{lines.length > 1 ? <br /> : " "}<em>{banner.highlight}</em></> : null}
    </>
  );
}

function HeroBanner({ banner }: { banner: SiteBanner }) {
  const tint = tintProps(banner.customColor);
  return (
    <section className={`hero-section ${tint.className}`.trim()} style={tint.style}>
      <div className="hero-media">
        <img src={banner.image} alt={banner.imageAlt || ""} />
        <div className="hero-media-fade" />
      </div>
      <div className="hero-content container">
        <div className="hero-copy">
          <h1><BannerTitle banner={banner} /></h1>
            <div className="hero-actions">
            <Link href={banner.ctaHref} className="button button-dark">
              {banner.ctaLabel} <ArrowRight size={15} />
            </Link>
            {banner.cta2Label && banner.cta2Href && (
              <Link href={banner.cta2Href} className="button button-light">
                {banner.cta2Label}
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function StatementBanner({ banner }: { banner: SiteBanner }) {
  const tint = tintProps(banner.customColor);
  return (
    <section className={`statement-banner ${tint.className}`.trim()} style={tint.style}>
      <div className="statement-banner-image"><img src={banner.image} alt={banner.imageAlt || ""} /></div>
      <div className="statement-banner-content">
        <h2><BannerTitle banner={banner} /></h2>
        <Link href={banner.ctaHref} className="statement-banner-cta">{banner.ctaLabel} <ArrowRight size={17} /></Link>
      </div>
    </section>
  );
}

export function HomePage({ siteContent }: { siteContent?: SiteContent | null } = {}) {
  const [quickProduct, setQuickProduct] = useState<Product | null>(null);
  const { showNotice } = useStorefront();
  const sliderRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);
  const [featuredProductsList, setFeaturedProductsList] = useState<Product[]>(() => products.slice(0, 8));
  const [featuredReady, setFeaturedReady] = useState(false);
  // Banners and section order come from the admin panel (built-in copy until then)
  const { banners, layout } = useSiteContent(siteContent);

  useEffect(() => {
    fetchStorefrontProducts()
      .then((all) => {
        if (all && all.length > 0) setFeaturedProductsList(all.slice(0, 8));
      })
      .finally(() => setFeaturedReady(true));
  }, []);

  const updateScrollButtons = () => {
    if (!sliderRef.current) return;
    const { scrollLeft, scrollWidth, clientWidth } = sliderRef.current;
    setCanScrollLeft(scrollLeft > 15);
    setCanScrollRight(scrollLeft + clientWidth < scrollWidth - 15);
  };

  useEffect(() => {
    updateScrollButtons();
    const el = sliderRef.current;
    if (!el) return;

    el.addEventListener("scroll", updateScrollButtons, { passive: true });
    window.addEventListener("resize", updateScrollButtons);

    return () => {
      el.removeEventListener("scroll", updateScrollButtons);
      window.removeEventListener("resize", updateScrollButtons);
    };
  }, []);

  const slide = (direction: "left" | "right") => {
    if (!sliderRef.current) return;
    // Card widths are fluid (4 per row on desktop), so move by one full view
    const offset = sliderRef.current.clientWidth;
    sliderRef.current.scrollBy({
      left: direction === "left" ? -offset : offset,
      behavior: "smooth"
    });
  };

  const hero = banners.find((b) => b.placement === "hero");
  const statement = banners.find((b) => b.placement === "statement");
  const promoSlides = banners
    .filter((b) => b.placement === "promo")
    .sort((a, b) => a.position - b.position)
    .map(toPromoSlide);

  // Every homepage section, by the key the admin panel uses to order / hide it
  const sections: Record<SectionKey, ReactNode> = {
    hero: hero ? <HeroBanner banner={hero} /> : null,
    categories: (
      <section className="category-showcase-section">
        <div className="container">
          <div className="category-showcase-grid">
            <Link href="/shop?category=Snooker+Tables" className="category-showcase-card">
              <div className="category-showcase-media">
                <img src="/images/categories/cat-snooker-tables.jpg" alt="Snooker Tables" />
                <div className="category-showcase-overlay" />
              </div>
              <div className="category-showcase-content">
                <span>Snooker Tables</span>
              </div>
            </Link>
            <Link href="/shop?category=Cue+Equipment" className="category-showcase-card">
              <div className="category-showcase-media">
                <img src="/images/categories/cat-cue-equipment.jpg" alt="Cue Equipment" />
                <div className="category-showcase-overlay" />
              </div>
              <div className="category-showcase-content">
                <span>Cue Equipment</span>
              </div>
            </Link>
            <Link href="/shop?category=Table+Accessories" className="category-showcase-card">
              <div className="category-showcase-media">
                <img src="/images/categories/cat-table-accessories.jpg" alt="Table Accessories" />
                <div className="category-showcase-overlay" />
              </div>
              <div className="category-showcase-content">
                <span>Table Accessories</span>
              </div>
            </Link>
            <Link href="/shop?category=Scoreboards" className="category-showcase-card">
              <div className="category-showcase-media">
                <img src="/images/categories/cat-scoreboards.jpg" alt="Scoreboards" />
                <div className="category-showcase-overlay" />
              </div>
              <div className="category-showcase-content">
                <span>Scoreboards</span>
              </div>
            </Link>
          </div>
        </div>
      </section>
    ),
    featured: (
      <section className="featured-products-section">
        <div className="featured-products-container">
          <div className="featured-header">
            <h2 className="featured-title">Featured Products</h2>
            <Link href="/shop" className="featured-view-all" aria-label="View all featured products">
              <ChevronRight size={22} className="view-all-arrow" />
            </Link>
          </div>

          {/* 1-Row Continuous Gesture Sliding Container with Desktop Arrow Controls */}
          <div className="featured-slider-wrapper">
            <button
              className={`featured-slide-nav prev ${canScrollLeft ? "visible" : "hidden"}`}
              onClick={() => slide("left")}
              aria-label="Slide previous products"
              tabIndex={canScrollLeft ? 0 : -1}
            >
              <ChevronLeft size={20} />
            </button>

            <div className="featured-cards-grid" ref={sliderRef}>
              {featuredReady
                ? featuredProductsList.map((product) => (
                    <ProductCard key={product.id} product={product} refTag="hcs_hp_featured" />
                  ))
                : Array.from({ length: 4 }).map((_, i) => <ProductCardSkeleton key={i} />)}
            </div>

            <button
              className={`featured-slide-nav next ${canScrollRight ? "visible" : "hidden"}`}
              onClick={() => slide("right")}
              aria-label="Slide next products"
              tabIndex={canScrollRight ? 0 : -1}
            >
              <ChevronRight size={20} />
            </button>
          </div>


        </div>
      </section>
    ),
    promo: promoSlides.length ? <PromoBannerCarousel slides={promoSlides} /> : null,
    equipment: <ShopByEquipment />,
    accessories: (
      <section className="accessories-section">
        <div className="container">
          <div className="amazon-deals-container">
            <div className="amazon-deals-header">
              <h2 className="amazon-deals-title">Everything you need for the game</h2>
              <Link href="/shop?type=accessory" className="amazon-deals-arrow-link" aria-label="Explore all accessories">
                <ChevronRight size={22} className="amazon-deals-arrow" />
              </Link>
            </div>

            <div className="amazon-deals-grid">
              {accessoryDeals.map((item) => (
                <Link href={item.link} className="amazon-deal-card" key={item.id}>
                  <div className="amazon-deal-media">
                    <img src={item.image} alt={item.name} />
                  </div>
                  <div className="amazon-deal-body">
                    <h3 className="amazon-deal-name">{item.name}</h3>
                    
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>
    ),
    statement: statement ? <StatementBanner banner={statement} /> : null,
    sizes: <ShopBySize />,
    reviews: <CustomerReviews />,
    consultation: <ConsultationPanel />,
    newsletter: <NewsletterSignup />,
  };

  return <>
    {layout.filter((l) => l.visible).map((l) => <Fragment key={l.key}>{sections[l.key]}</Fragment>)}
    <QuickViewModal product={quickProduct} onClose={() => setQuickProduct(null)} />
  </>;
}

const SHOP_PAGE_SIZE = 12;

export function ShopPage() {
  // Filters and sort come from the URL (navbar, search, homepage links and
  // the Filters panel all just change the link).
  const searchParams = useSearchParams();
  const filters = readShopFilters(searchParams);
  const [quickProduct, setQuickProduct] = useState<Product | null>(null);
  const [liveProducts, setLiveProducts] = useState<Product[]>(products);
  // Show skeleton cards until the live catalogue arrives (falls back to the built-in list)
  const [ready, setReady] = useState(false);

  useEffect(() => {
    fetchStorefrontProducts()
      .then((data) => {
        if (data && data.length > 0) setLiveProducts(data);
      })
      .finally(() => setReady(true));
  }, []);

  const filterParams = new URLSearchParams(searchParams.toString());
  filterParams.delete("page");
  const filterKey = filterParams.toString();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const filteredProducts = useMemo(() => applyShopFilters(liveProducts, filters), [liveProducts, filterKey]);

  // 12 per page (fills 4, 3 and 2 column grids evenly). The page lives in the link (?page=2)
  // so Back, refresh and shared links keep it; changing a filter starts again at page 1.
  const router = useRouter();
  const pathname = usePathname();
  const resultsRef = useRef<HTMLDivElement>(null);
  const paged = pageSlice(filteredProducts, Number(searchParams.get("page")) || 1, SHOP_PAGE_SIZE);
  const goToPage = (n: number) => {
    const next = new URLSearchParams(searchParams.toString());
    if (n <= 1) next.delete("page"); else next.set("page", String(n));
    const qs = next.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    const top = (resultsRef.current?.getBoundingClientRect().top ?? 0) + window.scrollY - 140;
    window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
  };

  return <>
    <section className="shop-section">
      <div className="shop-body"><ShopToolbar allProducts={liveProducts} resultCount={filteredProducts.length} /><div className="shop-layout"><div className="shop-results" ref={resultsRef}>{!ready ? <ProductGridSkeleton /> : filteredProducts.length > 0 ? <><div className="product-grid shop-product-grid">{paged.items.map((product) => <ProductCard key={product.id} product={product} onQuickView={setQuickProduct} />)}</div><Pagination page={paged.page} last={paged.last} total={filteredProducts.length} from={paged.from} to={paged.to} onChange={goToPage} /></> : <div className="shop-empty"><span className="shop-empty-icon"><Search size={26} /></span><h2>No products here yet</h2><p>Try another category or search for something else.</p><Link href="/shop" className="shop-empty-btn">View all products <ArrowRight size={16} /></Link></div>}</div></div></div></section>
    <QuickViewModal product={quickProduct} onClose={() => setQuickProduct(null)} />
  </>;
}

export function ProductPage({
  slug,
  pid,
  isTampered,
  signature,
}: {
  slug?: string;
  pid?: string;
  isTampered?: boolean;
  signature?: string;
}) {
  const [currentProduct, setCurrentProduct] = useState<Product | undefined>(() => {
    return pid
      ? products.find((p) => p.id === pid) || (slug ? getProduct(slug) : undefined)
      : slug
      ? getProduct(slug)
      : undefined;
  });

  const [loading, setLoading] = useState(!currentProduct);
  const [tamperedState, setTamperedState] = useState(Boolean(isTampered));

  useEffect(() => {
    // Opened another product (size chip, related product): show it straight away
    const local = pid ? products.find((p) => p.id === pid) || (slug ? getProduct(slug) : undefined) : slug ? getProduct(slug) : undefined;
    if (local) setCurrentProduct(local);
    if (slug) {
      fetchStorefrontProductBySlug(slug)
        .then((p) => {
          if (p) {
            setCurrentProduct(p);
            if (signature && !verifyProductUrlSignature(p.id, p.slug, signature)) {
              setTamperedState(true);
            }
          }
          setLoading(false);
        })
        .catch(() => setLoading(false));
    }
  }, [slug, pid, signature]);

  const product = currentProduct;

  if (tamperedState) {
    return (
      <section className="not-found section">
        <div className="container">
          <span className="eyebrow">Link not valid</span>
          <h1>This product link doesn&apos;t work</h1>
          <p>Part of the link has been changed. Open the product from the shop instead.</p>
          <Link href="/shop" className="button button-dark">
            Go to the shop <ArrowRight size={16} />
          </Link>
        </div>
      </section>
    );
  }

  if (loading && !product) return <ProductDetailSkeleton />;

  if (!product) return <section className="not-found section"><div className="container"><span className="eyebrow">Product not found</span><h1>We couldn't find that product.</h1><p>It may have been removed, or the link is wrong.</p><Link href="/shop" className="button button-dark">See all products <ArrowRight size={16} /></Link></div></section>;
  return <ProductDetailView product={product} />;
}
