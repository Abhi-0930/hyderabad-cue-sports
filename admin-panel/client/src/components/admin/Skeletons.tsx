/* Loading placeholders shaped like each screen, so nothing jumps when data arrives. */

export function Sk({ w, h, r, className = "" }: { w?: number | string; h?: number | string; r?: number; className?: string }) {
  return <span className={`ax-sk ${className}`} style={{ width: w, height: h, borderRadius: r }} aria-hidden="true" />;
}

export function TableSkeleton({ rows = 6, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div className="ax-sk-table" role="status" aria-label="Loading">
      {Array.from({ length: rows }).map((_, r) => (
        <div className="ax-sk-tr" key={r}>
          {Array.from({ length: cols }).map((__, c) => (
            <span className="ax-sk-td" key={c}>
              <Sk w={c === 0 ? "70%" : `${45 + ((r * 7 + c * 13) % 40)}%`} h={13} />
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

export function ListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <div className="ax-sk-list-row" key={i}>
          <div className="ax-sk-stack">
            <div className="ax-sk-inline">
              <Sk w={150} h={15} />
              <Sk w={60} h={22} r={999} />
            </div>
            <Sk w={220} h={12} />
            <Sk w="55%" h={12} />
          </div>
          <div className="ax-sk-inline">
            <Sk w={80} h={38} r={10} />
            <Sk w={100} h={38} r={10} />
            <Sk w={130} h={38} r={10} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="ax-stack" role="status" aria-label="Loading dashboard">
      <div className="ax-metrics">
        {Array.from({ length: 5 }).map((_, i) => (
          <div className="ax-metric" key={i}>
            <Sk w={38} h={38} r={10} />
            <Sk w="60%" h={12} />
            <Sk w="75%" h={26} />
            <Sk w="50%" h={11} />
          </div>
        ))}
      </div>
      <div className="ax-grid-2">
        <div className="ax-card">
          <Sk w={160} h={16} />
          <div className="ax-sk-chart">
            {Array.from({ length: 30 }).map((_, i) => (
              <Sk key={i} h={`${20 + ((i * 37) % 70)}%`} r={4} />
            ))}
          </div>
        </div>
        <div className="ax-card">
          <Sk w={120} h={16} />
          {Array.from({ length: 4 }).map((_, i) => (
            <div className="ax-sk-inline ax-sk-mini" key={i}>
              <Sk w={44} h={44} r={10} />
              <div className="ax-sk-stack">
                <Sk w="70%" h={13} />
                <Sk w="40%" h={11} />
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="ax-card">
        <Sk w={140} h={16} />
        <TableSkeleton rows={5} cols={5} />
      </div>
    </div>
  );
}

export function DrawerSkeleton() {
  return (
    <div className="ax-stack" role="status" aria-label="Loading order">
      <div className="ax-sk-inline">
        <Sk w={90} h={24} r={999} />
        <Sk w={110} h={24} r={999} />
      </div>
      <div className="ax-sk-inline ax-sk-spread">
        {Array.from({ length: 5 }).map((_, i) => (
          <Sk key={i} w={14} h={14} r={999} />
        ))}
      </div>
      <div className="ax-sk-inline">
        <Sk w={130} h={40} r={10} />
        <Sk w={100} h={40} r={10} />
      </div>
      {Array.from({ length: 2 }).map((_, i) => (
        <div className="ax-sk-inline" key={i}>
          <Sk w={44} h={44} r={10} />
          <div className="ax-sk-stack">
            <Sk w="65%" h={13} />
            <Sk w="35%" h={11} />
          </div>
        </div>
      ))}
      <Sk h={70} r={12} />
      <Sk h={90} r={12} />
    </div>
  );
}

export function FormSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="ax-card ax-stack" role="status" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <div className="ax-sk-inline ax-sk-form-row" key={i}>
          <Sk w={96} h={56} r={10} />
          <div className="ax-sk-stack">
            <Sk w="45%" h={14} />
            <Sk w="30%" h={11} />
          </div>
          <Sk w={42} h={24} r={999} />
        </div>
      ))}
    </div>
  );
}
