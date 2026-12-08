"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { SealCheck as BadgeCheck, Money as Banknote, Buildings as Building2, Check, CaretLeft as ChevronLeft, CaretRight as ChevronRight, CreditCard, House as Home, CircleNotch as Loader2, Lock, ChatCircleDots as MessageCircle, Minus, Plus, ShieldCheck, ShoppingCartSimple as ShoppingCart, DeviceMobile as Smartphone, Trash as Trash2, Truck, Wrench } from "@phosphor-icons/react";
import { formatInr, products } from "@/lib/products";
import { apiFetch } from "@/lib/api";
import { buildLoginUrl, buildProductUrl } from "@/lib/url";
import { estimateDelivery, estimateOrderDelivery } from "@/lib/delivery";
import { useStorefront, whatsappUrl } from "@/components/storefront-shell";
import { lookupPincode, useDeliveryLocation } from "@/components/location-picker";
import { RelatedRail } from "@/components/product-detail";

/* ---------------------------------------------------------------
   Checkout (Buy now / Proceed to checkout) — Amazon & Flipkart style:
   its own secure header with a stepper, three numbered sections
   (1. Delivery address, 2. Review items & delivery, 3. Payment) and a
   sticky order summary that carries the main button. Phones get the
   total and the next action pinned to the bottom.
   Addresses come from the customer's account plus the one remembered
   in this browser. Online payment is not connected yet.
   --------------------------------------------------------------- */

type Address = {
  id?: string;
  name: string;
  phone: string;
  pincode: string;
  house: string;
  area: string;
  landmark: string;
  city: string;
  state: string;
  type: "Home" | "Work";
};

type AccountAddress = {
  id: string;
  label: string | null;
  recipientName: string;
  phone: string;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  state: string;
  pincode: string;
  isDefault: boolean;
};

const EMPTY_ADDRESS: Address = { name: "", phone: "", pincode: "", house: "", area: "", landmark: "", city: "", state: "Telangana", type: "Home" };
const ADDRESS_KEY = "hcs-checkout-address";

const STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Delhi", "Goa", "Gujarat", "Haryana",
  "Himachal Pradesh", "Jammu & Kashmir", "Jharkhand", "Karnataka", "Kerala", "Madhya Pradesh", "Maharashtra",
  "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Puducherry", "Punjab", "Rajasthan", "Sikkim",
  "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal",
];

const PAYMENT_OPTIONS = [
  { id: "upi", label: "UPI", note: "Google Pay, PhonePe, Paytm and other UPI apps", icon: Smartphone },
  { id: "card", label: "Credit or debit card", note: "Visa, Mastercard, RuPay and more", icon: CreditCard },
  { id: "netbanking", label: "Net banking", note: "All major Indian banks", icon: Building2 },
  { id: "cod", label: "Cash on delivery", note: "Pay when your order arrives", icon: Banknote },
] as const;

type Step = 1 | 2 | 3;
const STEP_LABELS = ["Address", "Review", "Payment"] as const;

function validate(a: Address) {
  const errors: Partial<Record<keyof Address, string>> = {};
  if (a.name.trim().length < 2) errors.name = "Enter the full name";
  if (!/^[6-9]\d{9}$/.test(a.phone.trim())) errors.phone = "Enter a valid 10-digit mobile number";
  if (!/^[1-9]\d{5}$/.test(a.pincode.trim())) errors.pincode = "Enter a valid 6-digit pincode";
  if (!a.house.trim()) errors.house = "Enter house / flat number and building";
  if (!a.area.trim()) errors.area = "Enter area or street";
  if (!a.city.trim()) errors.city = "Enter city";
  if (!a.state) errors.state = "Choose a state";
  return errors;
}

const fromAccount = (a: AccountAddress): Address => ({
  id: a.id,
  name: a.recipientName,
  phone: a.phone ?? "",
  pincode: a.pincode,
  house: a.addressLine1,
  area: a.addressLine2 ?? "",
  landmark: "",
  city: a.city,
  state: a.state,
  type: /work|office/i.test(a.label ?? "") ? "Work" : "Home",
});

const addressKey = (a: Address) => `${a.name}|${a.phone}|${a.pincode}|${a.house}`.toLowerCase();

const formatAddressLine = (a: Address) =>
  [a.house, a.area, a.landmark, a.city, a.state].filter(Boolean).join(", ") + ` – ${a.pincode}`;

/* ---------------- Section shell ---------------- */

