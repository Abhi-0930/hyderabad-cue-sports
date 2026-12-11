"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { SealCheck as BadgeCheck, Package as Box, CalendarCheck as CalendarClock, CaretLeft as ChevronLeft, CaretRight as ChevronRight, MapPin, ChatCircleDots as MessageCircle, Minus, Plus, ShieldCheck, ShoppingCartSimple as ShoppingCart, Drop, Star, Truck, Wrench, Lightning as Zap } from "@phosphor-icons/react";
import { formatInr, Product, products } from "@/lib/products";
import { getProductReviews, summarizeReviews } from "@/lib/reviews";
import { buildLoginUrl, buildProductUrl } from "@/lib/url";
import { mobileCategories, ProductCard, useStorefront, whatsappUrl } from "@/components/storefront-shell";
import { formatLocationShort, useDeliveryLocation } from "@/components/location-picker";
import { estimateDelivery, ZONE_LABEL } from "@/lib/delivery";
import { getProductContent } from "@/lib/product-content";

/* ---------------------------------------------------------------
   Product detail page — gallery, buy box, highlights, description,
   specifications, ratings & reviews and related products.
   --------------------------------------------------------------- */

function Gallery({ product }: { product: Product }) {
  const images = product.gallery?.length ? product.gallery : [product.image];
  const trackRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  const goTo = (index: number) => {
    const track = trackRef.current;
    if (!track) return;
    track.scrollTo({ left: index * track.clientWidth, behavior: "smooth" });
    setActive(index);
  };

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const onScroll = () => setActive(Math.round(track.scrollLeft / Math.max(1, track.clientWidth)));
    track.addEventListener("scroll", onScroll, { passive: true });
    return () => track.removeEventListener("scroll", onScroll);
  }, []);

  // New product → back to the first photo
  useEffect(() => {
    trackRef.current?.scrollTo({ left: 0 });
    setActive(0);
  }, [product.id]);

  return (
    <div className="pd-gallery">
      {images.length > 1 && (
        <div className="pd-thumbs" role="tablist" aria-label="Product photos">
          {images.map((src, i) => (
            <button key={`${src}-${i}`} type="button" role="tab" aria-selected={active === i} className={active === i ? "is-active" : ""} onClick={() => goTo(i)}>
              <img src={src} alt="" />
            </button>
          ))}
        </div>
      )}
      <div className="pd-main">
        <div className="pd-track" ref={trackRef}>
          {images.map((src, i) => <img key={`${src}-${i}`} src={src} alt={i === 0 ? product.name : `${product.name}, photo ${i + 1}`} draggable={false} />)}
        </div>
        {product.badge && <span className="pd-badge">{product.badge}</span>}
        {images.length > 1 && <>
          <button type="button" className="pd-nav prev" onClick={() => goTo(Math.max(0, active - 1))} disabled={active === 0} aria-label="Previous photo"><ChevronLeft size={20} /></button>
          <button type="button" className="pd-nav next" onClick={() => goTo(Math.min(images.length - 1, active + 1))} disabled={active === images.length - 1} aria-label="Next photo"><ChevronRight size={20} /></button>
          <div className="pd-dots">
            {images.map((_, i) => <button key={i} type="button" className={active === i ? "is-active" : ""} onClick={() => goTo(i)} aria-label={`Show photo ${i + 1}`} />)}
          </div>
        </>}
      </div>
    </div>
  );
}

function Stars({ value, size = 14 }: { value: number; size?: number }) {
  return (
    <span className="pd-stars" aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => <Star weight="fill" key={i} size={size} className={i <= Math.round(value) ? "on" : ""} />)}
    </span>
  );
}

