/* =========================================================
   Delivery addresses: the customer's saved addresses from their account
   plus the ones remembered in this browser (with the exact map pin).
   ========================================================= */

export type AddressLabel = "Home" | "Work" | "Other";

export type SavedAddress = {
  /** Account address id, or "local-…" for one kept in this browser */
  id: string;
  /** What we call the customer ("What should we call you?") */
  name: string;
  /** Optional extra number; the registered mobile is used otherwise */
  altPhone?: string;
  house: string;
  floor?: string;
  building?: string;
  area: string;
  landmark?: string;
  city: string;
  state: string;
  pincode: string;
  /** Exact spot confirmed on the map */
  lat?: number;
  lng?: number;
  label: AddressLabel;
  customLabel?: string;
};

export type AccountAddress = {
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

const KEY = "hcs:addresses";

export function loadLocalAddresses(): SavedAddress[] {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as SavedAddress[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalAddress(address: SavedAddress) {
  try {
    const list = loadLocalAddresses().filter((a) => a.id !== address.id);
    localStorage.setItem(KEY, JSON.stringify([address, ...list].slice(0, 10)));
  } catch {
    /* storage unavailable */
  }
}

export function fromAccount(a: AccountAddress): SavedAddress {
  const label: AddressLabel = /^home$/i.test(a.label ?? "") ? "Home" : /^work$/i.test(a.label ?? "") ? "Work" : a.label ? "Other" : "Home";
  return {
    id: a.id,
    name: a.recipientName,
    altPhone: undefined,
    house: a.addressLine1,
    area: a.addressLine2 ?? "",
    city: a.city,
    state: a.state,
    pincode: a.pincode,
    label,
    customLabel: label === "Other" ? a.label ?? undefined : undefined,
  };
}

export const labelText = (a: Pick<SavedAddress, "label" | "customLabel">) =>
  a.label === "Other" && a.customLabel ? a.customLabel : a.label;

/** "Flat 2B, 3rd floor, Test Residency" */
export const houseLine = (a: Pick<SavedAddress, "house" | "floor" | "building">) =>
  [a.house, a.floor ? `Floor ${a.floor}` : "", a.building].filter(Boolean).join(", ");

/** One line for cards: house, area, landmark, city, state pincode */
export const fullLine = (a: SavedAddress) =>
  [houseLine(a), a.area, a.landmark ? `Near ${a.landmark}` : "", a.city, a.state].filter(Boolean).join(", ") + ` ${a.pincode}`;
