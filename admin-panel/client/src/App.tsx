import { useEffect, useState } from "react";
import { toast, Toaster } from "sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import AdminLogin, { type AdminUser } from "./pages/AdminLogin";
import ProductModule from "./pages/ProductModule";
import CustomerModule from "./pages/CustomerModule";
import { BannersPage, HomepageLayoutPage } from "./pages/StorefrontModule";
import { DashboardPage, EnquiriesPage, InventoryPage, OrdersPage } from "./pages/OperationsModule";
import { AdminShell } from "./components/admin/AdminShell";
import type { NavKey, ProductRecord } from "./types/admin";
import { adminFetch } from "@/lib/api";

function AdminApp() {
  const [adminUser, setAdminUser] = useState<AdminUser | null>(() => {
    try {
      const saved = localStorage.getItem("hcs_admin_user");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [active, setActive] = useState<NavKey>("dashboard");
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [productsLoaded, setProductsLoaded] = useState(false);

  // Products come from the database (the same ones the website shows)
  useEffect(() => {
    if (!adminUser) return;
    adminFetch("/api/admin/products")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json?.success && Array.isArray(json.data)) setProducts(json.data);
      })
      .catch((err) => console.warn("Could not load products from backend:", err))
      .finally(() => setProductsLoaded(true));
  }, [adminUser]);

  // Check the saved admin session is still valid
  useEffect(() => {
    if (!adminUser) return;
    adminFetch("/api/admin/me")
      .then((res) => {
        if (res.status === 401) {
          localStorage.removeItem("hcs_admin_user");
          setAdminUser(null);
        }
      })
      .catch(() => {
        /* offline for a moment: keep the session */
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLogout = async () => {
    try {
      await adminFetch("/api/admin/logout", { method: "POST" });
    } catch {}
    localStorage.removeItem("hcs_admin_user");
    setAdminUser(null);
    toast.success("Signed out successfully.");
  };

  if (!adminUser) {
    return (
      <AdminLogin
        onLogin={(user) => {
          setAdminUser(user);
          toast.success(`Welcome back, ${user.fullName || "Admin"}!`);
        }}
      />
    );
  }

  const navigate = (key: NavKey) => {
    setActive(key);
    window.scrollTo({ top: 0 });
  };
  const content =
    active === "orders" ? (
      <OrdersPage />
    ) : active === "enquiries" ? (
      <EnquiriesPage />
    ) : active === "products" ? (
      <ProductModule products={products} setProducts={setProducts} loaded={productsLoaded} />
    ) : active === "inventory" ? (
      <InventoryPage />
    ) : active === "customers" ? (
      <CustomerModule />
    ) : active === "banners" ? (
      <BannersPage />
    ) : active === "layout" ? (
      <HomepageLayoutPage />
    ) : (
      <DashboardPage onOpen={navigate} />
    );

  return (
    <AdminShell active={active} onNavigate={navigate} adminUser={adminUser} onLogout={handleLogout}>
      {content}
    </AdminShell>
  );
}

function Router() {
  return <Switch><Route path="/" component={AdminApp} /><Route path="/404" component={NotFound} /><Route component={NotFound} /></Switch>;
}

export default function App() {
  return <ErrorBoundary><ThemeProvider defaultTheme="light"><TooltipProvider><Toaster richColors mobileOffset={{ bottom: "calc(76px + env(safe-area-inset-bottom))" }} /><Router /></TooltipProvider></ThemeProvider></ErrorBoundary>;
}