export function RelatedRail({ title, items }: { title: string; items: Product[] }) {
  const railRef = useRef<HTMLDivElement>(null);
  if (!items.length) return null;
  const slide = (dir: 1 | -1) => railRef.current?.scrollBy({ left: dir * railRef.current.clientWidth, behavior: "smooth" });
  return (
    <section className="pd-section pd-related">
      <div className="pd-section-head">
        <h2>{title}</h2>
        {items.length > 4 && <div className="pd-rail-arrows">
          <button type="button" onClick={() => slide(-1)} aria-label="Scroll left"><ChevronLeft size={18} /></button>
          <button type="button" onClick={() => slide(1)} aria-label="Scroll right"><ChevronRight size={18} /></button>
        </div>}
      </div>
      <div className="pd-rail" ref={railRef}>
        {items.map((item) => <ProductCard key={item.id} product={item} refTag="hcs_pdp_related" />)}
      </div>
    </section>
  );
}

/** Deliver to … / Change, delivery dates and installation (Flipkart-style) */
function DeliveryBlock({ product, installation }: { product: Product; installation?: string }) {
  const router = useRouter();
  const { location } = useDeliveryLocation();
  const estimate = estimateDelivery(product, location);

  const openLocation = () => {
    const here = `${window.location.pathname}${window.location.search}`;
    router.push(`/location?next=${encodeURIComponent(here)}`);
  };

  return (
    <div className="pd-delivery" aria-label="Delivery">
      <div className="pd-del-head">
        <MapPin size={17} aria-hidden="true" />
        <div className="pd-del-where">
          {location ? (
            <>
              <span>Deliver to</span>
              <strong>{formatLocationShort(location)}</strong>
            </>
          ) : (
            <strong>Choose a delivery location</strong>
          )}
        </div>
        <button type="button" className="pd-del-change" onClick={openLocation}>
          {location ? "Change" : "Select"}
        </button>
      </div>

      <ul className="pd-del-rows">
        <li>
          <Truck size={17} aria-hidden="true" />
          {estimate ? (
            <div>
              <strong>Delivery {estimate.label}</strong>
              <span>
                {estimate.minDays}–{estimate.maxDays} working days to {ZONE_LABEL[estimate.zone]}
                {product.availability === "Made to order" ? ", built to order" : ""}
              </span>
            </div>
          ) : (
            <div>
              <strong>See your delivery date</strong>
              <span>Choose your location to get an exact delivery estimate.</span>
            </div>
          )}
        </li>
        {installation && (
          <li>
            <Wrench size={17} aria-hidden="true" />
            <div>
              <strong>Installation</strong>
              <span>{installation}</span>
            </div>
          </li>
        )}
      </ul>
    </div>
  );
}

