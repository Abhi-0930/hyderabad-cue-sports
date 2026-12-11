import { useState, type FormEvent } from "react";
import { EnvelopeSimple as Mail, Lock, Eye, EyeSlash as EyeOff, CircleNotch as Loader2, WarningCircle as AlertCircle } from "@phosphor-icons/react";
import { API_BASE } from "@/lib/api";

export type AdminUser = {
  email: string;
  fullName: string;
  role: string;
  token?: string;
};

type AdminLoginProps = {
  onLogin: (user: AdminUser) => void;
};

export default function AdminLogin({ onLogin }: AdminLoginProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError("Please enter your admin email and password.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${API_BASE}/api/admin/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({ email: trimmedEmail, password }),
      });

      const data = await response.json().catch(() => null);

      if (response.ok && data?.success && data?.admin) {
        localStorage.setItem("hcs_admin_user", JSON.stringify(data.admin));
        onLogin(data.admin);
      } else {
        const errorText = `${data?.message || "Invalid admin credentials."} ${data?.error || ""}`.toLowerCase();
        const isDbTimeout =
          errorText.includes("timeout") ||
          errorText.includes("connection terminated") ||
          errorText.includes("port 6543");

        if (isDbTimeout) {
          setError(
            data?.message ||
              "Database connection timed out. If on a college or restricted Wi-Fi, port 6543 is blocked. Please connect to your mobile hotspot."
          );
        } else {
          const msg = data?.message || "Invalid admin credentials. Please try again.";
          const extra = data?.error ? ` (${data.error})` : "";
          setError(`${msg}${extra}`);
        }
      }
    } catch (err: any) {
      console.error("Admin login network/server error:", err);
      const detail = err?.message ? ` (${err.message})` : "";
      setError(`Unable to connect to security server at ${API_BASE}. Please ensure backend is running.${detail}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="ax-login">
      <aside className="ax-login-brand" aria-hidden="true">
        <span className="ax-brand-mark ax-login-mark">HCS</span>
        <div className="ax-login-brand-copy">
          <h2>Hyderabad Cue Sports</h2>
          <p>Orders, products, customers and the homepage, all in one place.</p>
        </div>
        <span className="ax-login-foot">Store admin</span>
      </aside>

      <main className="ax-login-main">
        <div className="ax-login-card">
          <span className="ax-brand-mark ax-login-mark-sm" aria-hidden="true">HCS</span>
          <h1>Sign in</h1>
          <p className="ax-login-sub">Use your admin email and password.</p>

          {error && (
            <div className="ax-error ax-login-error" role="alert">
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="ax-login-form">
            <label className="ax-field">
              <span className="ax-label">Email</span>
              <span className="ax-input-wrap has-icon">
                <Mail size={18} />
                <input
                  type="email"
                  className="ax-input"
                  placeholder="you@hyderabadcuesports.in"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError("");
                  }}
                  required
                />
              </span>
            </label>

            <label className="ax-field">
              <span className="ax-label">Password</span>
              <span className="ax-input-wrap has-icon ax-password-wrap">
                <Lock size={18} />
                <input
                  type={showPassword ? "text" : "password"}
                  className="ax-input"
                  placeholder="Your password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError("");
                  }}
                  required
                />
                <button
                  type="button"
                  className="ax-password-toggle"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </span>
            </label>

            <button type="submit" className="ax-btn ax-btn-primary ax-login-submit" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 size={18} className="ax-spin" />
                  <span>Signing in…</span>
                </>
              ) : (
                <span>Sign in</span>
              )}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
