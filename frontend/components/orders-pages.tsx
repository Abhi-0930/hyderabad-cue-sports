"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { CaretLeft, CaretRight, CheckCircle, MapPin, Package, Truck, XCircle } from "@phosphor-icons/react";
import { useStorefront } from "@/components/storefront-shell";
import { formatInr } from "@/lib/products";
import { buildLoginUrl } from "@/lib/url";
import { houseLine } from "@/lib/addresses";
import { OrderDetailSkeleton, OrdersListSkeleton } from "@/components/skeletons";
import {
  fetchMyOrders,
  fetchOrder,
  ORDER_STEPS,
  orderDate,
  PAYMENT_LABEL,
  reachedAt,
  STATUS_LABEL,
  type CustomerOrder,
} from "@/lib/orders";

/* My orders + order details (Amazon / Flipkart style). Status, courier and
   tracking come from the admin panel's Orders screen. */

function useSignedIn(next: string) {
  const { user, authReady } = useStorefront();
  const router = useRouter();
  useEffect(() => {
    if (authReady && !user) router.replace(buildLoginUrl({ ref: "hcs_orders", next }));
  }, [authReady, user, router, next]);
  return authReady && !!user;
}

function PageBar({ title, back }: { title: string; back: () => void }) {
  return (
    <header className="od-bar">
      <button type="button" className="od-back" onClick={back} aria-label="Go back">
        <CaretLeft size={22} />
      </button>
      <h1>{title}</h1>
    </header>
  );
}

function StatusChip({ order }: { order: CustomerOrder }) {
  return <span className={`od-chip is-${order.order_status}`}>{STATUS_LABEL[order.order_status] ?? order.order_status}</span>;
}

/* ---------------- My orders ---------------- */

