import { Suspense } from "react";
import { ShopPage } from "@/components/pages";
import { ProductGridSkeleton } from "@/components/skeletons";

export const dynamic = "force-dynamic";

export default function Page() {
  return (
    <Suspense
      fallback={<section className="shop-section"><div className="shop-body"><ProductGridSkeleton /></div></section>}
    >
      <ShopPage />
    </Suspense>
  );
}