export function ProductDetailView({ product }: { product: Product }) {
  const { addToCart, user } = useStorefront();
  const router = useRouter();

  // Buy now: put it in the cart and go straight to checkout (guests sign in first)
  const buyNow = () => {
    addToCart(product, quantity, false, false);
    router.push(user ? "/checkout" : buildLoginUrl({ ref: "hcs_pdp_buy_now", next: "/checkout" }));
  };
  const [quantity, setQuantity] = useState(1);
  const reviews = useMemo(() => getProductReviews(product), [product]);
  const content = useMemo(() => getProductContent(product), [product]);
  const summary = useMemo(() => summarizeReviews(reviews), [reviews]);

  useEffect(() => setQuantity(1), [product.id]);

  const discount = product.compareAt && product.compareAt > product.price
    ? Math.round(((product.compareAt - product.price) / product.compareAt) * 100)
    : 0;

  // Navbar category this product belongs to (for the breadcrumb)
  const productText = `${product.name} ${product.tags.join(" ")}`.toLowerCase();
  const navCategory = mobileCategories.find((c) => c.matches.includes(product.category.toLowerCase()) && c.query && productText.includes(c.query))
    ?? mobileCategories.find((c) => c.matches.includes(product.category.toLowerCase()) && !c.query)
    ?? mobileCategories.find((c) => c.matches.includes(product.category.toLowerCase()));

  // Other sizes of the same kind of table, linked to real products
  const sizeOptions = useMemo(() => {
    if (product.type !== "table") return [];
    const bySize = new Map<string, Product>();
    for (const p of products) {
      if (p.category !== product.category) continue;
      if (p.size === product.size) bySize.set(p.size, product);
      else if (!bySize.has(p.size)) bySize.set(p.size, p);
    }
    return Array.from(bySize.entries()).sort((a, b) => parseInt(a[0]) - parseInt(b[0]));
  }, [product]);

  const similar = useMemo(
    () => products.filter((p) => p.id !== product.id && p.category === product.category).slice(0, 10),
    [product],
  );
  const alsoLike = useMemo(
    () => products.filter((p) => p.id !== product.id && p.category !== product.category).slice(0, 10),
    [product],
  );

  const soldOut = product.availability === "Out of stock";
  const stock = product.availability === "In stock"
    ? { cls: "in", label: "In stock" }
    : product.availability === "Low stock"
      ? { cls: "low", label: "Only a few left" }
      : soldOut
        ? { cls: "out", label: "Out of stock" }
        : { cls: "order", label: "Made to order" };

  return (
    <div className="pd-page">
      <nav className="pd-breadcrumb" aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        <ChevronRight size={13} />
        <Link href={navCategory?.href ?? "/shop"}>{navCategory?.label ?? product.category}</Link>
        <ChevronRight size={13} />
        <span aria-current="page">{product.name}</span>
      </nav>

      <section className="pd-top">
        <Gallery product={product} />

        <div className="pd-buy">
          <Link href={navCategory?.href ?? "/shop"} className="pd-category">{product.category}</Link>
          <h1 className="pd-title">{product.name}</h1>

          {summary.total > 0 && (
            <a href="#reviews" className="pd-rating-row">
              <span className="pd-rating-pill">{summary.average.toFixed(1)} <Star weight="fill" size={12} /></span>
              <span>{summary.total} ratings &amp; reviews</span>
            </a>
          )}

          <div className="pd-price-block">
            <div className="pd-price-row">
              {discount > 0 && <span className="pd-discount">{discount}% off</span>}
              <strong className="pd-price">{formatInr(product.price)}</strong>
            </div>
            {product.compareAt && discount > 0 && <span className="pd-mrp">M.R.P.: <del>{formatInr(product.compareAt)}</del></span>}
            <span className="pd-tax">Inclusive of all taxes</span>
          </div>

          <div className={`pd-stock ${stock.cls}`}><span className="pd-stock-dot" />{stock.label}</div>

          {sizeOptions.length > 1 && (
            <div className="pd-option">
              <span className="pd-option-label">Table size: <strong>{product.size}</strong></span>
              <div className="pd-option-chips">
                {sizeOptions.map(([size, p]) => size === product.size
                  ? <span key={size} className="pd-chip is-selected" aria-current="true">{size}</span>
                  : <Link key={size} href={buildProductUrl(p, { ref: "hcs_pdp_size" })} className="pd-chip">{size}</Link>)}
              </div>
            </div>
          )}

          <DeliveryBlock product={product} installation={content.installation} />

          <div className="pd-actions">
            <div className="pd-qty" aria-label="Quantity">
              <button type="button" onClick={() => setQuantity((q) => Math.max(1, q - 1))} disabled={quantity <= 1} aria-label="Decrease quantity"><Minus size={16} /></button>
              <span aria-live="polite">{quantity}</span>
              <button type="button" onClick={() => setQuantity((q) => Math.min(10, q + 1))} aria-label="Increase quantity"><Plus size={16} /></button>
            </div>
            <button type="button" className="pd-add" onClick={() => addToCart(product, quantity, false)} disabled={soldOut}>
              <ShoppingCart size={18} /> Add to cart
            </button>
            <button type="button" className="pd-buy-now" onClick={buyNow} disabled={soldOut}>
              <Zap size={18} /> Buy now
            </button>
          </div>

          <ul className="pd-assurance">
            <li><ShieldCheck size={18} /><span>Secure payments</span></li>
            <li><BadgeCheck size={18} /><span>Genuine products</span></li>
            <li><MessageCircle size={18} /><a href={whatsappUrl(`Hi, I have a question about ${product.name}`)} target="_blank" rel="noopener noreferrer">Ask an expert</a></li>
          </ul>

          {product.details.length > 0 && (
            <div className="pd-highlights">
              <h2>Highlights</h2>
              <ul>{product.details.map((d) => <li key={d}>{d}</li>)}</ul>
            </div>
          )}
        </div>
      </section>

      <section className="pd-section pd-info">
        <div className="pd-info-block">
          <h2>Product description</h2>
          <p>{product.description}</p>
        </div>
      </section>

      {content.specGroups.length > 0 && (
        <section className="pd-section pd-spec-section" aria-labelledby="pd-specs-title">
          <div className="pd-section-head"><h2 id="pd-specs-title">Specifications</h2></div>
          <div className="pd-spec-groups">
            {content.specGroups.map((group) => (
              <div key={group.title} className="pd-spec-group">
                <h3>{group.title}</h3>
                <dl>
                  {group.rows.map(([label, value]) => (
                    <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
                  ))}
                </dl>
              </div>
            ))}
          </div>
        </section>
      )}

      {(content.inTheBox.length > 0 || content.warranty || content.care.length > 0) && (
        <section className="pd-section pd-extra" aria-label="In the box, warranty and care">
          {content.inTheBox.length > 0 && (
            <div className="pd-extra-card">
              <h3><Box size={18} aria-hidden="true" /> What&apos;s in the box</h3>
              <ul>{content.inTheBox.map((x) => <li key={x}>{x}</li>)}</ul>
            </div>
          )}
          {content.warranty && (
            <div className="pd-extra-card">
              <h3><CalendarClock size={18} aria-hidden="true" /> Warranty</h3>
              <p>{content.warranty}</p>
            </div>
          )}
          {content.care.length > 0 && (
            <div className="pd-extra-card">
              <h3><Drop size={18} aria-hidden="true" /> Care</h3>
              <ul>{content.care.map((x) => <li key={x}>{x}</li>)}</ul>
            </div>
          )}
        </section>
      )}

      {summary.total > 0 && (
        <section className="pd-section pd-reviews" id="reviews">
          <div className="pd-section-head"><h2>Ratings &amp; reviews</h2></div>
          <div className="pd-reviews-layout">
            <div className="pd-review-summary">
              <div className="pd-review-score">
                <strong>{summary.average.toFixed(1)}</strong>
                <Stars value={summary.average} size={18} />
                <span>{summary.total} ratings &amp; reviews</span>
              </div>
              <div className="pd-review-bars">
                {summary.counts.map(({ star, count }) => (
                  <div key={star} className="pd-review-bar">
                    <span>{star} <Star weight="fill" size={11} /></span>
                    <div className="pd-bar-track"><div className={`pd-bar-fill s${star}`} style={{ width: `${(count / summary.total) * 100}%` }} /></div>
                    <span className="pd-bar-count">{count}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="pd-review-list">
              {reviews.map((r) => (
                <article key={r.id} className="pd-review">
                  <div className="pd-review-top">
                    <span className={`pd-review-pill ${r.rating >= 4 ? "good" : r.rating === 3 ? "ok" : "bad"}`}>{r.rating} <Star weight="fill" size={11} /></span>
                    <h3>{r.title}</h3>
                  </div>
                  <p>{r.body}</p>
                  <div className="pd-review-meta">
                    <span className="pd-review-avatar" aria-hidden="true">{r.name.charAt(0)}</span>
                    <span>{r.name}</span>
                    <span className="pd-dot" aria-hidden="true" />
                    <span>{r.city}</span>
                    <span className="pd-dot" aria-hidden="true" />
                    <time dateTime={r.date}>{new Date(r.date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</time>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      <RelatedRail title="Similar products" items={similar} />
      <RelatedRail title="You may also like" items={alsoLike} />
    </div>
  );
}
