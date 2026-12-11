import { Suspense } from "react";
import { OrderDetailPage, OrdersLoading } from "@/components/orders-pages";

export const metadata = { title: "Order details | Hyderabad Cue Sports" };

export default function Page() {
  return (
    <Suspense fallback={<OrdersLoading />}>
      <OrderDetailPage />
    </Suspense>
  );
}
