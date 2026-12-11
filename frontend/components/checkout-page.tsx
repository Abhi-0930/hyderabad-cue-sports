"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  CaretLeft,
  CaretRight,
  CircleNotch,
  Lock,
  MapPin,
  Minus,
  Plus,
  ShoppingCartSimple,
  Trash,
  Truck,
  Wrench,
} from "@phosphor-icons/react";
import { formatInr, products } from "@/lib/products";
import { apiFetch } from "@/lib/api";
import { buildLoginUrl, buildProductUrl } from "@/lib/url";
import { estimateDelivery, estimateOrderDelivery } from "@/lib/delivery";
import { fromAccount, fullLine, labelText, loadLocalAddresses, type AccountAddress, type SavedAddress } from "@/lib/addresses";
import { isSelected, useStorefront } from "@/components/storefront-shell";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { CountUp } from "@/components/count-up";
import { useDeliveryLocation } from "@/components/location-picker";
import { placeOrder } from "@/lib/orders";
import { RelatedRail } from "@/components/product-detail";
import { CheckoutSkeleton, Sk } from "@/components/skeletons";

/* ---------------------------------------------------------------
   Checkout — one page, like Amazon's and Flipkart's current checkout:
   Delivering to (the location chosen in the navbar / on the product
   page, with Change) and the items with delivery dates.
   One "Pay ₹…" button; the payment provider's own screen is where the
   customer picks UPI, card, net banking or a wallet.
   A new address is added on /address/new (map pin → details → contact).
   Online payment is not connected yet.
   --------------------------------------------------------------- */