function Section({
  n,
  title,
  state,
  summary,
  onChange,
  children,
}: {
  n: number;
  title: string;
  state: "active" | "done" | "upcoming";
  summary?: React.ReactNode;
  onChange?: () => void;
  children?: React.ReactNode;
}) {
  return (
    <section className={`ck-section is-${state}`} aria-current={state === "active" ? "step" : undefined}>
      <header className="ck-section-head">
        <span className="ck-section-num" aria-hidden="true">
          {state === "done" ? <Check weight="bold" size={14} /> : n}
        </span>
        <div className="ck-section-title">
          <h2>{title}</h2>
          {state === "done" && summary && <div className="ck-section-summary">{summary}</div>}
        </div>
        {state === "done" && onChange && (
          <button type="button" className="ck-link-btn" onClick={onChange}>
            Change
          </button>
        )}
      </header>
      {state === "active" && <div className="ck-section-body">{children}</div>}
    </section>
  );
}

/* ---------------- Page ---------------- */

export function CheckoutPage() {
  const { cart, storageReady, authReady, user, updateQuantity, removeFromCart, showNotice } = useStorefront();
  const { location: deliveryLocation, setLocation: setDeliveryLocation } = useDeliveryLocation();
  const router = useRouter();

  // Checkout is for signed-in customers: guests go to login and come back here
  useEffect(() => {
    if (authReady && !user) router.replace(buildLoginUrl({ ref: "hcs_checkout_guard", next: "/checkout" }));
  }, [authReady, user, router]);

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selected, setSelected] = useState<Address | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [draft, setDraft] = useState<Address>(EMPTY_ADDRESS);
  const [errors, setErrors] = useState<Partial<Record<keyof Address, string>>>({});
  const [pinLookup, setPinLookup] = useState<"idle" | "checking" | "found" | "missing">("idle");
  const [step, setStep] = useState<Step>(1);
  const [payment, setPayment] = useState<string>("upi");
  const [placing, setPlacing] = useState(false);
  const loadedRef = useRef(false);

  // Addresses: the customer's account first, then the one remembered in this browser
  useEffect(() => {
    if (!user || loadedRef.current) return;
    loadedRef.current = true;
    let local: Address | null = null;
    try {
      const raw = localStorage.getItem(ADDRESS_KEY);
      if (raw) {
        const a = { ...EMPTY_ADDRESS, ...JSON.parse(raw) } as Address;
        if (!Object.keys(validate(a)).length) local = a;
      }
    } catch {
      /* storage unavailable */
    }

    apiFetch<{ success: boolean; data?: AccountAddress[] }>("/api/customer/addresses")
      .then((res) => (res.ok && res.data.success ? (res.data.data ?? []).map(fromAccount) : []))
      .catch(() => [] as Address[])
      .then((account) => {
        const list = [...account];
        if (local && !list.some((a) => addressKey(a) === addressKey(local!))) list.unshift(local);
        setAddresses(list);
        if (list.length) {
          setSelected(list[0]);
          setStep(2);
        } else {
          setFormOpen(true);
        }
      });
  }, [user]);

  // New address form starts from the location chosen in the header
  const openNewAddress = () => {
    setDraft({
      ...EMPTY_ADDRESS,
      name: user?.fullName ?? "",
      pincode: deliveryLocation?.pincode ?? "",
      city: deliveryLocation?.city ?? "",
      state: deliveryLocation?.state && STATES.includes(deliveryLocation.state) ? deliveryLocation.state : "Telangana",
    });
    setErrors({});
    setPinLookup("idle");
    setFormOpen(true);
  };

  useEffect(() => {
    if (formOpen && !draft.name && user?.fullName) setDraft((d) => ({ ...d, name: user.fullName ?? "" }));
  }, [formOpen, draft.name, user]);

  // First address: start from the pincode chosen in the header (once)
  const prefilledRef = useRef(false);
  useEffect(() => {
    if (!formOpen || prefilledRef.current || draft.pincode || !deliveryLocation?.pincode) return;
    prefilledRef.current = true;
    setDraft((d) => ({ ...d, pincode: deliveryLocation.pincode ?? "" }));
  }, [formOpen, draft.pincode, deliveryLocation]);

  // Fill city and state from the pincode, like Flipkart / Amazon
  useEffect(() => {
    if (!formOpen || !/^[1-9]\d{5}$/.test(draft.pincode)) {
      setPinLookup("idle");
      return;
    }
    let cancelled = false;
    setPinLookup("checking");
    lookupPincode(draft.pincode)
      .then((loc) => {
        if (cancelled) return;
        if (!loc) return setPinLookup("missing");
        setPinLookup("found");
        setDraft((d) => ({
          ...d,
          city: loc.city || d.city,
          state: loc.state && STATES.includes(loc.state) ? loc.state : d.state,
          area: d.area || loc.area,
        }));
      })
      .catch(() => !cancelled && setPinLookup("idle"));
    return () => {
      cancelled = true;
    };
  }, [draft.pincode, formOpen]);

  const set = (key: keyof Address) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const value = key === "phone" || key === "pincode" ? e.target.value.replace(/\D/g, "") : e.target.value;
    setDraft((a) => ({ ...a, [key]: value }));
    if (errors[key]) setErrors((er) => ({ ...er, [key]: undefined }));
  };

  const chooseAddress = (a: Address) => {
    setSelected(a);
    setDeliveryLocation({ area: a.area.split(",")[0].trim() || a.city, city: a.city, state: a.state, pincode: a.pincode, source: "pincode" });
    setStep(2);
  };

  const saveAddress = (e: FormEvent) => {
    e.preventDefault();
    const found = validate(draft);
    setErrors(found);
    if (Object.keys(found).length) {
      const first = Object.keys(found)[0];
      document.getElementById(`ck-${first}`)?.focus();
      return;
    }
    const clean = Object.fromEntries(Object.entries(draft).map(([k, v]) => [k, typeof v === "string" ? v.trim() : v])) as Address;
    try {
      localStorage.setItem(ADDRESS_KEY, JSON.stringify(clean));
    } catch {
      /* storage unavailable */
    }
    // Also keep it on the customer's account (best effort)
    apiFetch("/api/customer/addresses", {
      method: "POST",
      body: JSON.stringify({
        label: clean.type,
        recipientName: clean.name,
        phone: clean.phone,
        addressLine1: clean.house,
        addressLine2: [clean.area, clean.landmark].filter(Boolean).join(", "),
        city: clean.city,
        state: clean.state,
        pincode: clean.pincode,
        isDefault: addresses.length === 0,
      }),
    }).catch(() => undefined);
    setAddresses((list) => [clean, ...list.filter((a) => addressKey(a) !== addressKey(clean))]);
    setFormOpen(false);
    chooseAddress(clean);
  };

  /* ---------- money ---------- */
  const count = cart.reduce((n, i) => n + i.quantity, 0);
  const mrp = cart.reduce((n, i) => n + (i.compareAt && i.compareAt > i.price ? i.compareAt : i.price) * i.quantity, 0);
  const total = cart.reduce((n, i) => n + i.price * i.quantity, 0);
  const savings = mrp - total;
  const hasTable = cart.some((i) => i.type === "table");

  const deliverTo = selected ?? (deliveryLocation ? { pincode: deliveryLocation.pincode ?? "", state: deliveryLocation.state ?? "", city: deliveryLocation.city ?? "" } : null);
  const orderEta = estimateOrderDelivery(cart, deliverTo);

  const related = useMemo(() => {
    const inCart = new Set(cart.map((i) => i.id));
    return products.filter((p) => !inCart.has(p.id) && p.type === "accessory").slice(0, 10);
  }, [cart]);

  const placeOrder = () => {
    if (!selected) return setStep(1);
    setPlacing(true);
    window.setTimeout(() => {
      setPlacing(false);
      showNotice("Online payment isn't connected yet", "info");
    }, 600);
  };

  const primary =
    step === 1
      ? formOpen
        ? { label: "Save and deliver here", action: () => (document.getElementById("ck-address-form") as HTMLFormElement | null)?.requestSubmit() }
        : { label: "Deliver to this address", action: () => selected && chooseAddress(selected) }
      : step === 2
        ? { label: "Continue to payment", action: () => setStep(3) }
        : { label: `Place order · ${formatInr(total)}`, action: placeOrder };

  /* ---------- states ---------- */
  if (!storageReady || !authReady || !user) {
    return (
      <div className="ck-page">
        <CheckoutHeader step={1} />
        <div className="ck-loading" aria-busy="true" aria-label="Loading checkout">
          <span />
          <span />
          <span />
        </div>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="ck-page">
        <CheckoutHeader step={1} />
        <div className="ck-empty">
          <span className="ck-empty-icon"><ShoppingCart size={32} /></span>
          <h1>Your cart is empty</h1>
          <p>Add tables, cues and accessories to your cart and check out here.</p>
          <Link href="/shop" className="ck-btn ck-btn-primary">Continue shopping</Link>
        </div>
        <div className="ck-related"><RelatedRail title="Popular right now" items={products.slice(0, 10)} /></div>
      </div>
    );
  }

  const sectionState = (n: Step): "active" | "done" | "upcoming" => (step === n ? "active" : step > n ? "done" : "upcoming");

  return (
    <div className="ck-page">
      <CheckoutHeader step={step} onStep={(s) => s < step && setStep(s)} />

      <div className="ck-layout">
        <div className="ck-main">
          {/* 1. Delivery address */}
          <Section
            n={1}
            title="Delivery address"
            state={sectionState(1)}
            onChange={() => setStep(1)}
            summary={
              selected && (
                <>
                  <p className="ck-sum-name">
                    {selected.name} <span className="ck-tag">{selected.type}</span>
                  </p>
                  <p className="ck-muted">{formatAddressLine(selected)}</p>
                </>
              )
            }
          >
            {!formOpen && addresses.length > 0 && (
              <div className="ck-addr-list" role="radiogroup" aria-label="Saved addresses">
                {addresses.map((a) => {
                  const isSel = selected && addressKey(selected) === addressKey(a);
                  return (
                    <label key={addressKey(a)} className={`ck-addr ${isSel ? "is-selected" : ""}`}>
                      <input type="radio" name="ck-address" checked={!!isSel} onChange={() => setSelected(a)} />
                      <span className="ck-radio" aria-hidden="true" />
                      <span className="ck-addr-body">
                        <span className="ck-addr-top">
                          <strong>{a.name}</strong>
                          <span className="ck-tag">{a.type}</span>
                          <span className="ck-muted">{a.phone}</span>
                        </span>
                        <span className="ck-addr-line">{formatAddressLine(a)}</span>
                        {isSel && (
                          <button type="button" className="ck-btn ck-btn-primary ck-btn-sm" onClick={() => chooseAddress(a)}>
                            Deliver to this address
                          </button>
                        )}
                      </span>
                    </label>
                  );
                })}
                <button type="button" className="ck-add-addr" onClick={openNewAddress}>
                  <Plus size={16} /> Add a new address
                </button>
              </div>
            )}

            {formOpen && (
              <form id="ck-address-form" className="ck-form" onSubmit={saveAddress} noValidate>
                <div className="ck-field">
                  <label htmlFor="ck-name">Full name</label>
                  <input id="ck-name" value={draft.name} onChange={set("name")} autoComplete="name" aria-invalid={!!errors.name} />
                  {errors.name && <small>{errors.name}</small>}
                </div>
                <div className="ck-field">
                  <label htmlFor="ck-phone">Mobile number</label>
                  <div className="ck-input-prefix">
                    <span>+91</span>
                    <input id="ck-phone" value={draft.phone} onChange={set("phone")} inputMode="numeric" maxLength={10} autoComplete="tel-national" aria-invalid={!!errors.phone} />
                  </div>
                  {errors.phone && <small>{errors.phone}</small>}
                </div>
                <div className="ck-field">
                  <label htmlFor="ck-pincode">Pincode</label>
                  <div className="ck-input-suffix">
                    <input id="ck-pincode" value={draft.pincode} onChange={set("pincode")} inputMode="numeric" maxLength={6} autoComplete="postal-code" aria-invalid={!!errors.pincode} />
                    {pinLookup === "checking" && <Loader2 size={16} className="ck-spin" aria-label="Looking up pincode" />}
                    {pinLookup === "found" && <Check size={16} className="ck-ok" aria-label="Pincode found" />}
                  </div>
                  {errors.pincode ? <small>{errors.pincode}</small> : pinLookup === "missing" ? <small>We couldn&apos;t find this pincode. Check it, or fill city and state yourself.</small> : null}
                </div>
                <div className="ck-field">
                  <label htmlFor="ck-city">City</label>
                  <input id="ck-city" value={draft.city} onChange={set("city")} autoComplete="address-level2" aria-invalid={!!errors.city} />
                  {errors.city && <small>{errors.city}</small>}
                </div>
                <div className="ck-field ck-span">
                  <label htmlFor="ck-house">Flat, house no., building</label>
                  <input id="ck-house" value={draft.house} onChange={set("house")} autoComplete="address-line1" aria-invalid={!!errors.house} />
                  {errors.house && <small>{errors.house}</small>}
                </div>
                <div className="ck-field ck-span">
                  <label htmlFor="ck-area">Area, street, locality</label>
                  <input id="ck-area" value={draft.area} onChange={set("area")} autoComplete="address-line2" aria-invalid={!!errors.area} />
                  {errors.area && <small>{errors.area}</small>}
                </div>
                <div className="ck-field">
                  <label htmlFor="ck-landmark">Landmark <span className="ck-optional">(optional)</span></label>
                  <input id="ck-landmark" value={draft.landmark} onChange={set("landmark")} placeholder="E.g. near Apollo Hospital" />
                </div>
                <div className="ck-field">
                  <label htmlFor="ck-state">State</label>
                  <select id="ck-state" value={draft.state} onChange={set("state")} autoComplete="address-level1" aria-invalid={!!errors.state}>
                    {STATES.map((s) => <option key={s}>{s}</option>)}
                  </select>
                  {errors.state && <small>{errors.state}</small>}
                </div>
                <div className="ck-field ck-span">
                  <span className="ck-label">Address type</span>
                  <div className="ck-chips">
                    {(["Home", "Work"] as const).map((t) => (
                      <button key={t} type="button" className={`ck-chip ${draft.type === t ? "is-selected" : ""}`} aria-pressed={draft.type === t} onClick={() => setDraft((a) => ({ ...a, type: t }))}>
                        {t === "Home" ? <Home size={15} /> : <Building2 size={15} />} {t}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="ck-form-actions ck-span">
                  <button type="submit" className="ck-btn ck-btn-primary">Save and deliver here</button>
                  {addresses.length > 0 && (
                    <button type="button" className="ck-btn ck-btn-ghost" onClick={() => { setFormOpen(false); setErrors({}); }}>
                      Cancel
                    </button>
                  )}
                </div>
              </form>
            )}
          </Section>

          {/* 2. Review items and delivery */}
          <Section
            n={2}
            title="Review items and delivery"
            state={sectionState(2)}
            onChange={() => setStep(2)}
            summary={
              <p className="ck-muted">
                {count} {count === 1 ? "item" : "items"}
                {orderEta ? ` · Arriving ${orderEta.byLabel}` : ""}
              </p>
            }
          >
            {orderEta && (
              <div className="ck-eta">
                <Truck size={18} aria-hidden="true" />
                <div>
                  <strong>Arriving {orderEta.label}</strong>
                  <span>Delivering to {selected?.city ?? deliveryLocation?.city ?? ""} {selected?.pincode ?? deliveryLocation?.pincode ?? ""}</span>
                </div>
              </div>
            )}
            <ul className="ck-items">
              {cart.map((item) => {
                const eta = estimateDelivery(item, deliverTo);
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
                      {eta && (
                        <span className="ck-item-eta"><Truck size={14} aria-hidden="true" /> Delivery {eta.byLabel}</span>
                      )}
                      {item.type === "table" && (
                        <span className="ck-item-eta"><Wrench size={14} aria-hidden="true" /> Installed on site by our team</span>
                      )}
                      <div className="ck-item-actions">
                        <div className="ck-qty" aria-label={`Quantity of ${item.name}`}>
                          <button type="button" onClick={() => updateQuantity(item.id, -1)} disabled={item.quantity <= 1} aria-label="Decrease quantity"><Minus size={14} /></button>
                          <span>{item.quantity}</span>
                          <button type="button" onClick={() => updateQuantity(item.id, 1)} aria-label="Increase quantity"><Plus size={14} /></button>
                        </div>
                        <button type="button" className="ck-remove" onClick={() => removeFromCart(item.id)}><Trash2 size={15} /> Remove</button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="ck-section-foot">
              <span className="ck-muted">Order updates will be sent to <strong>{selected?.phone}</strong></span>
              <button type="button" className="ck-btn ck-btn-primary" onClick={() => setStep(3)}>Continue to payment</button>
            </div>
          </Section>

          {/* 3. Payment */}
          <Section n={3} title="Payment method" state={sectionState(3)}>
            <div className="ck-pay-list" role="radiogroup" aria-label="Payment method">
              {PAYMENT_OPTIONS.map(({ id, label, note, icon: Icon }) => (
                <label key={id} className={`ck-pay ${payment === id ? "is-selected" : ""}`}>
                  <input type="radio" name="payment" value={id} checked={payment === id} onChange={() => setPayment(id)} />
                  <span className="ck-radio" aria-hidden="true" />
                  <span className="ck-pay-icon"><Icon size={20} /></span>
                  <span className="ck-pay-text">
                    <strong>{label}</strong>
                    <span>{note}</span>
                  </span>
                </label>
              ))}
            </div>
            {payment === "cod" && hasTable && (
              <p className="ck-note">For tables, our team will call to confirm the order before dispatch.</p>
            )}
            <div className="ck-section-foot">
              <span className="ck-pay-total">Order total <strong>{formatInr(total)}</strong></span>
              <button type="button" className="ck-btn ck-btn-accent" onClick={placeOrder} disabled={placing}>
                {placing ? <Loader2 size={18} className="ck-spin" /> : <Lock size={16} />} Place order
              </button>
            </div>
          </Section>
        </div>

        {/* Order summary (sticky on desktop) */}
        <aside className="ck-side" aria-label="Order summary">
          <div className="ck-summary" id="ck-summary">
            <button type="button" className="ck-btn ck-btn-accent ck-btn-block ck-summary-cta" onClick={primary.action} disabled={placing}>
              {primary.label}
            </button>
            <p className="ck-terms">
              By placing your order you agree to Hyderabad Cue Sports&apos; terms and privacy policy.
            </p>

            <h2>Order summary</h2>
            <ul className="ck-mini-items">
              {cart.map((i) => (
                <li key={i.id}>
                  <span className="ck-mini-img"><img src={i.image} alt="" /><em>{i.quantity}</em></span>
                  <span className="ck-mini-name">{i.name}</span>
                  <span className="ck-mini-price">{formatInr(i.price * i.quantity)}</span>
                </li>
              ))}
            </ul>
            <dl className="ck-prices">
              <div><dt>Items ({count})</dt><dd>{formatInr(mrp)}</dd></div>
              {savings > 0 && <div><dt>Discount</dt><dd className="ck-green">− {formatInr(savings)}</dd></div>}
              <div><dt>Delivery{hasTable ? " & installation" : ""}</dt><dd className="ck-muted">Confirmed with order</dd></div>
              <div className="ck-total"><dt>Order total</dt><dd>{formatInr(total)}</dd></div>
            </dl>
            {savings > 0 && <p className="ck-save">You save {formatInr(savings)} on this order</p>}
          </div>

          <ul className="ck-trust">
            <li><ShieldCheck size={18} /><span>Safe and secure checkout</span></li>
            <li><BadgeCheck size={18} /><span>Genuine products from Hyderabad Cue Sports</span></li>
            <li><MessageCircle size={18} /><span>Questions? <a href={whatsappUrl("Hi, I have a question about my order")} target="_blank" rel="noopener noreferrer">Chat with us on WhatsApp</a></span></li>
          </ul>
        </aside>
      </div>

      {related.length > 0 && (
        <div className="ck-related"><RelatedRail title="Add to your order" items={related} /></div>
      )}

      {/* Phones: total + next action pinned to the bottom */}
      <div className="ck-mobile-bar">
        <div>
          <strong>{formatInr(total)}</strong>
          <a href="#ck-summary">View order summary</a>
        </div>
        <button type="button" className={`ck-btn ${step === 3 ? "ck-btn-accent" : "ck-btn-primary"}`} onClick={primary.action} disabled={placing}>
          {step === 3 ? "Place order" : primary.label} {step < 3 && <ChevronRight size={16} />}
        </button>
      </div>
    </div>
  );
}

/* ---------------- Secure checkout header ---------------- */

function CheckoutHeader({ step, onStep }: { step: Step; onStep?: (s: Step) => void }) {
  const router = useRouter();
  return (
    <header className="ck-header">
      <div className="ck-header-inner">
        <button type="button" className="ck-back" onClick={() => router.back()} aria-label="Go back">
          <ChevronLeft size={22} />
        </button>
        <Link href="/" className="ck-logo" aria-label="Hyderabad Cue Sports home">
          <img src="/images/hcs-logo-white.png" alt="Hyderabad Cue Sports" width={120} height={35} />
        </Link>
        <span className="ck-secure"><Lock size={15} /> Secure checkout</span>
      </div>
      <ol className="ck-stepper" aria-label="Checkout steps">
        {STEP_LABELS.map((label, i) => {
          const n = (i + 1) as Step;
          const state = step > n ? "done" : step === n ? "current" : "";
          return (
            <li key={label} className={state}>
              <button type="button" onClick={() => onStep?.(n)} disabled={!onStep || n >= step} aria-current={step === n ? "step" : undefined}>
                <span className="ck-step-dot">{step > n ? <Check weight="bold" size={12} /> : n}</span>
                <span>{label}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </header>
  );
}
