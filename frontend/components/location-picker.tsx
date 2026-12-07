"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { Check, ChevronRight, Crosshair, Home, Loader2, MapPin, X } from "lucide-react";
import { apiFetch, type AuthUser } from "@/lib/api";
import { buildLoginUrl } from "@/lib/url";

/* =========================================================
   Delivery location picker
   Pattern borrowed from the big Indian storefronts (Amazon's "Choose your
   location", Flipkart / Blinkit pickers): current location first, then a
   pincode check, then the customer's saved addresses.
   ========================================================= */

export type DeliveryLocation = {
  area: string; // "Gachibowli"
  city?: string; // "Hyderabad"
  state?: string; // "Telangana"
  pincode?: string; // "500032"
  source: "gps" | "pincode" | "saved";
  savedId?: string;
};

type SavedAddress = {
  id: string;
  label: string | null;
  recipientName: string;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  state: string;
  pincode: string;
  isDefault: boolean;
};

const STORAGE_KEY = "hcs:delivery-location";

/** The short text shown in the header: "Gachibowli 500032" */
export function formatLocationShort(loc: DeliveryLocation | null) {
  if (!loc) return "Select delivery location";
  return [loc.area, loc.pincode].filter(Boolean).join(" ");
}

/** Remembers the chosen location on this device (never required to work) */
export function useDeliveryLocation() {
  const [location, setLocationState] = useState<DeliveryLocation | null>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) setLocationState(JSON.parse(raw) as DeliveryLocation);
    } catch {
      /* private mode or blocked storage: start empty */
    }
  }, []);

  const setLocation = useCallback((next: DeliveryLocation) => {
    setLocationState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  }, []);

  return { location, setLocation };
}

/* ---------- lookups ---------- */

type PostOffice = { Name: string; District: string; State: string; Division?: string };

async function lookupPincode(pincode: string): Promise<DeliveryLocation | null> {
  const res = await fetch(`https://api.postalpincode.in/pincode/${pincode}`);
  if (!res.ok) throw new Error("lookup failed");
  const json = (await res.json()) as Array<{ Status: string; PostOffice: PostOffice[] | null }>;
  const office = json?.[0]?.Status === "Success" ? json[0].PostOffice?.[0] : undefined;
  if (!office) return null;
  const city = office.Division?.replace(/\s+City$/i, "") || office.District;
  return { area: office.Name, city, state: office.State, pincode, source: "pincode" };
}

