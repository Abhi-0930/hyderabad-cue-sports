import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  ArrowClockwise,
  ArrowRight,
  ArrowSquareOut,
  ChatCircleText,
  CircleNotch,
  CurrencyInr,
  MagnifyingGlass,
  MapPin,
  Package,
  Phone,
  ShoppingBagOpen,
  Truck,
  Users,
  Warning,
  WhatsappLogo,
  X,
} from "@phosphor-icons/react";
import { SelectField } from "@/components/admin/Primitives";
import { DashboardSkeleton, DrawerSkeleton, ListSkeleton, TableSkeleton } from "@/components/admin/Skeletons";
import { adminFetch } from "@/lib/api";
import { PageHeader } from "@/pages/StorefrontModule";

/* =========================================================
   Real, database-backed admin screens: Dashboard, Orders, Inventory,
   Enquiries. Everything here reads and writes the same data the
   storefront uses.
   ========================================================= */

const STORE_URL = (import.meta as { env?: Record<string, string> }).env?.VITE_STORE_URL || "http://localhost:3003";
const imgSrc = (p?: string | null) => (!p ? "" : p.startsWith("/") ? `${STORE_URL}${p}` : p);
const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

type OrderStatus = "placed" | "confirmed" | "processing" | "shipped" | "delivered" | "cancelled";
type PaymentStatus = "pending" | "paid" | "failed" | "refunded";

type Order = {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: Record<string, string | number | undefined>;
  total: number;
  paymentMethod: string;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  courier: string | null;
  trackingNumber: string | null;
  statusHistory: { status: string; at: string; by?: string }[];
  createdAt: string;
  itemCount: number;
  items?: { id: string; name: string; image: string | null; unitPrice: number; quantity: number; total: number }[];
};

const STATUS_LABEL: Record<OrderStatus, string> = {
  placed: "New",
  confirmed: "Confirmed",
  processing: "Packing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};
const PAYMENT_LABEL: Record<PaymentStatus, string> = { pending: "Payment pending", paid: "Paid", failed: "Payment failed", refunded: "Refunded" };
const FLOW: OrderStatus[] = ["placed", "confirmed", "processing", "shipped", "delivered"];
const NEXT_ACTION: Partial<Record<OrderStatus, { to: OrderStatus; label: string }>> = {
  placed: { to: "confirmed", label: "Confirm order" },
  confirmed: { to: "processing", label: "Start packing" },
  processing: { to: "shipped", label: "Mark as shipped" },
  shipped: { to: "delivered", label: "Mark as delivered" },
};

function StatusTag({ status }: { status: OrderStatus }) {
  return <span className={`ax-tag is-${status}`}>{STATUS_LABEL[status]}</span>;
}
function PayTag({ status }: { status: PaymentStatus }) {
  return <span className={`ax-tag is-pay-${status}`}>{PAYMENT_LABEL[status]}</span>;
}

function useJson<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await adminFetch(path);
      const json = await res.json().catch(() => null);
      if (res.status === 401) setError("Your session has expired. Sign in again.");
      else if (!res.ok || !json?.success) setError(json?.message || "Couldn't load this page.");
      else setData(json as T);
    } catch {
      setError("Couldn't reach the server. Check that the backend is running.");
    } finally {
      setLoading(false);
    }
  }, [path]);
  useEffect(() => {
    load();
  }, [load]);
  return { data, setData, error, loading, reload: load };
}

function StateCard({ error, onRetry, shape }: { error?: string; onRetry?: () => void; shape: "dashboard" | "table" | "list" | "drawer" }) {
  if (!error) {
    if (shape === "dashboard") return <DashboardSkeleton />;
    if (shape === "drawer") return <DrawerSkeleton />;
    if (shape === "list") return <ListSkeleton />;
    return <TableSkeleton />;
  }
  return (
    <div className={shape === "table" || shape === "list" ? "ax-pad" : ""}>
      <div className="ax-card ax-state">
        <p>{error}</p>
        {onRetry && <button type="button" className="ax-btn ax-btn-primary" onClick={onRetry}>Try again</button>}
      </div>
    </div>
  );
}

