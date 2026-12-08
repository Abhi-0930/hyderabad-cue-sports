"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CaretLeft as ChevronLeft } from "@phosphor-icons/react";
import { LocationPanel, formatLocationShort, useDeliveryLocation, type DeliveryLocation } from "@/components/location-picker";
import { showToast, useStorefront } from "@/components/storefront-shell";
import { safeNextPath } from "@/lib/url";

/** Full-screen "Select delivery location" page, like Swiggy / Flipkart */
export default function LocationPage() {
  const router = useRouter();
  const { user } = useStorefront();
  const { location, setLocation } = useDeliveryLocation();
  // Read after mount so server and browser render the same markup
  const [returnPath, setReturnPath] = useState("/location");
  useEffect(() => setReturnPath(`/location${window.location.search}`), []);

  // Where to go once a location is chosen (same-site paths only)
  const nextPath = () =>
    (typeof window !== "undefined" && safeNextPath(new URLSearchParams(window.location.search).get("next"))) || "/";

  const goBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) router.back();
    else router.push(nextPath());
  };

  const handleSelect = (loc: DeliveryLocation) => {
    setLocation(loc);
    showToast(`Delivering to ${formatLocationShort(loc)}`, "success");
    router.replace(nextPath());
  };

  return (
    <div className="hcs-loc-page">
      <header className="hcs-loc-page-bar">
        <button type="button" className="hcs-loc-page-back" onClick={goBack} aria-label="Go back">
          <ChevronLeft weight="bold" size={24} />
        </button>
        <div className="hcs-loc-page-heading">
          <h1>Select delivery location</h1>
          <p>Delivery times and charges depend on where we deliver.</p>
        </div>
      </header>

      <div className="hcs-loc-page-body">
        <LocationPanel
          value={location}
          user={user}
          onSelect={handleSelect}
          returnPath={returnPath}
        />
      </div>
    </div>
  );
}