export function CheckoutPage() {
  const { cart, storageReady, authReady, user, updateQuantity, removeFromCart, showNotice, openCart } = useStorefront();
  // Only the items ticked in the bag are checked out
  const items = useMemo(() => cart.filter(isSelected), [cart]);
  const { location } = useDeliveryLocation();
  const router = useRouter();

  // Checkout is for signed-in customers: guests go to login and come back here
  useEffect(() => {
    if (authReady && !user) router.replace(buildLoginUrl({ ref: "hcs_checkout_guard", next: "/checkout" }));
  }, [authReady, user, router]);

  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [addressesReady, setAddressesReady] = useState(false);
  const [paying, setPaying] = useState(false);
  // Item waiting for the "Remove item?" confirmation
  const [removing, setRemoving] = useState<{ id: string; name: string; image: string } | null>(null);

  // Saved addresses: this browser's (with the map pin) first, then the account's
  useEffect(() => {
    if (!user) return;
    const local = loadLocalAddresses();
    let cancelled = false;
    apiFetch<{ success: boolean; data?: AccountAddress[] }>("/api/customer/addresses")
      .then((res) => (res.ok && res.data.success ? (res.data.data ?? []).map(fromAccount) : []))
      .catch(() => [] as SavedAddress[])
      .then((account) => {
        if (cancelled) return;
        const ids = new Set(local.map((a) => a.id));
        setAddresses([...local, ...account.filter((a) => !ids.has(a.id))]);
        setAddressesReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  // The full address for the chosen location
  const address = useMemo<SavedAddress | null>(() => {
    if (!location) return null;
    if (location.savedId) {
      const hit = addresses.find((a) => a.id === location.savedId);
      if (hit) return hit;
    }
    return location.pincode ? addresses.find((a) => a.pincode === location.pincode) ?? null : null;
  }, [location, addresses]);

  const changeLocation = () => router.push(`/location?next=${encodeURIComponent("/checkout")}`);
  const addAddress = () => router.push(`/address/new?next=${encodeURIComponent("/checkout")}`);

  /* ---------- money and delivery ---------- */
  const count = items.reduce((n, i) => n + i.quantity, 0);
  const mrp = items.reduce((n, i) => n + (i.compareAt && i.compareAt > i.price ? i.compareAt : i.price) * i.quantity, 0);
  const total = items.reduce((n, i) => n + i.price * i.quantity, 0);
  const savings = mrp - total;
  const hasTable = items.some((i) => i.type === "table");
  const orderEta = estimateOrderDelivery(items, location);

  const related = useMemo(() => {
    const inCart = new Set(cart.map((i) => i.id));
    return products.filter((p) => !inCart.has(p.id) && p.type === "accessory").slice(0, 10);
  }, [cart]);

  const payNow = () => {
    if (!address) {
      showNotice("Add your delivery address first", "warning");
      return addAddress();
    }
    // Save the order (payment provider plugs in here later and marks it paid)
    setPaying(true);
    placeOrder({
      customerName: address.name,
      customerPhone: address.altPhone,
      shippingAddress: {
        name: address.name,
        house: address.house,
        floor: address.floor,
        building: address.building,
        area: address.area,
        landmark: address.landmark,
        city: address.city,
        state: address.state,
        pincode: address.pincode,
        label: labelText(address),
        altPhone: address.altPhone,
        lat: address.lat,
        lng: address.lng,
      },
      items: items.map((i) => ({ productId: i.id, quantity: i.quantity })),
    })
      .then((res) => {
        if (!res.ok || !res.data.success || !res.data.order) {
          setPaying(false);
          showNotice(res.data.message || "Couldn't place the order. Please try again.", "error");
          return;
        }
        // Only the ticked items were ordered; the rest stay in the bag
        for (const i of items) removeFromCart(i.id);
        router.replace(`/orders/${encodeURIComponent(res.data.order.order_number)}?placed=1`);
      })
      .catch(() => {
        setPaying(false);
        showNotice("Couldn't reach the server. Check your connection and try again.", "error");
      });
  };

  /* ---------- states ---------- */
  if (!storageReady || !authReady || !user) {
    return (
      <div className="ck-page">
        <CheckoutHeader />
        <CheckoutSkeleton />
      </div>
    );
  }

  if (cart.length > 0 && items.length === 0) {
    return (
      <div className="ck-page">
        <CheckoutHeader />
        <div className="ck-empty">
          <span className="ck-empty-icon"><ShoppingCartSimple size={32} /></span>
          <h1>No items selected</h1>
          <p>Tick the items you want to buy in your bag, then come back to check out.</p>
          <button type="button" className="ck-btn ck-btn-primary" onClick={openCart}>Open your bag</button>
        </div>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="ck-page">
        <CheckoutHeader />
        <div className="ck-empty">
          <span className="ck-empty-icon"><ShoppingCartSimple size={32} /></span>
          <h1>Your cart is empty</h1>
          <p>Add tables, cues and accessories to your cart and check out here.</p>
          <Link href="/shop" className="ck-btn ck-btn-primary">Continue shopping</Link>
        </div>
        <div className="ck-related"><RelatedRail title="Popular right now" items={products.slice(0, 10)} /></div>
      </div>
    );
  }


  return (
    <div className="ck-page">
      <CheckoutHeader />

      <div className="ck-layout">
        <div className="ck-main">
          <h1 className="ck-title">
            Checkout <span>({count} {count === 1 ? "item" : "items"})</span>
          </h1>

          {/* Delivering to */}
          <section className="ck-card" aria-labelledby="ck-deliver-title">
            <header className="ck-card-head">
              <h2 id="ck-deliver-title">Delivering to</h2>
              {address && (
                <button type="button" className="ck-link-btn" onClick={changeLocation}>
                  Change
                </button>
              )}
            </header>

            {!addressesReady ? (
              <Sk h={86} r={12} />
            ) : address ? (
              <div className="ck-deliver">
                <MapPin size={22} weight="fill" className="ck-deliver-pin" />
                <div className="ck-deliver-body">
                  <p className="ck-deliver-name">
                    {address.name}
                    <span className="ck-tag">{labelText(address)}</span>
                  </p>
                  <p className="ck-deliver-line">{fullLine(address)}</p>
                  <p className="ck-muted">
                    {address.altPhone ? `+91 ${address.altPhone} (alternate)` : user.maskedPhone}
                  </p>
                </div>
              </div>
            ) : (
              <button type="button" className="ck-deliver-add" onClick={addAddress}>
                <MapPin size={22} weight="fill" />
                <span>
                  <strong>{location ? `${location.area}${location.pincode ? ` ${location.pincode}` : ""}` : "Add a delivery address"}</strong>
                  <span>{location ? "Add your flat and building so we can deliver to your door" : "Pin your exact location on the map"}</span>
                </span>
                <span className="ck-deliver-add-cta">
                  {location ? "Add address details" : "Add address"} <CaretRight size={16} weight="bold" />
                </span>
              </button>
            )}
          </section>

          {/* Items and delivery */}
          <section className="ck-card" aria-labelledby="ck-items-title">
            <header className="ck-card-head">
              <h2 id="ck-items-title">Items and delivery</h2>
            </header>
            {orderEta && (
              <div className="ck-eta">
                <Truck size={20} />
                <div>
                  <strong>Arriving {orderEta.label}</strong>
                  <span>Delivering to {location?.area} {location?.pincode}</span>
                </div>
              </div>
            )}
            <ul className="ck-items">
              {items.map((item) => {
                const eta = estimateDelivery(item, location);
                const off = item.compareAt && item.compareAt > item.price ? Math.round(((item.compareAt - item.price) / item.compareAt) * 100) : 0;
                return (
                  <li key={item.id} className="ck-item">
                    <Link href={buildProductUrl(item, { ref: "hcs_checkout" })} className="ck-item-img"><img src={item.image} alt="" /></Link>
                    <div className="ck-item-info">
                      <Link href={buildProductUrl(item, { ref: "hcs_checkout" })} className="ck-item-name">{item.name}</Link>
                      <span className="ck-muted">{item.category} · {item.size}</span>
                      <div className="ck-item-price">
                        <strong>{formatInr(item.price)}</strong>
                        {off > 0 && <>
                          <del>{formatInr(item.compareAt!)}</del>
                          <span className="ck-off">{off}% off</span>
                        </>}
                      </div>
                      {eta && <span className="ck-item-eta"><Truck size={14} /> Delivery {eta.byLabel}</span>}
                      {item.type === "table" && <span className="ck-item-eta"><Wrench size={14} /> Installed on site by our team</span>}
                      <div className="ck-item-actions">
                        <div className="ck-qty" aria-label={`Quantity of ${item.name}`}>
                          <button type="button" onClick={() => updateQuantity(item.id, -1)} disabled={item.quantity <= 1} aria-label="Decrease quantity"><Minus size={14} /></button>
                          <span>{item.quantity}</span>
                          <button type="button" onClick={() => updateQuantity(item.id, 1)} aria-label="Increase quantity"><Plus size={14} /></button>
                        </div>
                        <button type="button" className="ck-remove" onClick={() => setRemoving({ id: item.id, name: item.name, image: item.image })}><Trash size={15} /> Remove</button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>

        {/* Order summary (sticky on desktop) */}
        <aside className="ck-side" aria-label="Order summary">
          <div className="ck-summary" id="ck-summary">
            <button type="button" className="ck-btn ck-btn-accent ck-btn-block ck-summary-cta" onClick={payNow} disabled={paying}>
              {paying ? <CircleNotch size={18} className="ck-spin" /> : <Lock size={16} weight="bold" />} Pay <CountUp value={total} />
            </button>
            <p className="ck-terms">By paying you agree to Hyderabad Cue Sports&apos; terms and privacy policy.</p>

            <h2>Order summary</h2>
            <dl className="ck-prices">
              <div><dt>Items ({count})</dt><dd><CountUp value={mrp} /></dd></div>
              {savings > 0 && <div><dt>Discount</dt><dd className="ck-green">− <CountUp value={savings} /></dd></div>}
              <div><dt>Delivery{hasTable ? " & installation" : ""}</dt><dd className="ck-muted">Confirmed with order</dd></div>
              <div className="ck-total"><dt>Order total</dt><dd><CountUp value={total} /></dd></div>
            </dl>
            {savings > 0 && <p className="ck-save">You save <CountUp value={savings} /> on this order</p>}
          </div>

        </aside>
      </div>

      {related.length > 0 && (
        <div className="ck-related"><RelatedRail title="Add to your order" items={related} /></div>
      )}

      <ConfirmDialog
        open={!!removing}
        title="Remove item?"
        message={<>Are you sure you want to remove <strong>{removing?.name}</strong> from your order?</>}
        image={removing?.image}
        confirmLabel="Remove"
        onCancel={() => setRemoving(null)}
        onConfirm={() => {
          if (!removing) return;
          removeFromCart(removing.id);
          showNotice(`Removed ${removing.name}`, "success");
          setRemoving(null);
        }}
      />

      {/* Phones: total + Pay pinned to the bottom */}
      <div className="ck-mobile-bar">
        <div>
          <strong><CountUp value={total} /></strong>
          <a href="#ck-summary">View price details</a>
        </div>
        <button type="button" className="ck-btn ck-btn-accent" onClick={payNow} disabled={paying}>
          {paying ? <CircleNotch size={18} className="ck-spin" /> : <Lock size={16} weight="bold" />} Pay now
        </button>
      </div>
    </div>
  );
}

/* ---------------- Checkout header ---------------- */

function CheckoutHeader() {
  const router = useRouter();
  return (
    <header className="ck-header">
      <div className="ck-header-inner">
        <button type="button" className="ck-back" onClick={() => router.back()} aria-label="Go back">
          <CaretLeft size={22} />
        </button>
        <Link href="/" className="ck-logo" aria-label="Hyderabad Cue Sports home">
          <img src="/images/hcs-logo-white.png" alt="Hyderabad Cue Sports" width={120} height={35} />
        </Link>
      </div>
    </header>
  );
}