export function MyOrdersPage() {
  const router = useRouter();
  const ready = useSignedIn("/orders");
  const [orders, setOrders] = useState<CustomerOrder[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!ready) return;
    fetchMyOrders()
      .then((res) => (res.ok && res.data.success ? setOrders(res.data.data ?? []) : setError(res.data.message || "Couldn't load your orders.")))
      .catch(() => setError("Couldn't load your orders. Please try again."));
  }, [ready]);

  return (
    <div className="od-page">
      <PageBar title="My orders" back={() => (window.history.length > 1 ? router.back() : router.push("/"))} />
      <div className="od-body">
        {error && <p className="od-error">{error}</p>}
        {!error && !orders && (
          <OrdersListSkeleton />
        )}
        {orders && orders.length === 0 && (
          <div className="od-empty">
            <span className="od-empty-icon"><Package size={30} /></span>
            <h2>No orders yet</h2>
            <p>When you place an order it will show up here with its delivery status.</p>
            <Link href="/shop" className="od-btn">Start shopping</Link>
          </div>
        )}
        {orders && orders.length > 0 && (
          <ul className="od-list">
            {orders.map((o) => (
              <li key={o.id}>
                <Link href={`/orders/${encodeURIComponent(o.order_number)}`} className="od-card">
                  <div className="od-card-top">
                    <div>
                      <strong>{o.order_number}</strong>
                      <span>Ordered {orderDate(o.created_at)}</span>
                    </div>
                    <StatusChip order={o} />
                  </div>
                  <div className="od-card-items">
                    <div className="od-thumbs">
                      {o.items.slice(0, 3).map((i) => (
                        <span key={i.id} className="od-thumb">{i.product_image && <img src={i.product_image} alt="" />}</span>
                      ))}
                      {o.items.length > 3 && <span className="od-thumb od-more">+{o.items.length - 3}</span>}
                    </div>
                    <span className="od-card-names">{o.items.map((i) => i.product_name).join(", ")}</span>
                  </div>
                  <div className="od-card-foot">
                    <span>{formatInr(Number(o.total_amount))} · {PAYMENT_LABEL[o.payment_status]}</span>
                    <CaretRight size={18} />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/* ---------------- Order details ---------------- */

export function OrderDetailPage() {
  const router = useRouter();
  const params = useParams<{ orderNumber: string }>();
  const search = useSearchParams();
  const orderNumber = decodeURIComponent(String(params.orderNumber ?? ""));
  const justPlaced = search.get("placed") === "1";
  const ready = useSignedIn(`/orders/${orderNumber}`);
  const [order, setOrder] = useState<CustomerOrder | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!ready || !orderNumber) return;
    fetchOrder(orderNumber)
      .then((res) => (res.ok && res.data.success && res.data.order ? setOrder(res.data.order) : setError(res.data.message || "We couldn't find this order.")))
      .catch(() => setError("Couldn't load the order. Please try again."));
  }, [ready, orderNumber]);

  const a = order?.shipping_address ?? {};
  const cancelled = order?.order_status === "cancelled";
  const currentIndex = order ? ORDER_STEPS.findIndex((s) => s.key === order.order_status) : -1;

  return (
    <div className="od-page">
      <PageBar title="Order details" back={() => router.push("/orders")} />
      <div className="od-body">
        {error && <p className="od-error">{error}</p>}
        {!error && !order && <OrderDetailSkeleton />}

        {order && (
          <>
            {justPlaced && (
              <section className="od-success">
                <CheckCircle size={30} weight="fill" />
                <div>
                  <h2>Order placed</h2>
                  <p>
                    Thank you{order.customer_name ? `, ${order.customer_name.split(" ")[0]}` : ""}! Your order number is <strong>{order.order_number}</strong>.
                    {order.payment_status === "pending" && " Online payment isn't connected yet, so our team will call you to confirm the order and arrange payment."}
                  </p>
                </div>
              </section>
            )}

            <section className="od-panel">
              <div className="od-panel-head">
                <div>
                  <span className="od-kicker">Order {order.order_number}</span>
                  <h2>{STATUS_LABEL[order.order_status]}</h2>
                  <span className="od-muted">Placed on {orderDate(order.created_at)} · {PAYMENT_LABEL[order.payment_status]}</span>
                </div>
                <StatusChip order={order} />
              </div>

              {cancelled ? (
                <p className="od-cancelled"><XCircle size={20} weight="fill" /> This order was cancelled{reachedAt(order, "cancelled") ? ` on ${reachedAt(order, "cancelled")}` : ""}.</p>
              ) : (
                <ol className="od-track" aria-label="Delivery progress">
                  {ORDER_STEPS.map((step, i) => {
                    const done = i <= currentIndex;
                    return (
                      <li key={step.key} className={`${done ? "is-done" : ""} ${i === currentIndex ? "is-current" : ""}`}>
                        <span className="od-dot" aria-hidden="true">{done && <CheckCircle size={16} weight="fill" />}</span>
                        <span className="od-step">
                          <strong>{step.label}</strong>
                          <span>{reachedAt(order, step.key) ?? (done ? "" : "Pending")}</span>
                        </span>
                      </li>
                    );
                  })}
                </ol>
              )}

              {(order.courier || order.tracking_number) && (
                <div className="od-courier">
                  <Truck size={20} />
                  <div>
                    <strong>{order.courier || "Courier"}</strong>
                    {order.tracking_number && <span>Tracking number: {order.tracking_number}</span>}
                  </div>
                </div>
              )}
            </section>

            <section className="od-panel">
              <h3>Items</h3>
              <ul className="od-items">
                {order.items.map((i) => (
                  <li key={i.id}>
                    <span className="od-item-img">{i.product_image && <img src={i.product_image} alt="" />}</span>
                    <span className="od-item-info">
                      <strong>{i.product_name}</strong>
                      <span>Qty {i.quantity} × {formatInr(Number(i.unit_price))}</span>
                    </span>
                    <strong className="od-item-total">{formatInr(Number(i.total_price))}</strong>
                  </li>
                ))}
              </ul>
              <dl className="od-total">
                <div><dt>Order total</dt><dd>{formatInr(Number(order.total_amount))}</dd></div>
                <div><dt>Payment</dt><dd>{PAYMENT_LABEL[order.payment_status]}</dd></div>
              </dl>
            </section>

            <section className="od-panel">
              <h3>Delivery address</h3>
              <div className="od-address">
                <MapPin size={20} weight="fill" />
                <div>
                  <strong>{order.customer_name}</strong>
                  <span>
                    {[a.line, houseLine({ house: a.house ?? "", floor: a.floor, building: a.building }), a.area, a.landmark ? `Near ${a.landmark}` : "", a.city, a.state]
                      .filter(Boolean)
                      .join(", ")}
                    {a.pincode ? ` ${a.pincode}` : ""}
                  </span>
                </div>
              </div>
            </section>

            <div className="od-actions">
              <Link href="/orders" className="od-btn od-btn-ghost">All my orders</Link>
              <Link href="/shop" className="od-btn">Continue shopping</Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export function OrdersLoading() {
  return (
    <div className="od-page">
      <div className="od-body"><OrderDetailSkeleton /></div>
    </div>
  );
}
