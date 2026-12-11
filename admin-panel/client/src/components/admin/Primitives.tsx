import { useEffect, useMemo, useRef, useState, type ButtonHTMLAttributes, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import { CaretLeft, CaretRight, Check, CaretDown as ChevronDown, CaretUp as ChevronUp, MagnifyingGlass as Search, SlidersHorizontal } from "@phosphor-icons/react";
import type { OrderStatus, InventoryStatus } from "@/types/admin";

export type SelectOption = string | { label: string; value: string };

export function Button({ children, variant = "primary", size = "md", className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost" | "outline" | "danger"; size?: "sm" | "md" }) {
  return <button className={`ui-button ui-button-${variant} ui-button-${size} ${className}`} {...props}>{children}</button>;
}

export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: "green" | "gold" | "red" | "neutral" | "blue" }) {
  return <span className={`status-badge status-${tone}`}><span className="status-dot" />{children}</span>;
}

export function StatusBadge({ status }: { status: OrderStatus | InventoryStatus }) {
  const tone = status === "Paid" || status === "Fulfilled" || status === "In stock" ? "green" : status === "Pending" || status === "Low stock" ? "gold" : status === "Cancelled" || status === "Out of stock" ? "red" : "neutral";
  return <Badge tone={tone}>{status}</Badge>;
}

export function Checkbox({
  checked,
  onChange,
  label,
  description,
  id,
  disabled = false,
  card = false,
  className = "",
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: ReactNode;
  description?: ReactNode;
  id?: string;
  disabled?: boolean;
  card?: boolean;
  className?: string;
}) {
  return (
    <label
      className={`custom-checkbox-wrap ${card ? "is-card" : ""} ${checked ? "is-checked" : ""} ${
        disabled ? "is-disabled" : ""
      } ${className}`}
    >
      <span className="custom-checkbox-control">
        <input
          type="checkbox"
          id={id}
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
          className="custom-checkbox-input"
        />
        <span className="custom-checkbox-box">
          <Check weight="bold" size={9} className="custom-checkbox-icon" />
        </span>
      </span>
      {(label || description) && (
        <span className="custom-checkbox-content">
          {label && <span className="custom-checkbox-label">{label}</span>}
          {description && <span className="custom-checkbox-desc">{description}</span>}
        </span>
      )}
    </label>
  );
}

export function SearchField({ value, onChange, placeholder = "Search" }: { value: string; onChange: (value: string) => void; placeholder?: string }) {
  return <label className="search-field"><Search size={16} /><input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} aria-label={placeholder} /></label>;
}