/* ================= Dashboard ================= */

type Stats = {
  revenue: number;
  paidRevenue: number;
  orders: number;
  toFulfil: number;
  averageOrder: number;
  customers: number;
  newCustomers30: number;
  newEnquiries: number;
  last30: { orders: number; revenue: number };
  prev30: { orders: number; revenue: number };
  byDay: { day: string; revenue: number; orders: number }[];
  lowStock: { id: string; name: string; image: string; stock: number; availability: string }[];
  recentOrders: Order[];
};

function change(now: number, before: number) {
  if (!before) return now ? "New this month" : "No change";
  const pct = Math.round(((now - before) / before) * 100);
  return `${pct >= 0 ? "↑" : "↓"} ${Math.abs(pct)}% vs previous 30 days`;
}

export function DashboardPage({ onOpen }: { onOpen: (key: "orders" | "inventory" | "enquiries") => void }) {
  const { data, error, loading, reload } = useJson<{ data: Stats }>("/api/admin/stats");
  const s = data?.data;
  const max = useMemo(() => Math.max(1, ...(s?.byDay ?? []).map((d) => d.revenue)), [s]);

  return (
    <div className="ax-page">
      <PageHeader
        title="Dashboard"
        subtitle="How the store is doing, from real orders."
        actions={<button type="button" className="ax-btn ax-btn-ghost" onClick={reload}><ArrowClockwise size={16} /> Refresh</button>}
      />
      {!s ? (
        <StateCard error={error} onRetry={reload} shape="dashboard" />
      ) : (
        <>
          <div className="ax-metrics">
            <Metric icon={<CurrencyInr size={20} />} label="Sales (all time)" value={inr(s.revenue)} note={change(s.last30.revenue, s.prev30.revenue)} />
            <Metric icon={<ShoppingBagOpen size={20} />} label="Orders" value={String(s.orders)} note={`${s.toFulfil} waiting to be fulfilled`} tone="gold" onClick={() => onOpen("orders")} />
            <Metric icon={<ArrowRight size={20} />} label="Average order" value={inr(s.averageOrder)} note={`${s.last30.orders} orders in the last 30 days`} />
            <Metric icon={<Users size={20} />} label="Customers" value={String(s.customers)} note={`${s.newCustomers30} joined in the last 30 days`} />
            <Metric icon={<ChatCircleText size={20} />} label="New enquiries" value={String(s.newEnquiries)} note="Call-back requests to answer" tone={s.newEnquiries ? "gold" : undefined} onClick={() => onOpen("enquiries")} />
          </div>

          <div className="ax-grid-2">
            <section className="ax-card">
              <header className="ax-card-head">
                <div>
                  <h2>Sales, last 30 days</h2>
                  <p>{inr(s.last30.revenue)} from {s.last30.orders} orders (cancelled orders not counted)</p>
                </div>
              </header>
              <div className="ax-chart" role="img" aria-label={`Daily sales for the last 30 days, highest ${inr(max)}`}>
                {s.byDay.map((d) => (
                  <span key={d.day} className="ax-bar" style={{ height: `${Math.max(2, (d.revenue / max) * 100)}%` }} title={`${day(d.day)}: ${inr(d.revenue)} · ${d.orders} orders`} />
                ))}
              </div>
              <div className="ax-chart-axis">
                <span>{day(s.byDay[0]?.day ?? new Date().toISOString())}</span>
                <span>Today</span>
              </div>
            </section>

            <section className="ax-card">
              <header className="ax-card-head">
                <div>
                  <h2>Low stock</h2>
                  <p>Products with 3 or fewer left</p>
                </div>
                <button type="button" className="ax-btn ax-btn-soft" onClick={() => onOpen("inventory")}>Inventory</button>
              </header>
              {s.lowStock.length === 0 ? (
                <p className="ax-empty-note">Everything is well stocked.</p>
              ) : (
                <ul className="ax-mini-list">
                  {s.lowStock.map((p) => (
                    <li key={p.id}>
                      <span className="ax-thumb">{p.image && <img src={imgSrc(p.image)} alt="" />}</span>
                      <span className="ax-mini-name">{p.name}</span>
                      <span className={`ax-tag ${p.stock <= 0 ? "is-cancelled" : "is-placed"}`}>{p.stock <= 0 ? "Out of stock" : `${p.stock} left`}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <section className="ax-card">
            <header className="ax-card-head">
              <div>
                <h2>Recent orders</h2>
                <p>The latest orders from the website</p>
              </div>
              <button type="button" className="ax-btn ax-btn-soft" onClick={() => onOpen("orders")}>All orders</button>
            </header>
            {s.recentOrders.length === 0 ? (
              <p className="ax-empty-note">No orders yet. They'll appear here as soon as a customer pays at checkout.</p>
            ) : (
              <OrderTable orders={s.recentOrders} onOpen={() => onOpen("orders")} />
            )}
          </section>
        </>
      )}
      {loading && s && <span className="ax-sr">Refreshing</span>}
    </div>
  );
}

function Metric({ icon, label, value, note, tone, onClick }: { icon: React.ReactNode; label: string; value: string; note: string; tone?: "gold"; onClick?: () => void }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag type={onClick ? "button" : undefined} className={`ax-metric ${tone === "gold" ? "is-gold" : ""} ${onClick ? "is-link" : ""}`} onClick={onClick}>
      <span className="ax-metric-icon">{icon}</span>
      <span className="ax-metric-label">{label}</span>
      <strong className="ax-metric-value">{value}</strong>
      <span className="ax-metric-note">{note}</span>
    </Tag>
  );
}

function OrderTable({ orders, onOpen }: { orders: Order[]; onOpen: (o: Order) => void }) {
  return (
    <div className="ax-table-wrap">
      <table className="ax-table ax-table-orders">
        <thead>
          <tr>
            <th>Order</th>
            <th>Customer</th>
            <th>Placed</th>
            <th>Items</th>
            <th className="is-num">Total</th>
            <th>Payment</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {orders.map((o) => (
            <tr key={o.id} onClick={() => onOpen(o)} tabIndex={0} onKeyDown={(e) => e.key === "Enter" && onOpen(o)}>
              <td className="c-num"><strong className="ax-mono">{o.orderNumber}</strong></td>
              <td className="c-cust">{o.customerName}</td>
              <td className="ax-muted c-date">{when(o.createdAt)}</td>
              <td className="c-items"><span className="ax-m-only">Items </span>{o.itemCount}</td>
              <td className="is-num c-total"><strong>{inr(o.total)}</strong></td>
              <td className="c-pay"><PayTag status={o.paymentStatus} /></td>
              <td className="c-status"><StatusTag status={o.orderStatus} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ================= Orders ================= */

const ORDER_TABS: { key: "" | OrderStatus; label: string }[] = [
  { key: "", label: "All" },
  { key: "placed", label: "New" },
  { key: "confirmed", label: "Confirmed" },
  { key: "processing", label: "Packing" },
  { key: "shipped", label: "Shipped" },
  { key: "delivered", label: "Delivered" },
  { key: "cancelled", label: "Cancelled" },
];

export function OrdersPage() {
  const [tab, setTab] = useState<"" | OrderStatus>("");
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const path = `/api/admin/orders?${new URLSearchParams({ ...(tab ? { status: tab } : {}), ...(search ? { q: search } : {}) })}`;
  const { data, setData, error, reload } = useJson<{ data: Order[]; counts: Record<string, number> }>(path);

  useEffect(() => {
    const t = window.setTimeout(() => setSearch(query.trim()), 350);
    return () => window.clearTimeout(t);
  }, [query]);

  const total = data ? Object.values(data.counts).reduce((a, b) => a + b, 0) : 0;

  return (
    <div className="ax-page">
      <PageHeader
        title="Orders"
        subtitle="Every order placed on the website. Move orders along as you confirm, pack and ship them; customers see the status in My orders."
        actions={<button type="button" className="ax-btn ax-btn-ghost" onClick={reload}><ArrowClockwise size={16} /> Refresh</button>}
      />

      <section className="ax-card ax-card-flush">
        <div className="ax-toolbar">
          <div className="ax-tabs" role="tablist" aria-label="Order status">
            {ORDER_TABS.map((t) => {
              const n = t.key ? data?.counts[t.key] ?? 0 : total;
              return (
                <button key={t.key || "all"} type="button" role="tab" aria-selected={tab === t.key} className={`ax-tab ${tab === t.key ? "is-active" : ""}`} onClick={() => setTab(t.key)}>
                  {t.label} <span>{n}</span>
                </button>
              );
            })}
          </div>
          <label className="ax-search">
            <MagnifyingGlass size={17} />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search order number or name" aria-label="Search orders" />
          </label>
        </div>

        {!data ? (
          <StateCard error={error} onRetry={reload} shape="table" />
        ) : data.data.length === 0 ? (
          <div className="ax-empty">
            <Package size={30} />
            <strong>{search || tab ? "No orders match" : "No orders yet"}</strong>
            <span>{search || tab ? "Try another status or search." : "Orders appear here as soon as a customer pays at checkout."}</span>
          </div>
        ) : (
          <OrderTable orders={data.data} onOpen={(o) => setOpenId(o.id)} />
        )}
      </section>

      {openId && (
        <OrderDrawer
          id={openId}
          onClose={() => setOpenId(null)}
          onChanged={(o) => {
            setData((d) => (d ? { ...d, data: d.data.map((x) => (x.id === o.id ? { ...x, ...o } : x)) } : d));
            reload();
          }}
        />
      )}
    </div>
  );
}

function OrderDrawer({ id, onClose, onChanged }: { id: string; onClose: () => void; onChanged: (o: Order) => void }) {
  const { data, setData, error, reload } = useJson<{ data: Order }>(`/api/admin/orders/${encodeURIComponent(id)}`);
  const o = data?.data;
  const [courier, setCourier] = useState("");
  const [tracking, setTracking] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (o) {
      setCourier(o.courier ?? "");
      setTracking(o.trackingNumber ?? "");
    }
  }, [o?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [onClose]);

  const patch = async (body: Record<string, unknown>, label: string) => {
    if (!o) return;
    setBusy(label);
    const res = await adminFetch(`/api/admin/orders/${encodeURIComponent(o.id)}`, { method: "PATCH", body: JSON.stringify(body) });
    const json = await res.json().catch(() => null);
    setBusy(null);
    if (!res.ok || !json?.success) return toast.error(json?.message || "Couldn't update the order");
    setData({ data: json.data });
    onChanged(json.data);
    toast.success(label);
  };

  const a = o?.shippingAddress ?? {};
  const addressText = [a.house, a.floor ? `Floor ${a.floor}` : "", a.building, a.area, a.landmark ? `Near ${a.landmark}` : "", a.city, a.state].filter(Boolean).join(", ") + (a.pincode ? ` ${a.pincode}` : "");
  const mapUrl = a.lat && a.lng ? `https://www.google.com/maps?q=${a.lat},${a.lng}` : null;
  const next = o ? NEXT_ACTION[o.orderStatus] : undefined;
  const closed = o?.orderStatus === "cancelled" || o?.orderStatus === "delivered";
  const stepIndex = o ? FLOW.indexOf(o.orderStatus) : -1;

  return (
    <div className="ax-drawer-scrim" onClick={onClose}>
      <aside className="ax-drawer ax-drawer-wide" role="dialog" aria-modal="true" aria-label="Order details" onClick={(e) => e.stopPropagation()}>
        <header className="ax-drawer-head">
          <div>
            <span>Order</span>
            <h2 className="ax-mono">{o?.orderNumber ?? "…"}</h2>
          </div>
          <button type="button" className="ax-icon-btn" onClick={onClose} aria-label="Close"><X size={20} /></button>
        </header>

        <div className="ax-drawer-body">
          {!o ? (
            <StateCard error={error} onRetry={reload} shape="drawer" />
          ) : (
            <>
              <div className="ax-order-status">
                <div>
                  <StatusTag status={o.orderStatus} /> <PayTag status={o.paymentStatus} />
                  <p className="ax-muted">Placed {when(o.createdAt)} · {o.itemCount} item{o.itemCount === 1 ? "" : "s"} · {inr(o.total)}</p>
                </div>
              </div>

              {o.orderStatus !== "cancelled" && (
                <ol className="ax-steps" aria-label="Order progress">
                  {FLOW.map((s, i) => (
                    <li key={s} className={i <= stepIndex ? "is-done" : ""}>
                      <span />
                      {STATUS_LABEL[s]}
                    </li>
                  ))}
                </ol>
              )}

              {!closed && (
                <div className="ax-action-row">
                  {next && (
                    <button type="button" className="ax-btn ax-btn-primary" disabled={!!busy} onClick={() => patch({ orderStatus: next.to }, next.label.replace(/^\w/, (c) => c))}>
                      {busy === next.label && <CircleNotch size={16} className="ax-spin" />} {next.label}
                    </button>
                  )}
                  <button
                    type="button"
                    className="ax-btn ax-btn-danger"
                    disabled={!!busy}
                    onClick={() => window.confirm(`Cancel order ${o.orderNumber}? Its stock goes back on sale.`) && patch({ orderStatus: "cancelled" }, "Order cancelled")}
                  >
                    Cancel order
                  </button>
                </div>
              )}

              <fieldset className="ax-fieldset">
                <legend>Payment</legend>
                <div className="ax-field">
                  <span className="ax-label">Payment status</span>
                  <SelectField
                    ariaLabel="Payment status"
                    value={o.paymentStatus}
                    disabled={!!busy}
                    onChange={(v) => patch({ paymentStatus: v }, "Payment status updated")}
                    options={(["pending", "paid", "failed", "refunded"] as PaymentStatus[]).map((p) => ({ value: p, label: PAYMENT_LABEL[p] }))}
                  />
                  <span className="ax-hint">Online payment isn't connected yet: mark orders as Paid when you receive the money.</span>
                </div>
              </fieldset>

              <fieldset className="ax-fieldset">
                <legend>Shipping</legend>
                <div className="ax-row">
                  <label className="ax-field">
                    <span className="ax-label">Courier</span>
                    <input className="ax-input" value={courier} onChange={(e) => setCourier(e.target.value)} placeholder="E.g. Delhivery, own team" />
                  </label>
                  <label className="ax-field">
                    <span className="ax-label">Tracking number</span>
                    <input className="ax-input" value={tracking} onChange={(e) => setTracking(e.target.value)} placeholder="Optional" />
                  </label>
                </div>
                <div>
                  <button
                    type="button"
                    className="ax-btn ax-btn-soft"
                    disabled={!!busy || (courier === (o.courier ?? "") && tracking === (o.trackingNumber ?? ""))}
                    onClick={() => patch({ courier, trackingNumber: tracking }, "Shipping details saved")}
                  >
                    <Truck size={16} /> Save shipping details
                  </button>
                </div>
              </fieldset>

              <fieldset className="ax-fieldset">
                <legend>Items</legend>
                <ul className="ax-order-items">
                  {o.items?.map((i) => (
                    <li key={i.id}>
                      <span className="ax-thumb">{i.image && <img src={imgSrc(i.image)} alt="" />}</span>
                      <span className="ax-mini-name">
                        <strong>{i.name}</strong>
                        <span>{i.quantity} × {inr(i.unitPrice)}</span>
                      </span>
                      <strong>{inr(i.total)}</strong>
                    </li>
                  ))}
                </ul>
                <div className="ax-order-total"><span>Order total</span><strong>{inr(o.total)}</strong></div>
              </fieldset>

              <fieldset className="ax-fieldset">
                <legend>Customer</legend>
                <div className="ax-customer">
                  <strong>{o.customerName}</strong>
                  {o.customerPhone && (
                    <span className="ax-contact-row">
                      <a href={`tel:${o.customerPhone}`}><Phone size={16} /> {o.customerPhone}</a>
                      <a href={`https://wa.me/${o.customerPhone.replace(/\D/g, "").replace(/^(?!91)/, "91")}`} target="_blank" rel="noopener noreferrer"><WhatsappLogo size={16} /> WhatsApp</a>
                    </span>
                  )}
                  {o.customerEmail && <span className="ax-muted">{o.customerEmail}</span>}
                  {a.altPhone && <span className="ax-muted">Alternate: +91 {String(a.altPhone)}</span>}
                </div>
                <div className="ax-address">
                  <MapPin size={18} weight="fill" />
                  <div>
                    <span>{addressText}</span>
                    {mapUrl && (
                      <a href={mapUrl} target="_blank" rel="noopener noreferrer">
                        Open pinned location <ArrowSquareOut size={14} />
                      </a>
                    )}
                  </div>
                </div>
              </fieldset>

              {o.statusHistory.length > 0 && (
                <fieldset className="ax-fieldset">
                  <legend>History</legend>
                  <ul className="ax-history">
                    {[...o.statusHistory].reverse().map((h, i) => (
                      <li key={i}>
                        <strong>{h.status.startsWith("payment:") ? PAYMENT_LABEL[h.status.slice(8) as PaymentStatus] : STATUS_LABEL[h.status as OrderStatus] ?? h.status}</strong>
                        <span>{when(h.at)}{h.by && h.by !== "customer" ? ` · ${h.by}` : h.by === "customer" ? " · by customer" : ""}</span>
                      </li>
                    ))}
                  </ul>
                </fieldset>
              )}
            </>
          )}
        </div>
      </aside>
    </div>
  );
}

/* ================= Inventory ================= */

type StockRow = { id: string; name: string; category: string; sku: string; inventory: number; status: string; primaryImage?: string; price: number };

export function InventoryPage() {
  const { data, setData, error, reload } = useJson<{ data: StockRow[] }>("/api/admin/products");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "low">("all");

  const rows = useMemo(() => {
    const list = data?.data ?? [];
    return filter === "low" ? list.filter((p) => p.status !== "Made to order" && p.inventory <= 3) : list;
  }, [data, filter]);

  const save = async (p: StockRow, body: Record<string, unknown>, label: string) => {
    setBusy(p.id);
    const res = await adminFetch(`/api/admin/products/${encodeURIComponent(p.id)}/stock`, { method: "PATCH", body: JSON.stringify(body) });
    const json = await res.json().catch(() => null);
    setBusy(null);
    if (!res.ok || !json?.success) return toast.error(json?.message || "Couldn't update stock");
    setData((d) => (d ? { ...d, data: d.data.map((x) => (x.id === p.id ? { ...x, inventory: json.data.stock, status: json.data.availability } : x)) } : d));
    setDrafts((d) => {
      const n = { ...d };
      delete n[p.id];
      return n;
    });
    toast.success(label);
  };

  const lowCount = (data?.data ?? []).filter((p) => p.status !== "Made to order" && p.inventory <= 3).length;

  return (
    <div className="ax-page">
      <PageHeader
        title="Inventory"
        subtitle="Stock for every product. The shop shows In stock, Low stock (3 or fewer) or Out of stock automatically, and orders reduce stock as they're placed."
        actions={<button type="button" className="ax-btn ax-btn-ghost" onClick={reload}><ArrowClockwise size={16} /> Refresh</button>}
      />
      <section className="ax-card ax-card-flush">
        <div className="ax-toolbar">
          <div className="ax-tabs" role="tablist" aria-label="Filter">
            <button type="button" role="tab" aria-selected={filter === "all"} className={`ax-tab ${filter === "all" ? "is-active" : ""}`} onClick={() => setFilter("all")}>
              All products <span>{data?.data.length ?? 0}</span>
            </button>
            <button type="button" role="tab" aria-selected={filter === "low"} className={`ax-tab ${filter === "low" ? "is-active" : ""}`} onClick={() => setFilter("low")}>
              Low or out <span className={lowCount ? "is-warn" : ""}>{lowCount}</span>
            </button>
          </div>
        </div>
        {!data ? (
          <StateCard error={error} onRetry={reload} shape="table" />
        ) : (
          <div className="ax-table-wrap">
            <table className="ax-table ax-table-stock">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Shop shows</th>
                  <th>Made to order</th>
                  <th>In stock</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => {
                  const mto = p.status === "Made to order";
                  const draft = drafts[p.id];
                  const dirty = draft !== undefined && draft !== String(p.inventory);
                  return (
                    <tr key={p.id} className="is-static">
                      <td>
                        <span className="ax-product-cell">
                          <span className="ax-thumb">{p.primaryImage && <img src={imgSrc(p.primaryImage)} alt="" />}</span>
                          <span className="ax-mini-name">
                            <strong>{p.name}</strong>
                            <span>{p.category} · {p.sku}</span>
                          </span>
                        </span>
                      </td>
                      <td data-label="Shop shows">
                        <span className={`ax-tag ${p.status === "Out of stock" ? "is-cancelled" : p.status === "Low stock" ? "is-placed" : p.status === "Made to order" ? "is-shipped" : "is-delivered"}`}>{p.status}</span>
                      </td>
                      <td data-label="Made to order">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={mto}
                          aria-label={`${p.name} is made to order`}
                          className={`ax-switch ${mto ? "is-on" : ""}`}
                          disabled={busy === p.id}
                          onClick={() => save(p, { madeToOrder: !mto }, mto ? "Now sold from stock" : "Marked made to order")}
                        >
                          <span />
                        </button>
                      </td>
                      <td data-label="In stock">
                        <span className="ax-stock-edit">
                          <input
                            className="ax-input"
                            type="number"
                            min={0}
                            inputMode="numeric"
                            value={draft ?? String(p.inventory)}
                            onChange={(e) => setDrafts((d) => ({ ...d, [p.id]: e.target.value }))}
                            onKeyDown={(e) => e.key === "Enter" && dirty && save(p, { stock: Number(draft) }, "Stock updated")}
                            aria-label={`Stock for ${p.name}`}
                            disabled={mto}
                          />
                          {dirty && (
                            <button type="button" className="ax-btn ax-btn-primary" disabled={busy === p.id} onClick={() => save(p, { stock: Number(draft) }, "Stock updated")}>
                              Save
                            </button>
                          )}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {rows.length === 0 && <div className="ax-empty"><strong>Nothing is low on stock</strong></div>}
          </div>
        )}
      </section>
    </div>
  );
}

/* ================= Enquiries ================= */

type Enquiry = {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  city: string;
  productInterest: string | null;
  roomDimensions: string | null;
  message: string | null;
  status: "new" | "contacted" | "scheduled_survey" | "closed";
  createdAt: string;
};

const ENQ_LABEL: Record<Enquiry["status"], string> = { new: "New", contacted: "Contacted", scheduled_survey: "Visit booked", closed: "Closed" };

export function EnquiriesPage() {
  const [tab, setTab] = useState<"" | Enquiry["status"]>("");
  const { data, setData, error, reload } = useJson<{ data: Enquiry[]; counts: Record<string, number> }>(`/api/admin/inquiries${tab ? `?status=${tab}` : ""}`);
  const total = data ? Object.values(data.counts).reduce((a, b) => a + b, 0) : 0;

  const setStatus = async (e: Enquiry, status: Enquiry["status"]) => {
    const res = await adminFetch(`/api/admin/inquiries/${encodeURIComponent(e.id)}`, { method: "PATCH", body: JSON.stringify({ status }) });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) return toast.error(json?.message || "Couldn't update");
    setData((d) => (d ? { ...d, data: d.data.map((x) => (x.id === e.id ? { ...x, status } : x)) } : d));
    toast.success(`Marked as ${ENQ_LABEL[status].toLowerCase()}`);
    reload();
  };

  return (
    <div className="ax-page">
      <PageHeader
        title="Enquiries"
        subtitle="Call-back requests from the website's “Request a call back” form."
        actions={<button type="button" className="ax-btn ax-btn-ghost" onClick={reload}><ArrowClockwise size={16} /> Refresh</button>}
      />
      <section className="ax-card ax-card-flush">
        <div className="ax-toolbar">
          <div className="ax-tabs" role="tablist" aria-label="Enquiry status">
            {([["", "All"], ["new", "New"], ["contacted", "Contacted"], ["scheduled_survey", "Visit booked"], ["closed", "Closed"]] as const).map(([k, label]) => (
              <button key={k || "all"} type="button" role="tab" aria-selected={tab === k} className={`ax-tab ${tab === k ? "is-active" : ""}`} onClick={() => setTab(k)}>
                {label} <span className={k === "new" && (data?.counts.new ?? 0) > 0 ? "is-warn" : ""}>{k ? data?.counts[k] ?? 0 : total}</span>
              </button>
            ))}
          </div>
        </div>
        {!data ? (
          <StateCard error={error} onRetry={reload} shape="list" />
        ) : data.data.length === 0 ? (
          <div className="ax-empty">
            <ChatCircleText size={30} />
            <strong>No enquiries {tab ? "here" : "yet"}</strong>
            <span>Requests from the homepage's “Request a call back” button appear here.</span>
          </div>
        ) : (
          <ul className="ax-enquiries">
            {data.data.map((e) => (
              <li key={e.id} className={`ax-enquiry ${e.status === "new" ? "is-new" : ""}`}>
                <div className="ax-enquiry-main">
                  <div className="ax-enquiry-top">
                    <strong>{e.fullName}</strong>
                    <span className={`ax-tag ${e.status === "new" ? "is-placed" : e.status === "closed" ? "is-neutral" : "is-delivered"}`}>{ENQ_LABEL[e.status]}</span>
                  </div>
                  <span className="ax-muted">{e.city}{e.roomDimensions ? ` · Room ${e.roomDimensions}` : ""} · {when(e.createdAt)}</span>
                  {e.message && <p className="ax-enquiry-msg">“{e.message}”</p>}
                  {e.productInterest && <span className="ax-hint">{e.productInterest}</span>}
                </div>
                <div className="ax-enquiry-actions">
                  <a className="ax-btn ax-btn-soft" href={`tel:${e.phone}`}><Phone size={16} /> {e.phone}</a>
                  <a className="ax-icon-btn" href={`https://wa.me/${e.phone.replace(/\D/g, "").replace(/^(?!91)/, "91")}`} target="_blank" rel="noopener noreferrer" aria-label="Message on WhatsApp" title="WhatsApp">
                    <WhatsappLogo size={18} />
                  </a>
                  <SelectField
                    className="ax-select-sm"
                    ariaLabel={`Status for ${e.fullName}`}
                    value={e.status}
                    onChange={(v) => setStatus(e, v as Enquiry["status"])}
                    options={Object.entries(ENQ_LABEL).map(([k, label]) => ({ value: k, label }))}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      {error && data && (
        <p className="ax-error"><Warning size={16} /> {error}</p>
      )}
    </div>
  );
}
