/* Loading placeholders shaped like the real content, so nothing jumps when
   it arrives. One shimmer style (.sk) everywhere; still for reduced motion. */

export function Sk({ w, h, r, className = "" }: { w?: number | string; h?: number | string; r?: number; className?: string }) {
  return <span className={`sk ${className}`} style={{ width: w, height: h, borderRadius: r }} aria-hidden="true" />;
}

export function ProductCardSkeleton() {
  return (
    <div className="sk-card" aria-hidden="true">
      <Sk className="sk-card-img" />
      <div className="sk-card-body">
        <Sk w="80%" h={14} />
        <Sk w="55%" h={14} />
        <div className="sk-card-foot">
          <Sk w={70} h={18} />
          <Sk w={64} h={32} r={8} />
        </div>
      </div>
    </div>
  );
}

export function ProductGridSkeleton({ count = 8, className = "product-grid shop-product-grid" }: { count?: number; className?: string }) {
  return (
    <div className={className} role="status" aria-label="Loading products">
      {Array.from({ length: count }).map((_, i) => (
        <ProductCardSkeleton key={i} />
      ))}
    </div>
  );
}

export function ProductDetailSkeleton() {
  return (
    <div className="pd-page" role="status" aria-label="Loading product">
      <div className="sk-row" style={{ marginBottom: 18 }}>
        <Sk w={40} h={12} />
        <Sk w={70} h={12} />
        <Sk w={120} h={12} />
      </div>
      <div className="sk-pd">
        <div className="sk-pd-gallery">
          <div className="sk-pd-thumbs">
            <Sk h={64} r={10} />
            <Sk h={64} r={10} />
            <Sk h={64} r={10} />
          </div>
          <Sk className="sk-pd-main" r={16} />
        </div>
        <div className="sk-pd-buy">
          <Sk w={110} h={12} />
          <Sk w="85%" h={30} />
          <Sk w={150} h={22} r={6} />
          <Sk w={180} h={34} />
          <Sk w={120} h={12} />
          <Sk h={120} r={12} />
          <div className="sk-row">
            <Sk w={110} h={50} r={10} />
            <Sk w="100%" h={50} r={10} />
            <Sk w="100%" h={50} r={10} />
          </div>
        </div>
      </div>
    </div>
  );
}

export function CheckoutSkeleton() {
  return (
    <div className="ck-layout" role="status" aria-label="Loading checkout">
      <div className="ck-main">
        <Sk w={190} h={26} />
        <div className="sk-panel">
          <Sk w={120} h={16} />
          <Sk h={86} r={12} />
        </div>
        <div className="sk-panel">
          <Sk w={150} h={16} />
          <Sk h={56} r={12} />
          {[0, 1].map((i) => (
            <div className="sk-line-item" key={i}>
              <Sk w={88} h={88} r={10} />
              <div className="sk-stack">
                <Sk w="70%" h={14} />
                <Sk w="40%" h={12} />
                <Sk w={90} h={18} />
                <Sk w={120} h={30} r={999} />
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="ck-side">
        <div className="sk-panel">
          <Sk h={46} r={10} />
          <Sk w={120} h={16} />
          <Sk h={12} />
          <Sk h={12} />
          <Sk h={12} />
          <Sk h={20} />
        </div>
      </div>
    </div>
  );
}

export function OrdersListSkeleton() {
  return (
    <div className="od-list" role="status" aria-label="Loading your orders">
      {[0, 1, 2].map((i) => (
        <div className="sk-panel" key={i}>
          <div className="sk-between">
            <div className="sk-stack">
              <Sk w={170} h={15} />
              <Sk w={120} h={12} />
            </div>
            <Sk w={90} h={24} r={999} />
          </div>
          <div className="sk-row">
            <Sk w={46} h={46} r={10} />
            <Sk w={46} h={46} r={10} />
            <Sk w="50%" h={13} />
          </div>
          <Sk w={160} h={13} />
        </div>
      ))}
    </div>
  );
}

export function OrderDetailSkeleton() {
  return (
    <div className="od-body" style={{ padding: 0 }} role="status" aria-label="Loading order">
      <div className="sk-panel">
        <Sk w={130} h={12} />
        <Sk w={200} h={22} />
        <Sk w={240} h={12} />
        <div className="sk-steps">
          {[0, 1, 2, 3, 4].map((i) => (
            <span key={i}>
              <Sk w={24} h={24} r={999} />
              <Sk w={54} h={11} />
            </span>
          ))}
        </div>
      </div>
      <div className="sk-panel">
        <Sk w={60} h={15} />
        {[0, 1].map((i) => (
          <div className="sk-line-item" key={i}>
            <Sk w={60} h={60} r={10} />
            <div className="sk-stack">
              <Sk w="60%" h={14} />
              <Sk w="30%" h={12} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
