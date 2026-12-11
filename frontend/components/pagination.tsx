"use client";

import { CaretLeft, CaretRight } from "@phosphor-icons/react";

/* Numbered page control used under every product grid.
   Shows: ‹ Previous  1 … 4 5 6 … 12  Next ›  (collapses to "Page x of y" on narrow phones). */

export function pageCount(total: number, size: number) {
  return Math.max(1, Math.ceil(total / size));
}

export function pageSlice<T>(items: T[], page: number, size: number) {
  const last = pageCount(items.length, size);
  const p = Math.min(Math.max(1, page), last);
  return { page: p, last, items: items.slice((p - 1) * size, p * size), from: items.length ? (p - 1) * size + 1 : 0, to: Math.min(p * size, items.length) };
}

function pageList(page: number, last: number): (number | "gap")[] {
  if (last <= 7) return Array.from({ length: last }, (_, i) => i + 1);
  const set = new Set([1, last, page - 1, page, page + 1].filter((n) => n >= 1 && n <= last));
  const sorted = Array.from(set).sort((a, b) => a - b);
  const out: (number | "gap")[] = [];
  sorted.forEach((n, i) => {
    if (i > 0 && n - sorted[i - 1] > 1) out.push("gap");
    out.push(n);
  });
  return out;
}

export function Pagination({
  page,
  last,
  total,
  from,
  to,
  noun = "products",
  onChange,
}: {
  page: number;
  last: number;
  total: number;
  from: number;
  to: number;
  noun?: string;
  onChange: (page: number) => void;
}) {
  if (last <= 1) return null;
  return (
    <nav className="hcs-pager" aria-label="Pages">
      <p className="hcs-pager-count">
        Showing {from}–{to} of {total} {noun}
      </p>
      <div className="hcs-pager-controls">
        <button type="button" className="hcs-pager-step" disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Previous page">
          <CaretLeft size={16} weight="bold" />
          <span>Previous</span>
        </button>
        <span className="hcs-pager-pages">
          {pageList(page, last).map((n, i) =>
            n === "gap" ? (
              <span key={`g${i}`} className="hcs-pager-gap" aria-hidden="true">…</span>
            ) : (
              <button
                key={n}
                type="button"
                className={`hcs-pager-num ${n === page ? "is-current" : ""}`}
                aria-current={n === page ? "page" : undefined}
                aria-label={`Page ${n}`}
                onClick={() => n !== page && onChange(n)}
              >
                {n}
              </button>
            ),
          )}
        </span>
        <span className="hcs-pager-compact">Page {page} of {last}</span>
        <button type="button" className="hcs-pager-step" disabled={page >= last} onClick={() => onChange(page + 1)} aria-label="Next page">
          <span>Next</span>
          <CaretRight size={16} weight="bold" />
        </button>
      </div>
    </nav>
  );
}
