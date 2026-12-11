import { apiFetch } from "@/lib/api";
import type { SavedAddress } from "@/lib/addresses";

/* Orders as the customer sees them (My orders, order details). */

export type OrderStatus = "placed" | "confirmed" | "processing" | "shipped" | "delivered" | "cancelled";
export type PaymentStatus = "pending" | "paid" | "failed" | "refunded";

export type OrderItem = {
  id: string;
  product_id: string | null;
  product_name: string;
  product_image: string | null;
  unit_price: string | number;
  quantity: number;
  total_price: string | number;
};

export type CustomerOrder = {
  id: string;
  order_number: string;
  customer_name?: string;
  shipping_address: Partial<SavedAddress> & { line?: string };
  subtotal: string | number;
  total_amount: string | number;
  payment_method: string;
  payment_status: PaymentStatus;
  order_status: OrderStatus;
  courier: string | null;
  tracking_number: string | null;
  status_history: { status: string; at: string }[];
  created_at: string;
  items: OrderItem[];
};

export const ORDER_STEPS: { key: OrderStatus; label: string }[] = [
  { key: "placed", label: "Placed" },
  { key: "confirmed", label: "Confirmed" },
  { key: "processing", label: "Packed" },
  { key: "shipped", label: "Shipped" },
  { key: "delivered", label: "Delivered" },
];

export const STATUS_LABEL: Record<OrderStatus, string> = {
  placed: "Order placed",
  confirmed: "Confirmed",
  processing: "Being packed",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export const PAYMENT_LABEL: Record<PaymentStatus, string> = {
  pending: "Payment pending",
  paid: "Paid",
  failed: "Payment failed",
  refunded: "Refunded",
};

export const orderDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

/** When a status was reached, from the order's history */
export function reachedAt(order: CustomerOrder, status: string) {
  const hit = [...(order.status_history ?? [])].reverse().find((h) => h.status === status);
  return hit ? orderDate(hit.at) : null;
}

export async function fetchMyOrders() {
  return apiFetch<{ success: boolean; data?: CustomerOrder[]; message?: string }>("/api/customer/orders");
}

export async function fetchOrder(orderNumber: string) {
  return apiFetch<{ success: boolean; order?: CustomerOrder; message?: string }>(`/api/orders/${encodeURIComponent(orderNumber)}`);
}

export async function placeOrder(body: {
  customerName: string;
  customerPhone?: string;
  shippingAddress: Record<string, unknown>;
  items: { productId: string; quantity: number }[];
  paymentMethod?: "online";
}) {
  return apiFetch<{ success: boolean; order?: { order_number: string }; message?: string }>("/api/orders", {
    method: "POST",
    body: JSON.stringify({ paymentMethod: "online", ...body }),
  });
}
