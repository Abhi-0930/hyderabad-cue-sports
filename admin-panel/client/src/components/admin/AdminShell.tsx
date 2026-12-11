import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowSquareOut,
  CaretDown,
  ChatCircleText,
  ImagesSquare,
  List,
  Package,
  Rows,
  ShoppingBagOpen,
  SidebarSimple,
  SignOut,
  SquaresFour,
  Stack,
  Users,
  X,
  type Icon,
} from "@phosphor-icons/react";
import type { NavKey } from "@/types/admin";
import type { AdminUser } from "@/pages/AdminLogin";

/* Admin layout: grouped sidebar (deep green, gold active marker) + top bar.
   Groups follow how the shop is run: overview → sales → catalogue → storefront. */

type NavEntry = { key: NavKey; label: string; hint: string; icon: Icon };

const NAV_GROUPS: { title: string; items: NavEntry[] }[] = [
  { title: "Overview", items: [{ key: "dashboard", label: "Dashboard", hint: "How the store is doing", icon: SquaresFour }] },
  {
    title: "Sales",
    items: [
      { key: "orders", label: "Orders", hint: "Track and fulfil orders", icon: ShoppingBagOpen },
      { key: "enquiries", label: "Enquiries", hint: "Call-back requests", icon: ChatCircleText },
      { key: "customers", label: "Customers", hint: "People who shop with you", icon: Users },
    ],
  },
  {
    title: "Catalogue",
    items: [
      { key: "products", label: "Products", hint: "Tables, cues and accessories", icon: Package },
      { key: "inventory", label: "Inventory", hint: "Stock levels", icon: Stack },
    ],
  },
  {
    title: "Storefront",
    items: [
      { key: "banners", label: "Banners", hint: "Homepage banners and colours", icon: ImagesSquare },
      { key: "layout", label: "Homepage layout", hint: "Order and show or hide sections", icon: Rows },
    ],
  },
];

const ALL_ITEMS = NAV_GROUPS.flatMap((g) => g.items);
const STORE_URL = (import.meta as { env?: Record<string, string> }).env?.VITE_STORE_URL || "http://localhost:3003";

export function AdminShell({
  active,
  onNavigate,
  adminUser,
  onLogout,
  children,
}: {
  active: NavKey;
  onNavigate: (key: NavKey) => void;
  adminUser?: AdminUser;
  onLogout: () => void;
  children: ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const name = adminUser?.fullName || "Administrator";
  const initials = name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase() || "AD";
  const current = ALL_ITEMS.find((i) => i.key === active) ?? ALL_ITEMS[0];
  const group = NAV_GROUPS.find((g) => g.items.some((i) => i.key === active))?.title ?? "Overview";

  useEffect(() => {
    if (!menuOpen) return;
    const close = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [menuOpen]);

  return (
    <div className={`ax-app ${collapsed ? "is-collapsed" : ""}`}>
      <aside className={`ax-sidebar ${mobileOpen ? "is-open" : ""}`} aria-label="Admin navigation">
        <div className="ax-brand">
          <span className="ax-brand-mark" aria-hidden="true">HCS</span>
          <span className="ax-brand-copy">
            <strong>Hyderabad Cue Sports</strong>
            <span>Store admin</span>
          </span>
          <button type="button" className="ax-icon-btn ax-mobile-close" onClick={() => setMobileOpen(false)} aria-label="Close menu">
            <X size={18} />
          </button>
        </div>

        <nav className="ax-nav">
          {NAV_GROUPS.map((g) => (
            <div className="ax-nav-group" key={g.title}>
              <p className="ax-nav-title">{g.title}</p>
              {g.items.map((item) => {
                const Ico = item.icon;
                const isActive = item.key === active;
                return (
                  <button
                    type="button"
                    key={item.key}
                    className={`ax-nav-item ${isActive ? "is-active" : ""}`}
                    aria-current={isActive ? "page" : undefined}
                    title={collapsed ? item.label : undefined}
                    onClick={() => {
                      onNavigate(item.key);
                      setMobileOpen(false);
                    }}
                  >
                    <Ico size={20} weight={isActive ? "fill" : "regular"} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="ax-sidebar-foot">
          <div className="ax-user">
            <span className="ax-avatar" aria-hidden="true">{initials}</span>
            <span className="ax-user-copy">
              <strong>{name}</strong>
              <span>{adminUser?.role ? adminUser.role.replace(/^\w/, (c) => c.toUpperCase()) : "Admin"}</span>
            </span>
          </div>
          <button type="button" className="ax-nav-item ax-collapse" onClick={() => setCollapsed((v) => !v)} aria-label={collapsed ? "Expand menu" : "Collapse menu"}>
            <SidebarSimple size={20} />
            <span>{collapsed ? "Expand" : "Collapse menu"}</span>
          </button>
        </div>
      </aside>

      <div className="ax-main">
        <header className="ax-topbar">
          <button type="button" className="ax-icon-btn ax-mobile-menu" onClick={() => setMobileOpen(true)} aria-label="Open menu">
            <List size={22} />
          </button>
          <div className="ax-page-title">
            <span>{group}</span>
            <strong>{current.label}</strong>
          </div>
          <div className="ax-topbar-actions">
            <a className="ax-ghost-btn" href={STORE_URL} target="_blank" rel="noopener noreferrer">
              <ArrowSquareOut size={17} />
              <span>View store</span>
            </a>
            <div className="ax-account" ref={menuRef}>
              <button type="button" className="ax-account-btn" onClick={() => setMenuOpen((v) => !v)} aria-haspopup="menu" aria-expanded={menuOpen}>
                <span className="ax-avatar" aria-hidden="true">{initials}</span>
                <CaretDown size={14} weight="bold" />
              </button>
              {menuOpen && (
                <div className="ax-menu" role="menu">
                  <div className="ax-menu-head">
                    <strong>{name}</strong>
                    <span>{adminUser?.email ?? ""}</span>
                  </div>
                  <button type="button" role="menuitem" className="ax-menu-item is-danger" onClick={onLogout}>
                    <SignOut size={17} /> Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
        <main className="ax-content">{children}</main>
      </div>

      {mobileOpen && <button type="button" className="ax-scrim" onClick={() => setMobileOpen(false)} aria-label="Close menu" />}
    </div>
  );
}
