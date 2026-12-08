import { Suspense } from "react";
import { ShopPage } from "@/components/pages";
import { CircleNotch as Loader2 } from "@phosphor-icons/react/dist/ssr";

export const dynamic = "force-dynamic";

export default function Page() {
  return (
    <Suspense
      fallback={
        <div
          className="container"
          style={{ minHeight: "60vh", display: "grid", placeItems: "center" }}
        >
          <Loader2 size={24} className="hcs-spin" />
        </div>
      }
    >
      <ShopPage />
    </Suspense>
  );
}
