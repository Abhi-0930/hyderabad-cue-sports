import type { Product } from "@/lib/products";
import type { DeliveryLocation } from "@/components/location-picker";

/* =========================================================
   Delivery estimates. All timings live here so the business can change
   them in one place. Days are counted from today and skip Sundays.
   ========================================================= */

type Zone = "hyderabad" | "telugu-states" | "rest-of-india";

/** [min, max] working days to deliver, by kind of product and zone */
const DELIVERY_DAYS: Record<"accessory" | "table" | "made-to-order", Record<Zone, [number, number]>> = {
  accessory: { hyderabad: [2, 3], "telugu-states": [3, 5], "rest-of-india": [5, 8] },
  table: { hyderabad: [5, 7], "telugu-states": [7, 10], "rest-of-india": [10, 15] },
  "made-to-order": { hyderabad: [25, 35], "telugu-states": [28, 38], "rest-of-india": [30, 40] },
};

export const ZONE_LABEL: Record<Zone, string> = {
  hyderabad: "Hyderabad",
  "telugu-states": "Telangana & Andhra Pradesh",
  "rest-of-india": "Rest of India",
};

export function zoneFor(loc: Pick<DeliveryLocation, "pincode" | "state" | "city"> | null): Zone | null {
  if (!loc) return null;
  const pin = loc.pincode ?? "";
  if (/^50[0-1]/.test(pin) || /hyderabad|secunderabad/i.test(loc.city ?? "")) return "hyderabad";
  // 50–53 are the Telangana and Andhra Pradesh postal circles
  if (/^5[0-3]/.test(pin) || /telangana|andhra/i.test(loc.state ?? "")) return "telugu-states";
  if (pin || loc.state) return "rest-of-india";
  return null;
}

function kindOf(product: Pick<Product, "type" | "availability">) {
  if (product.availability === "Made to order") return "made-to-order" as const;
  return product.type === "table" ? ("table" as const) : ("accessory" as const);
}

function addWorkingDays(from: Date, days: number) {
  const d = new Date(from);
  let added = 0;
  while (added < days) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() !== 0) added++; // no Sunday deliveries
  }
  return d;
}

const fmt = (d: Date) => d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });

export type DeliveryEstimate = {
  zone: Zone;
  minDays: number;
  maxDays: number;
  from: Date;
  to: Date;
  /** "Mon, 15 Dec – Wed, 17 Dec" */
  label: string;
  /** "by Wed, 17 Dec" */
  byLabel: string;
};

export function estimateDelivery(
  product: Pick<Product, "type" | "availability">,
  loc: Pick<DeliveryLocation, "pincode" | "state" | "city"> | null,
  today = new Date()
): DeliveryEstimate | null {
  const zone = zoneFor(loc);
  if (!zone) return null;
  const [minDays, maxDays] = DELIVERY_DAYS[kindOf(product)][zone];
  const from = addWorkingDays(today, minDays);
  const to = addWorkingDays(today, maxDays);
  return { zone, minDays, maxDays, from, to, label: `${fmt(from)} – ${fmt(to)}`, byLabel: `by ${fmt(to)}` };
}

/** Latest estimate across several products (for an order) */
export function estimateOrderDelivery(
  items: Pick<Product, "type" | "availability">[],
  loc: Pick<DeliveryLocation, "pincode" | "state" | "city"> | null
) {
  const estimates = items.map((i) => estimateDelivery(i, loc)).filter(Boolean) as DeliveryEstimate[];
  if (!estimates.length) return null;
  return estimates.reduce((a, b) => (b.to > a.to ? b : a));
}