export function SelectField({
  value,
  onChange,
  options,
  placeholder = "Select an option",
  className = "",
  disabled = false,
  ariaLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  ariaLabel?: string;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [dropUp, setDropUp] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const normalizedOptions = useMemo(() => {
    return options.map((opt) =>
      typeof opt === "string" ? { label: opt, value: opt } : opt
    );
  }, [options]);

  const selectedIndex = normalizedOptions.findIndex((opt) => opt.value === value);
  const selectedOption = normalizedOptions[selectedIndex];

  const open = () => {
    if (disabled) return;
    // Open upwards when there isn't room below
    const rect = containerRef.current?.getBoundingClientRect();
    if (rect) setDropUp(window.innerHeight - rect.bottom < 260 && rect.top > 260);
    setActive(selectedIndex >= 0 ? selectedIndex : 0);
    setIsOpen(true);
  };
  const choose = (i: number) => {
    const opt = normalizedOptions[i];
    if (opt) onChange(opt.value);
    setIsOpen(false);
  };

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  // Keep the highlighted option in view
  useEffect(() => {
    if (!isOpen || active < 0) return;
    const el = menuRef.current?.children[active] as HTMLElement | undefined;
    el?.scrollIntoView({ block: "nearest" });
  }, [isOpen, active]);

  const onKeyDown = (e: ReactKeyboardEvent) => {
    if (disabled) return;
    const last = normalizedOptions.length - 1;
    if (!isOpen) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        open();
      }
      return;
    }
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((i) => Math.min(last, i + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => Math.max(0, i - 1)); }
    else if (e.key === "Home") { e.preventDefault(); setActive(0); }
    else if (e.key === "End") { e.preventDefault(); setActive(last); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choose(active); }
    else if (e.key === "Escape" || e.key === "Tab") { if (e.key === "Escape") e.preventDefault(); setIsOpen(false); }
  };

  return (
    <div
      ref={containerRef}
      className={`custom-select-container ${isOpen ? "open" : ""} ${dropUp ? "drop-up" : ""} ${disabled ? "disabled" : ""} ${className}`}
    >
      <button
        type="button"
        className="custom-select-trigger"
        onMouseDown={(e) => {
          // Prevent stealing focus/selection from active inputs or contentEditable
          e.preventDefault();
        }}
        onClick={() => (isOpen ? setIsOpen(false) : open())}
        onKeyDown={onKeyDown}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={ariaLabel}
        disabled={disabled}
      >
        <span className={`custom-select-value ${!selectedOption && !value ? "placeholder" : ""}`}>
          {selectedOption ? selectedOption.label : value || placeholder}
        </span>
        <ChevronDown size={14} className="custom-select-chevron" />
      </button>

      {isOpen && (
        <div className="custom-select-menu" role="listbox" ref={menuRef}>
          {normalizedOptions.map((opt, i) => {
            const isSelected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                tabIndex={-1}
                aria-selected={isSelected}
                className={`custom-select-item ${isSelected ? "selected" : ""} ${i === active ? "is-active" : ""}`}
                onMouseDown={(e) => {
                  e.preventDefault();
                }}
                onMouseEnter={() => setActive(i)}
                onClick={() => choose(i)}
              >
                <span className="custom-select-item-label">{opt.label}</span>
                {isSelected && <Check size={14} className="custom-select-check" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function SectionCard({ title, eyebrow, action, children, className = "" }: { title: string; eyebrow?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return <section className={`section-card ${className}`}><div className="section-card-header"><div>{eyebrow && <p className="eyebrow">{eyebrow}</p>}<h2>{title}</h2></div>{action}</div>{children}</section>;
}

export function MetricCard({ label, value, change, detail, icon, accent = "forest" }: { label: string; value: string; change: string; detail?: string; icon: ReactNode; accent?: "forest" | "gold" | "ivory" | "red" }) {
  return <article className={`metric-card metric-${accent}`}><div className="metric-card-top"><div className="metric-icon">{icon}</div><span className={change.startsWith("−") ? "metric-change down" : "metric-change"}>{change}</span></div><p className="metric-label">{label}</p><p className="metric-value">{value}</p>{detail && <p className="metric-detail">{detail}</p>}</article>;
}

export function SortIcon({ direction }: { direction: "asc" | "desc" | null }) {
  return direction === "asc" ? <ChevronUp size={14} /> : direction === "desc" ? <ChevronDown size={14} /> : <span className="sort-neutral">↕</span>;
}

export function TableToolbar({ children, filterLabel = "Filters" }: { children: ReactNode; filterLabel?: string }) {
  return <div className="table-toolbar"><div className="toolbar-filters"><button className="filter-button"><SlidersHorizontal size={15} />{filterLabel}</button>{children}</div></div>;
}

export function EmptyState({ title, description }: { title: string; description: string }) {
  return <div className="empty-state"><div className="empty-state-mark" aria-hidden="true" /><h3>{title}</h3><p>{description}</p></div>;
}

export function LoadingState({ label = "Loading your store" }: { label?: string }) {
  return <div className="loading-state"><span className="loading-spinner" />{label}</div>;
}

export function Tabs({ items, value, onChange }: { items: { label: string; value: string }[]; value: string; onChange: (value: string) => void }) {
  return <div className="tabs" role="tablist">{items.map((item) => <button key={item.value} className={`tab ${value === item.value ? "tab-active" : ""}`} role="tab" aria-selected={value === item.value} onClick={() => onChange(item.value)}>{item.label}</button>)}</div>;
}

export function DropdownActions({ label = "Actions", children }: { label?: string; children: ReactNode }) {
  return <details className="dropdown-actions"><summary>{label}<ChevronDown size={14} /></summary><div className="dropdown-menu">{children}</div></details>;
}

/* Numbered page control for product, stock and customer lists:
   "Showing 1–10 of 42"   ‹  1 … 4 5 6 … 12  ›   (phones: ‹ Page 2 of 5 ›) */
export function pageSlice<T>(items: T[], page: number, size: number) {
  const last = Math.max(1, Math.ceil(items.length / size));
  const p = Math.min(Math.max(1, page), last);
  return { page: p, last, items: items.slice((p - 1) * size, p * size), from: items.length ? (p - 1) * size + 1 : 0, to: Math.min(p * size, items.length) };
}

function pageList(page: number, last: number): (number | "gap")[] {
  if (last <= 7) return Array.from({ length: last }, (_, i) => i + 1);
  const nums = Array.from(new Set([1, last, page - 1, page, page + 1])).filter((n) => n >= 1 && n <= last).sort((a, b) => a - b);
  const out: (number | "gap")[] = [];
  nums.forEach((n, i) => {
    if (i > 0 && n - nums[i - 1] > 1) out.push("gap");
    out.push(n);
  });
  return out;
}

export function Pager({ page, last, total, from, to, noun = "products", onChange }: { page: number; last: number; total: number; from: number; to: number; noun?: string; onChange: (page: number) => void }) {
  if (total === 0) return null;
  return (
    <nav className="ax-pager" aria-label="Pages">
      <span className="ax-pager-count">Showing {from}–{to} of {total} {noun}</span>
      {last > 1 && (
        <div className="ax-pager-controls">
          <button type="button" className="ax-pager-btn" disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Previous page">
            <CaretLeft size={15} weight="bold" />
          </button>
          <span className="ax-pager-pages">
            {pageList(page, last).map((n, i) =>
              n === "gap" ? (
                <span key={`g${i}`} className="ax-pager-gap" aria-hidden="true">…</span>
              ) : (
                <button key={n} type="button" className={`ax-pager-btn ${n === page ? "is-current" : ""}`} aria-current={n === page ? "page" : undefined} aria-label={`Page ${n}`} onClick={() => n !== page && onChange(n)}>
                  {n}
                </button>
              ),
            )}
          </span>
          <span className="ax-pager-compact">Page {page} of {last}</span>
          <button type="button" className="ax-pager-btn" disabled={page >= last} onClick={() => onChange(page + 1)} aria-label="Next page">
            <CaretRight size={15} weight="bold" />
          </button>
        </div>
      )}
    </nav>
  );
}