async function reverseGeocode(lat: number, lng: number): Promise<DeliveryLocation> {
  const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`;
  const res = await fetch(url);
  if (!res.ok) throw new Error("reverse geocode failed");
  const data = (await res.json()) as {
    locality?: string;
    city?: string;
    principalSubdivision?: string;
    postcode?: string;
  };
  return {
    area: data.locality || data.city || "Current location",
    city: data.city || undefined,
    state: data.principalSubdivision || undefined,
    pincode: data.postcode && /^\d{6}$/.test(data.postcode) ? data.postcode : undefined,
    source: "gps",
  };
}

function getPosition(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) =>
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: false,
      timeout: 12000,
      maximumAge: 5 * 60 * 1000,
    })
  );
}

/* ---------- component ---------- */

type Props = {
  open: boolean;
  onClose: () => void;
  value: DeliveryLocation | null;
  onSelect: (loc: DeliveryLocation) => void;
  user: AuthUser | null;
};

export function LocationPicker({ open, onClose, value, onSelect, user }: Props) {
  const titleId = useId();
  const pinInputRef = useRef<HTMLInputElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

  const [pincode, setPincode] = useState("");
  const [pinState, setPinState] = useState<"idle" | "checking" | "error">("idle");
  const [pinError, setPinError] = useState("");

  const [gpsState, setGpsState] = useState<"idle" | "locating" | "error">("idle");
  const [gpsError, setGpsError] = useState("");

  const [saved, setSaved] = useState<SavedAddress[] | null>(null);
  const [savedLoading, setSavedLoading] = useState(false);

  // Reset transient state each time it opens
  useEffect(() => {
    if (!open) return;
    setPincode("");
    setPinState("idle");
    setPinError("");
    setGpsState("idle");
    setGpsError("");
  }, [open]);

  // Esc to close, lock page scroll, move focus into the dialog
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const t = window.setTimeout(() => sheetRef.current?.focus(), 30);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      window.clearTimeout(t);
    };
  }, [open, onClose]);

  // Saved addresses for signed-in customers
  useEffect(() => {
    if (!open || !user) return;
    let cancelled = false;
    setSavedLoading(true);
    apiFetch<{ success: boolean; data?: SavedAddress[] }>("/api/customer/addresses")
      .then((res) => {
        if (!cancelled) setSaved(res.ok && res.data.success ? res.data.data ?? [] : []);
      })
      .catch(() => !cancelled && setSaved([]))
      .finally(() => !cancelled && setSavedLoading(false));
    return () => {
      cancelled = true;
    };
  }, [open, user]);

  const choose = (loc: DeliveryLocation) => {
    onSelect(loc);
    onClose();
  };

  const useCurrentLocation = async () => {
    if (!("geolocation" in navigator)) {
      setGpsState("error");
      setGpsError("Your browser doesn't support location. Enter your pincode instead.");
      return;
    }
    setGpsState("locating");
    setGpsError("");
    try {
      const pos = await getPosition();
      const loc = await reverseGeocode(pos.coords.latitude, pos.coords.longitude);
      choose(loc);
    } catch (err) {
      const code = (err as GeolocationPositionError)?.code;
      setGpsState("error");
      setGpsError(
        code === 1
          ? "Location access is blocked. Allow it from the address bar, or enter your pincode."
          : code === 3
            ? "Finding your location took too long. Try again or enter your pincode."
            : "We couldn't find your location. Enter your pincode instead."
      );
    }
  };

  const submitPincode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[1-9]\d{5}$/.test(pincode)) {
      setPinState("error");
      setPinError("Enter a valid 6-digit pincode.");
      pinInputRef.current?.focus();
      return;
    }
    setPinState("checking");
    setPinError("");
    try {
      const loc = await lookupPincode(pincode);
      if (!loc) {
        setPinState("error");
        setPinError("We couldn't find this pincode. Please check and try again.");
        return;
      }
      choose(loc);
    } catch {
      // Lookup service down: still accept a well-formed pincode
      choose({ area: "Pincode", pincode, source: "pincode" });
    }
  };

  if (!open || typeof document === "undefined") return null;

  const firstName = user?.fullName?.trim().split(/\s+/)[0];

  // Rendered at the end of <body> so no header or floating bar can sit above it
  return createPortal(
    <div className="hcs-loc-overlay" onClick={onClose}>
      <div
        ref={sheetRef}
        className="hcs-loc-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <span className="hcs-loc-grabber" aria-hidden="true" />

        <header className="hcs-loc-head">
          <div>
            <h2 id={titleId} className="hcs-loc-title">Choose your delivery location</h2>
            <p className="hcs-loc-sub">Delivery times and charges depend on where we deliver.</p>
          </div>
          <button type="button" className="hcs-loc-close" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </header>

        {value && (
          <div className="hcs-loc-current" aria-live="polite">
            <MapPin size={16} aria-hidden="true" />
            <div className="hcs-loc-current-text">
              <span className="hcs-loc-current-kicker">Currently delivering to</span>
              <strong>
                {[value.area, value.city].filter((v, i, a) => v && a.indexOf(v) === i).join(", ")}
                {value.pincode ? ` · ${value.pincode}` : ""}
              </strong>
            </div>
          </div>
        )}

        {/* 1. Current location */}
        <button
          type="button"
          className={`hcs-loc-gps ${gpsState === "locating" ? "is-busy" : ""}`}
          onClick={useCurrentLocation}
          disabled={gpsState === "locating"}
        >
          <span className="hcs-loc-gps-icon" aria-hidden="true">
            {gpsState === "locating" ? <Loader2 size={18} className="hcs-loc-spin" /> : <Crosshair size={18} />}
          </span>
          <span className="hcs-loc-gps-text">
            <strong>{gpsState === "locating" ? "Detecting your location…" : "Use my current location"}</strong>
            <span>Using your device's GPS</span>
          </span>
          {gpsState !== "locating" && <ChevronRight size={18} className="hcs-loc-gps-chev" aria-hidden="true" />}
        </button>
        {gpsState === "error" && (
          <p className="hcs-loc-error" role="alert">{gpsError}</p>
        )}

        <div className="hcs-loc-divider" role="separator">
          <span>or enter a pincode</span>
        </div>

        {/* 2. Pincode */}
        <form className="hcs-loc-pin" onSubmit={submitPincode} noValidate>
          <div className={`hcs-loc-pin-field ${pinState === "error" ? "has-error" : ""}`}>
            <MapPin size={17} aria-hidden="true" />
            <input
              ref={pinInputRef}
              type="text"
              inputMode="numeric"
              autoComplete="postal-code"
              maxLength={6}
              placeholder="Enter 6-digit pincode"
              aria-label="Pincode"
              aria-invalid={pinState === "error"}
              value={pincode}
              onChange={(e) => {
                setPincode(e.target.value.replace(/\D/g, "").slice(0, 6));
                if (pinState === "error") setPinState("idle");
              }}
            />
          </div>
          <button type="submit" className="hcs-loc-pin-btn" disabled={pinState === "checking"}>
            {pinState === "checking" ? <Loader2 size={16} className="hcs-loc-spin" aria-label="Checking" /> : "Apply"}
          </button>
        </form>
        {pinState === "error" && (
          <p className="hcs-loc-error" role="alert">{pinError}</p>
        )}

        {/* 3. Saved addresses */}
        <section className="hcs-loc-saved" aria-label="Saved addresses">
          <h3 className="hcs-loc-section-title">Saved addresses</h3>

          {!user && (
            <div className="hcs-loc-signin">
              <div>
                <strong>See your saved addresses</strong>
                <span>Sign in to pick from addresses you've used before.</span>
              </div>
              <Link href={buildLoginUrl({ ref: "location_picker" })} className="hcs-loc-signin-btn" onClick={onClose}>
                Sign in
              </Link>
            </div>
          )}

          {user && savedLoading && (
            <div className="hcs-loc-skeleton" aria-label="Loading saved addresses">
              <span />
              <span />
            </div>
          )}

          {user && !savedLoading && saved && saved.length === 0 && (
            <p className="hcs-loc-empty">
              {firstName ? `${firstName}, you` : "You"} have no saved addresses yet. They'll appear here after your first order.
            </p>
          )}

          {user && !savedLoading && saved && saved.length > 0 && (
            <ul className="hcs-loc-list">
              {saved.map((addr) => {
                const selected = value?.source === "saved" && value.savedId === addr.id;
                return (
                  <li key={addr.id}>
                    <button
                      type="button"
                      className={`hcs-loc-card ${selected ? "is-selected" : ""}`}
                      aria-pressed={selected}
                      onClick={() =>
                        choose({
                          area: addr.city,
                          city: addr.city,
                          state: addr.state,
                          pincode: addr.pincode,
                          source: "saved",
                          savedId: addr.id,
                        })
                      }
                    >
                      <span className="hcs-loc-card-icon" aria-hidden="true">
                        <Home size={16} />
                      </span>
                      <span className="hcs-loc-card-body">
                        <span className="hcs-loc-card-top">
                          <strong>{addr.label || addr.recipientName}</strong>
                          {addr.isDefault && <span className="hcs-loc-badge">Default</span>}
                        </span>
                        <span className="hcs-loc-card-line">
                          {[addr.addressLine1, addr.addressLine2].filter(Boolean).join(", ")}
                        </span>
                        <span className="hcs-loc-card-line">
                          {addr.city}, {addr.state} {addr.pincode}
                        </span>
                      </span>
                      <span className={`hcs-loc-radio ${selected ? "is-on" : ""}`} aria-hidden="true">
                        {selected && <Check size={12} strokeWidth={3} />}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>,
    document.body
  );
}
