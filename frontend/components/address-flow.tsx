"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Map as LeafletMap } from "leaflet";
import {
  Briefcase,
  CaretLeft,
  CircleNotch,
  Crosshair,
  House,
  MapPinSimple,
  PhoneCall,
  Plus,
  Tag,
  X,
} from "@phosphor-icons/react";
import { useStorefront, showToast } from "@/components/storefront-shell";
import { reverseGeocode, useDeliveryLocation, type DeliveryLocation } from "@/components/location-picker";
import { apiFetch } from "@/lib/api";
import { safeNextPath } from "@/lib/url";
import { fullLine, houseLine, saveLocalAddress, type AddressLabel, type SavedAddress } from "@/lib/addresses";

/* =========================================================
   Add delivery address — full screen, 3 steps, like Swiggy / Zomato:
   1. Exact location: map with a fixed centre pin; drag the map to the gate.
   2. Address details: flat, floor, building, landmark, save as.
   3. Contact: "What should we call you?" + optional alternate number.
      The registered mobile and email are not asked again.
   ========================================================= */

const HYDERABAD: [number, number] = [17.385, 78.4867];
const STEPS = ["Location", "Address", "Contact"] as const;

type Pin = { lat: number; lng: number };

export function AddressFlow() {
  const router = useRouter();
  const { user, authReady } = useStorefront();
  const { location, setLocation } = useDeliveryLocation();

  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [pin, setPin] = useState<Pin | null>(null);
  const [place, setPlace] = useState<DeliveryLocation | null>(null);
  const [resolving, setResolving] = useState(false);
  const [locating, setLocating] = useState(false);
  const [gpsError, setGpsError] = useState("");

  const [house, setHouse] = useState("");
  const [floor, setFloor] = useState("");
  const [building, setBuilding] = useState("");
  const [area, setArea] = useState("");
  const [landmark, setLandmark] = useState("");
  const [label, setLabel] = useState<AddressLabel>("Home");
  const [customLabel, setCustomLabel] = useState("");

  const [name, setName] = useState("");
  const [showAlt, setShowAlt] = useState(false);
  const [altPhone, setAltPhone] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const nextPath = () =>
    (typeof window !== "undefined" && safeNextPath(new URLSearchParams(window.location.search).get("next"))) || "/checkout";

  // Signed-in customers only (addresses belong to an account)
  useEffect(() => {
    if (authReady && !user) router.replace(`/login?ref=hcs_address&next=${encodeURIComponent("/address/new")}`);
  }, [authReady, user, router]);

  useEffect(() => {
    if (user?.fullName && !name) setName(user.fullName.trim().split(/\s+/)[0]);
  }, [user, name]);

  /* ---------- Step 1: map ---------- */
  const mapEl = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const geoTimer = useRef<number | undefined>(undefined);

  const resolve = (p: Pin) => {
    setPin(p);
    window.clearTimeout(geoTimer.current);
    setResolving(true);
    geoTimer.current = window.setTimeout(async () => {
      try {
        const loc = await reverseGeocode(p.lat, p.lng);
        setPlace(loc);
      } catch {
        setPlace(null);
      } finally {
        setResolving(false);
      }
    }, 450);
  };

  const locate = (fly = true) => {
    if (!("geolocation" in navigator)) {
      setGpsError("Location isn't available in this browser. Move the map to your address.");
      return;
    }
    setLocating(true);
    setGpsError("");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        if (fly) mapRef.current?.setView([p.lat, p.lng], 18);
        resolve(p);
      },
      (err) => {
        setLocating(false);
        setGpsError(
          err.code === 1
            ? "Location access is blocked. Allow it in your browser, or move the map to your address."
            : "We couldn't get your exact location. Move the map to your address."
        );
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  };

  useEffect(() => {
    if (step !== 0 || !mapEl.current || mapRef.current) return;
    let cancelled = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !mapEl.current) return;
      const start: [number, number] = pin ? [pin.lat, pin.lng] : HYDERABAD;
      const map = L.map(mapEl.current, { zoomControl: false, attributionControl: true }).setView(start, pin ? 18 : 12);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "&copy; OpenStreetMap contributors",
      }).addTo(map);
      L.control.zoom({ position: "bottomright" }).addTo(map);
      map.on("moveend", () => {
        const c = map.getCenter();
        resolve({ lat: c.lat, lng: c.lng });
      });
      mapRef.current = map;
      if (!pin) locate(true);
    })();
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  const confirmLocation = () => {
    if (!place?.pincode) return;
    setArea((a) => a || (place.area !== place.city ? place.area : ""));
    setStep(1);
  };

  /* ---------- Step 2 / 3 ---------- */
  const goContact = () => {
    const e: Record<string, string> = {};
    if (!house.trim()) e.house = "Enter your flat or house number";
    if (!area.trim()) e.area = "Enter the area or street";
    if (label === "Other" && !customLabel.trim()) e.customLabel = "Give this address a name";
    setErrors(e);
    if (Object.keys(e).length) return document.getElementById(`af-${Object.keys(e)[0]}`)?.focus();
    setStep(2);
  };

  const save = async () => {
    const e: Record<string, string> = {};
    if (name.trim().length < 2) e.name = "Tell us what to call you";
    if (showAlt && altPhone && !/^[6-9]\d{9}$/.test(altPhone)) e.altPhone = "Enter a valid 10-digit mobile number";
    setErrors(e);
    if (Object.keys(e).length) return document.getElementById(`af-${Object.keys(e)[0]}`)?.focus();
    if (!place?.pincode) return setStep(0);

    setSaving(true);
    const address: SavedAddress = {
      id: `local-${Date.now()}`,
      name: name.trim(),
      altPhone: showAlt && altPhone ? altPhone : undefined,
      house: house.trim(),
      floor: floor.trim() || undefined,
      building: building.trim() || undefined,
      area: area.trim(),
      landmark: landmark.trim() || undefined,
      city: place.city ?? "",
      state: place.state ?? "",
      pincode: place.pincode,
      lat: pin?.lat,
      lng: pin?.lng,
      label,
      customLabel: label === "Other" ? customLabel.trim() : undefined,
    };

    // Save on the customer's account too; keep its id when it works
    try {
      const res = await apiFetch<{ success: boolean; address?: { id: string } }>("/api/customer/addresses", {
        method: "POST",
        body: JSON.stringify({
          label: label === "Other" ? customLabel.trim() : label,
          recipientName: address.name,
          phone: address.altPhone,
          addressLine1: houseLine(address),
          addressLine2: [address.area, address.landmark ? `Near ${address.landmark}` : ""].filter(Boolean).join(", "),
          city: address.city,
          state: address.state,
          pincode: address.pincode,
        }),
      });
      if (res.ok && res.data.address?.id) address.id = res.data.address.id;
    } catch {
      /* kept in this browser */
    }

    saveLocalAddress(address);
    setLocation({ area: address.area.split(",")[0] || address.city, city: address.city, state: address.state, pincode: address.pincode, source: "saved", savedId: address.id });
    showToast(`Delivering to ${address.label === "Other" ? address.customLabel : address.label}`, "success");
    router.replace(nextPath());
  };

  const back = () => {
    if (step > 0) setStep((s) => (s - 1) as 0 | 1);
    else if (window.history.length > 1) router.back();
    else router.push(nextPath());
  };

  const placeLine = place
    ? [place.area, place.city, place.state].filter((v, i, a) => v && a.indexOf(v) === i).join(", ") + (place.pincode ? ` ${place.pincode}` : "")
    : "";

  return (
    <div className="af-page">
      <header className="af-bar">
        <button type="button" className="af-back" onClick={back} aria-label={step > 0 ? "Previous step" : "Go back"}>
          <CaretLeft size={22} />
        </button>
        <div className="af-heading">
          <h1>Add delivery address</h1>
          <p>Step {step + 1} of 3 · {STEPS[step]}</p>
        </div>
      </header>
      <ol className="af-progress" aria-label="Steps">
        {STEPS.map((s, i) => (
          <li key={s} className={i < step ? "done" : i === step ? "current" : ""} aria-current={i === step ? "step" : undefined}>
            <span>{s}</span>
          </li>
        ))}
      </ol>

      {/* Step 1: exact location */}
      {step === 0 && (
        <div className="af-map-step">
          <div className="af-map-wrap">
            <div ref={mapEl} className="af-map" aria-label="Map. Move it so the pin sits on your address." />
            <div className="af-pin" aria-hidden="true">
              <span className="af-pin-tip">Your order will be delivered here</span>
              <MapPinSimple size={44} weight="fill" />
              <span className="af-pin-shadow" />
            </div>
            <button type="button" className="af-locate" onClick={() => locate(true)} disabled={locating}>
              {locating ? <CircleNotch size={18} className="af-spin" /> : <Crosshair size={18} weight="bold" />}
              {locating ? "Locating…" : "Use current location"}
            </button>
          </div>

          <div className="af-sheet">
            <span className="af-sheet-kicker">Delivering to</span>
            {resolving && !place ? (
              <p className="af-place af-muted"><CircleNotch size={16} className="af-spin" /> Finding the address…</p>
            ) : place ? (
              <p className="af-place">{placeLine}</p>
            ) : (
              <p className="af-place af-muted">Move the map so the pin sits on your gate</p>
            )}
            {gpsError && <p className="af-error" role="alert">{gpsError}</p>}
            {place && !place.pincode && <p className="af-error">We couldn&apos;t find a pincode here. Move the pin a little.</p>}
            <button type="button" className="af-btn af-btn-primary" onClick={confirmLocation} disabled={!place?.pincode || resolving}>
              {resolving ? "Finding the address…" : "Confirm location"}
            </button>
          </div>
        </div>
      )}

      {/* Step 2: address details */}
      {step === 1 && place && (
        <div className="af-body">
          <div className="af-loc-card">
            <MapPinSimple size={20} weight="fill" />
            <div>
              <strong>{place.area || place.city}</strong>
              <span>{placeLine}</span>
            </div>
            <button type="button" className="af-link" onClick={() => setStep(0)}>Change</button>
          </div>

          <div className="af-form">
            <Field id="house" label="Flat / house no." value={house} onChange={setHouse} error={errors.house} autoComplete="address-line1" placeholder="E.g. Flat 2B" />
            <div className="af-row">
              <Field id="floor" label="Floor" optional value={floor} onChange={setFloor} placeholder="E.g. 3" />
              <Field id="building" label="Building / apartment" optional value={building} onChange={setBuilding} placeholder="E.g. Sree Heights" />
            </div>
            <Field id="area" label="Area / street" value={area} onChange={setArea} error={errors.area} autoComplete="address-line2" />
            <Field id="landmark" label="Nearby landmark" optional value={landmark} onChange={setLandmark} placeholder="E.g. Apollo Hospital" />

            <div className="af-field">
              <span className="af-label">Save address as</span>
              <div className="af-chips" role="radiogroup" aria-label="Save address as">
                {([["Home", House], ["Work", Briefcase], ["Other", Tag]] as const).map(([l, Icon]) => (
                  <button key={l} type="button" role="radio" aria-checked={label === l} className={`af-chip ${label === l ? "is-selected" : ""}`} onClick={() => setLabel(l)}>
                    <Icon size={16} weight={label === l ? "fill" : "regular"} /> {l}
                  </button>
                ))}
              </div>
              {label === "Other" && (
                <Field id="customLabel" label="Name this address" value={customLabel} onChange={setCustomLabel} error={errors.customLabel} placeholder="E.g. Club, Parents' home" />
              )}
            </div>
          </div>

          <div className="af-footer">
            <button type="button" className="af-btn af-btn-primary" onClick={goContact}>Continue</button>
          </div>
        </div>
      )}

      {/* Step 3: contact */}
      {step === 2 && place && (
        <div className="af-body">
          <div className="af-loc-card">
            <MapPinSimple size={20} weight="fill" />
            <div>
              <strong>{houseLine({ house, floor, building })}</strong>
              <span>{fullLine({ id: "", name, house: "", area, landmark, city: place.city ?? "", state: place.state ?? "", pincode: place.pincode ?? "", label }).replace(/^, /, "")}</span>
            </div>
            <button type="button" className="af-link" onClick={() => setStep(1)}>Edit</button>
          </div>

          <div className="af-form">
            <Field id="name" label="What should we call you?" value={name} onChange={setName} error={errors.name} autoComplete="given-name" placeholder="Your name" />

            <div className="af-contact">
              <PhoneCall size={20} />
              <div>
                <strong>{user?.maskedPhone ?? ""}</strong>
                <span>Your registered number. Our delivery team will call you here.</span>
              </div>
            </div>

            {!showAlt ? (
              <button type="button" className="af-add-alt" onClick={() => setShowAlt(true)}>
                <Plus size={16} weight="bold" /> Add an alternate number
              </button>
            ) : (
              <div className="af-alt">
                <Field id="altPhone" label="Alternate number" optional value={altPhone} onChange={(v) => setAltPhone(v.replace(/\D/g, "").slice(0, 10))} error={errors.altPhone} inputMode="numeric" prefix="+91" />
                <button type="button" className="af-alt-remove" onClick={() => { setShowAlt(false); setAltPhone(""); }} aria-label="Remove alternate number">
                  <X size={16} />
                </button>
              </div>
            )}
          </div>

          <div className="af-footer">
            <button type="button" className="af-btn af-btn-primary" onClick={save} disabled={saving}>
              {saving && <CircleNotch size={18} className="af-spin" />} Save address
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Field({
  id,
  label,
  value,
  onChange,
  error,
  optional,
  placeholder,
  autoComplete,
  inputMode,
  prefix,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  optional?: boolean;
  placeholder?: string;
  autoComplete?: string;
  inputMode?: "numeric" | "text";
  prefix?: string;
}) {
  return (
    <div className="af-field">
      <label htmlFor={`af-${id}`}>
        {label} {optional && <span className="af-optional">(optional)</span>}
      </label>
      <div className={`af-input ${error ? "has-error" : ""}`}>
        {prefix && <span className="af-prefix">{prefix}</span>}
        <input
          id={`af-${id}`}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
          inputMode={inputMode}
          aria-invalid={!!error}
        />
      </div>
      {error && <small>{error}</small>}
    </div>
  );
}
