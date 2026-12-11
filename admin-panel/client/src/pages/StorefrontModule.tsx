import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  ArrowCounterClockwise,
  ArrowDown,
  ArrowUp,
  CircleNotch,
  Eye,
  EyeSlash,
  ImageSquare,
  PencilSimple,
  Plus,
  Trash,
  X,
} from "@phosphor-icons/react";
import { SelectField } from "@/components/admin/Primitives";
import { FormSkeleton, Sk } from "@/components/admin/Skeletons";
import { adminFetch } from "@/lib/api";

/* =========================================================
   Storefront screens (no CMS): edit the homepage's fixed banner spots and
   the order / visibility of its fixed sections. Saved to the backend
   (/api/admin/site/*) and read by the storefront homepage.
   ========================================================= */

const STORE_URL = (import.meta as { env?: Record<string, string> }).env?.VITE_STORE_URL || "http://localhost:3003";

type Placement = "hero" | "promo" | "statement";

export type Banner = {
  id: string;
  placement: Placement;
  position: number;
  isActive: boolean;
  kicker: string | null;
  title: string;
  highlight: string | null;
  subtitle: string | null;
  ctaLabel: string;
  ctaHref: string;
  cta2Label: string | null;
  cta2Href: string | null;
  image: string;
  imageAlt: string | null;
  theme: string;
  customColor: string | null;
};

type Section = { key: string; label: string };
type LayoutItem = { key: string; visible: boolean };
type SiteData = { banners: Banner[]; layout: LayoutItem[]; sections: Section[]; themes: Record<Placement, string[]> };

/** What each promo theme looks like, in plain words */
const THEME_INFO: Record<string, { label: string; swatch: string; text: string; dark: boolean }> = {
  dark: { label: "Forest night (dark green, gold button)", swatch: "#0b2a1b", text: "#ffffff", dark: true },
  light: { label: "Ivory (light)", swatch: "#f7f3ec", text: "#174b35", dark: false },
  accessories: { label: "Ribbon (light, green title ribbon)", swatch: "#f7f3ec", text: "#174b35", dark: false },
  scoreboards: { label: "Cream (light)", swatch: "#fbf9f5", text: "#174b35", dark: false },
  default: { label: "Default", swatch: "#0f3323", text: "#ffffff", dark: true },
};

const PLACEMENT_INFO: Record<Placement, { title: string; hint: string }> = {
  hero: { title: "Hero banner", hint: "The big banner at the very top of the homepage." },
  promo: { title: "In The Spotlight", hint: "The sliding promo cards. Add, remove and reorder them here." },
  statement: { title: "Create your perfect snooker space", hint: "The wide photo banner lower down the homepage." },
};

const IMAGE_CHOICES = [
  "/images/snooker-hero.jpg",
  "/images/snooker-detail.jpg",
  "/images/snooker-room.jpg",
  "/images/banners/banner-snooker-tables-clean.jpg",
  "/images/banners/banner-cue-equipment-clean.jpg",
  "/images/banners/banner-table-accessories-clean.jpg",
  "/images/banners/banner-scoreboards-clean.jpg",
];

const HEX = /^#[0-9a-fA-F]{6}$/;
const imgSrc = (path: string) => (path.startsWith("/") ? `${STORE_URL}${path}` : path);

function isDark(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255) < 0.4;
}

/** Shared loader for both screens */
function useSiteData() {
  const [data, setData] = useState<SiteData | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const res = await adminFetch("/api/admin/site");
      const json = await res.json().catch(() => null);
      if (res.status === 401) return setError("Your session has expired. Sign in again to edit the storefront.");
      if (!res.ok || !json?.success) return setError(json?.message || "Couldn't load the storefront settings.");
      setData(json.data as SiteData);
    } catch {
      setError("Couldn't reach the server. Check that the backend is running.");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return { data, setData, error, reload: load };
}

/* ---------------- Banners ---------------- */

export function BannersPage() {
  const { data, setData, error, reload } = useSiteData();
  const [editing, setEditing] = useState<Banner | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const byPlacement = useMemo(() => {
    const list = data?.banners ?? [];
    return {
      hero: list.filter((b) => b.placement === "hero"),
      promo: list.filter((b) => b.placement === "promo").sort((a, b) => a.position - b.position),
      statement: list.filter((b) => b.placement === "statement"),
    };
  }, [data]);

  const replaceBanner = (b: Banner) =>
    setData((d) => (d ? { ...d, banners: d.banners.some((x) => x.id === b.id) ? d.banners.map((x) => (x.id === b.id ? b : x)) : [...d.banners, b] } : d));

  const toggleActive = async (b: Banner) => {
    setBusy(b.id);
    const res = await adminFetch(`/api/admin/site/banners/${encodeURIComponent(b.id)}`, { method: "PUT", body: JSON.stringify({ ...b, isActive: !b.isActive }) });
    const json = await res.json().catch(() => null);
    setBusy(null);
    if (!res.ok || !json?.success) return toast.error(json?.message || "Couldn't update the banner");
    replaceBanner(json.data);
    toast.success(json.data.isActive ? "Banner is showing on the site" : "Banner hidden from the site");
  };

  const movePromo = async (index: number, dir: -1 | 1) => {
    const list = [...byPlacement.promo];
    const j = index + dir;
    if (j < 0 || j >= list.length) return;
    [list[index], list[j]] = [list[j], list[index]];
    const ordered = list.map((b, i) => ({ ...b, position: i }));
    setData((d) => (d ? { ...d, banners: [...d.banners.filter((b) => b.placement !== "promo"), ...ordered] } : d));
    const res = await adminFetch("/api/admin/site/banners-order", { method: "PUT", body: JSON.stringify({ ids: ordered.map((b) => b.id) }) });
    if (!res.ok) {
      toast.error("Couldn't save the new order");
      reload();
    }
  };

  const removePromo = async (b: Banner) => {
    if (!window.confirm(`Delete the "${b.title}" banner? This can't be undone.`)) return;
    setBusy(b.id);
    const res = await adminFetch(`/api/admin/site/banners/${encodeURIComponent(b.id)}`, { method: "DELETE" });
    setBusy(null);
    if (!res.ok) return toast.error("Couldn't delete the banner");
    setData((d) => (d ? { ...d, banners: d.banners.filter((x) => x.id !== b.id) } : d));
    toast.success("Banner deleted");
  };

  const newPromo = (): Banner => ({
    id: "",
    placement: "promo",
    position: byPlacement.promo.length,
    isActive: true,
    kicker: "New",
    title: "Promo title",
    highlight: null,
    subtitle: null,
    ctaLabel: "Shop Now",
    ctaHref: "/shop",
    cta2Label: null,
    cta2Href: null,
    image: IMAGE_CHOICES[3],
    imageAlt: null,
    theme: "dark",
    customColor: null,
  });

  if (error) return <ErrorCard message={error} onRetry={reload} />;
  if (!data) return <LoadingCard />;

  return (
    <div className="ax-page">
      <PageHeader
        title="Banners"
        subtitle="Change the homepage banners: text, button, picture and colours. Changes appear on the website within a minute."
      />

      {(["hero", "promo", "statement"] as Placement[]).map((placement) => (
        <section className="ax-card" key={placement}>
          <header className="ax-card-head">
            <div>
              <h2>{PLACEMENT_INFO[placement].title}</h2>
              <p>{PLACEMENT_INFO[placement].hint}</p>
            </div>
            {placement === "promo" && (
              <button type="button" className="ax-btn ax-btn-primary" onClick={() => setEditing(newPromo())}>
                <Plus size={16} weight="bold" /> Add promo banner
              </button>
            )}
          </header>

          <div className={`ax-banner-grid ${placement === "promo" ? "is-promo" : ""}`}>
            {byPlacement[placement].map((b, i, arr) => (
              <article className={`ax-banner-card ${b.isActive ? "" : "is-hidden"}`} key={b.id}>
                <BannerPreview banner={b} compact />
                <div className="ax-banner-body">
                  <div className="ax-banner-meta">
                    <strong>{b.title.replace(/\n/g, " ")}{b.highlight ? ` ${b.highlight}` : ""}</strong>
                    <span className={`ax-pill ${b.isActive ? "is-on" : ""}`}>{b.isActive ? "Showing" : "Hidden"}</span>
                  </div>
                  <span className="ax-banner-sub">
                    <ColorDot banner={b} /> {b.customColor ? `Custom ${b.customColor.toUpperCase()}` : THEME_INFO[b.theme]?.label.split(" (")[0] ?? b.theme}
                    {" · "}
                    {b.ctaLabel} → {b.ctaHref}
                  </span>
                  <div className="ax-banner-actions">
                    <button type="button" className="ax-btn ax-btn-soft" onClick={() => setEditing(b)}>
                      <PencilSimple size={16} /> Edit
                    </button>
                    <button type="button" className="ax-icon-btn" onClick={() => toggleActive(b)} disabled={busy === b.id} aria-label={b.isActive ? "Hide banner" : "Show banner"} title={b.isActive ? "Hide" : "Show"}>
                      {b.isActive ? <EyeSlash size={18} /> : <Eye size={18} />}
                    </button>
                    {placement === "promo" && (
                      <>
                        <button type="button" className="ax-icon-btn" onClick={() => movePromo(i, -1)} disabled={i === 0} aria-label="Move up" title="Move up">
                          <ArrowUp size={18} />
                        </button>
                        <button type="button" className="ax-icon-btn" onClick={() => movePromo(i, 1)} disabled={i === arr.length - 1} aria-label="Move down" title="Move down">
                          <ArrowDown size={18} />
                        </button>
                        <button type="button" className="ax-icon-btn is-danger" onClick={() => removePromo(b)} disabled={busy === b.id} aria-label="Delete banner" title="Delete">
                          <Trash size={18} />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      ))}

      {editing && (
        <BannerEditor
          banner={editing}
          themes={data.themes[editing.placement]}
          onClose={() => setEditing(null)}
          onSaved={(b) => {
            replaceBanner(b);
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}

function ColorDot({ banner }: { banner: Banner }) {
  const color = banner.customColor || THEME_INFO[banner.theme]?.swatch || "#0f3323";
  return <span className="ax-color-dot" style={{ background: color }} aria-hidden="true" />;
}

/** Simplified look of the banner on the site */
function BannerPreview({ banner, compact = false }: { banner: Banner; compact?: boolean }) {
  const theme = THEME_INFO[banner.theme] ?? THEME_INFO.default;
  const tint = banner.customColor && HEX.test(banner.customColor) ? banner.customColor : null;
  const dark = tint ? isDark(tint) : theme.dark;
  const base = tint ?? theme.swatch;
  return (
    <div className={`ax-preview ${compact ? "is-compact" : ""} ${dark ? "is-dark" : "is-light"}`} style={{ background: base }}>
      <img src={imgSrc(banner.image)} alt="" />
      <div className="ax-preview-fade" style={{ background: `linear-gradient(90deg, ${base} 0%, ${base}e6 38%, ${base}55 70%, transparent 100%)` }} />
      <div className="ax-preview-copy">
        {banner.kicker && <span className="ax-preview-kicker">{banner.kicker}</span>}
        <strong>
          {banner.title.split("\n").map((l, i) => (
            <span key={i}>{l} </span>
          ))}
          {banner.highlight && <em>{banner.highlight}</em>}
        </strong>
        {!compact && banner.subtitle && <span className="ax-preview-sub">{banner.subtitle}</span>}
        <span className="ax-preview-btn">{banner.ctaLabel}</span>
      </div>
    </div>
  );
}

function BannerEditor({ banner, themes, onClose, onSaved }: { banner: Banner; themes: string[]; onClose: () => void; onSaved: (b: Banner) => void }) {
  const [form, setForm] = useState<Banner>(banner);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [hexDraft, setHexDraft] = useState(banner.customColor ?? "");
  const isNew = !banner.id;
  const p = banner.placement;

  const set = <K extends keyof Banner>(key: K, value: Banner[K]) => setForm((f) => ({ ...f, [key]: value }));

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [onClose]);

  const save = async () => {
    setError("");
    if (!form.title.trim()) return setError("Add a title.");
    if (!form.ctaLabel.trim() || !form.ctaHref.trim()) return setError("Add the button text and where it goes.");
    if (!form.ctaHref.startsWith("/")) return setError("The button link must start with / (a page on this site), e.g. /shop");
    if (hexDraft && !HEX.test(hexDraft)) return setError("Custom colour must look like #1E3A5F.");
    setSaving(true);
    const body = JSON.stringify({ ...form, customColor: hexDraft || null });
    const res = isNew
      ? await adminFetch("/api/admin/site/banners", { method: "POST", body })
      : await adminFetch(`/api/admin/site/banners/${encodeURIComponent(banner.id)}`, { method: "PUT", body });
    const json = await res.json().catch(() => null);
    setSaving(false);
    if (!res.ok || !json?.success) return setError(json?.message || "Couldn't save. Try again.");
    toast.success(isNew ? "Banner added" : "Banner saved");
    onSaved(json.data);
  };

  const previewBanner = { ...form, customColor: HEX.test(hexDraft) ? hexDraft : null };

  return (
    <div className="ax-drawer-scrim" onClick={onClose}>
      <aside className="ax-drawer" role="dialog" aria-modal="true" aria-label={isNew ? "Add banner" : "Edit banner"} onClick={(e) => e.stopPropagation()}>
        <header className="ax-drawer-head">
          <div>
            <span>{PLACEMENT_INFO[p].title}</span>
            <h2>{isNew ? "Add promo banner" : "Edit banner"}</h2>
          </div>
          <button type="button" className="ax-icon-btn" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </header>

        <div className="ax-drawer-body">
          <BannerPreview banner={previewBanner} />

          <fieldset className="ax-fieldset">
            <legend>Text</legend>
            {p === "promo" && <Field label="Small label above the title" hint="E.g. Premium, New, Sale" value={form.kicker ?? ""} onChange={(v) => set("kicker", v || null)} />}
            <Field
              label="Title"
              value={form.title}
              onChange={(v) => set("title", v)}
              multiline={p === "hero"}
              hint={p === "hero" ? "Press Enter to choose where the line breaks" : undefined}
            />
            {p !== "promo" && <Field label="Gold highlighted words" hint="Shown in gold italics after the title, e.g. excellence." value={form.highlight ?? ""} onChange={(v) => set("highlight", v || null)} />}
            <Field label={p === "promo" ? "Line under the title" : "Description"} value={form.subtitle ?? ""} onChange={(v) => set("subtitle", v || null)} optional />
          </fieldset>

          <fieldset className="ax-fieldset">
            <legend>Button</legend>
            <div className="ax-row">
              <Field label="Button text" value={form.ctaLabel} onChange={(v) => set("ctaLabel", v)} />
              <Field label="Opens page" hint="E.g. /shop or /shop?category=Cues" value={form.ctaHref} onChange={(v) => set("ctaHref", v)} />
            </div>
            {p === "hero" && (
              <div className="ax-row">
                <Field label="Second button text" optional value={form.cta2Label ?? ""} onChange={(v) => set("cta2Label", v || null)} />
                <Field label="Second button page" optional value={form.cta2Href ?? ""} onChange={(v) => set("cta2Href", v || null)} />
              </div>
            )}
          </fieldset>

          <fieldset className="ax-fieldset">
            <legend>Picture</legend>
            <div className="ax-image-picks" role="radiogroup" aria-label="Choose a picture">
              {IMAGE_CHOICES.map((src) => (
                <button type="button" key={src} role="radio" aria-checked={form.image === src} className={`ax-image-pick ${form.image === src ? "is-selected" : ""}`} onClick={() => set("image", src)}>
                  <img src={imgSrc(src)} alt="" />
                </button>
              ))}
            </div>
            <Field label="Or paste a picture link" hint="A page path like /images/… or an https:// link" value={form.image} onChange={(v) => set("image", v)} icon={<ImageSquare size={17} />} />
            <Field label="Picture description" hint="Read out by screen readers" optional value={form.imageAlt ?? ""} onChange={(v) => set("imageAlt", v || null)} />
          </fieldset>

          <fieldset className="ax-fieldset">
            <legend>Colours</legend>
            {themes.length > 1 && (
              <div className="ax-field">
                <span className="ax-label">Colour theme</span>
                <SelectField
                  ariaLabel="Colour theme"
                  value={form.theme}
                  onChange={(v) => set("theme", v)}
                  options={themes.map((t) => ({ value: t, label: THEME_INFO[t]?.label ?? t }))}
                />
              </div>
            )}
            <div className="ax-field">
              <span className="ax-label">
                Custom colour <span className="ax-optional">(optional)</span>
              </span>
              <div className="ax-color-row">
                <input
                  type="color"
                  className="ax-color-input"
                  value={HEX.test(hexDraft) ? hexDraft : THEME_INFO[form.theme]?.swatch ?? "#0f3323"}
                  onChange={(e) => setHexDraft(e.target.value)}
                  aria-label="Pick a custom colour"
                />
                <input
                  className="ax-input ax-hex"
                  value={hexDraft}
                  placeholder="#1E3A5F"
                  maxLength={7}
                  onChange={(e) => setHexDraft(e.target.value.trim())}
                  aria-label="Custom colour code"
                />
                {hexDraft && (
                  <button type="button" className="ax-btn ax-btn-soft" onClick={() => setHexDraft("")}>
                    <ArrowCounterClockwise size={16} /> Use theme colour
                  </button>
                )}
              </div>
              <span className="ax-hint">Replaces the banner's background colour. Text switches to white or dark automatically so it stays readable.</span>
            </div>
          </fieldset>

          <label className="ax-switch-row">
            <span>
              <strong>Show on the website</strong>
              <span>Turn off to hide this banner without deleting it.</span>
            </span>
            <Switch checked={form.isActive} onChange={(v) => set("isActive", v)} label="Show on the website" />
          </label>

          {error && <p className="ax-error" role="alert">{error}</p>}
        </div>

        <footer className="ax-drawer-foot">
          <button type="button" className="ax-btn ax-btn-ghost" onClick={onClose}>Cancel</button>
          <button type="button" className="ax-btn ax-btn-primary" onClick={save} disabled={saving}>
            {saving && <CircleNotch size={16} className="ax-spin" />} {isNew ? "Add banner" : "Save changes"}
          </button>
        </footer>
      </aside>
    </div>
  );
}

/* ---------------- Homepage layout ---------------- */

export function HomepageLayoutPage() {
  const { data, error, reload } = useSiteData();
  const [items, setItems] = useState<LayoutItem[]>([]);
  const [saved, setSaved] = useState<LayoutItem[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (data) {
      setItems(data.layout);
      setSaved(data.layout);
    }
  }, [data]);

  const labels = useMemo(() => Object.fromEntries((data?.sections ?? []).map((s) => [s.key, s.label])), [data]);
  const dirty = JSON.stringify(items) !== JSON.stringify(saved);

  const move = (i: number, dir: -1 | 1) =>
    setItems((list) => {
      const j = i + dir;
      if (j < 0 || j >= list.length) return list;
      const next = [...list];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  const save = async () => {
    setSaving(true);
    const res = await adminFetch("/api/admin/site/layout", { method: "PUT", body: JSON.stringify({ layout: items }) });
    const json = await res.json().catch(() => null);
    setSaving(false);
    if (!res.ok || !json?.success) return toast.error(json?.message || "Couldn't save the layout");
    setSaved(json.data.layout);
    setItems(json.data.layout);
    toast.success("Homepage layout saved");
  };

  if (error) return <ErrorCard message={error} onRetry={reload} />;
  if (!data) return <LoadingCard />;

  const shown = items.filter((i) => i.visible).length;

  return (
    <div className="ax-page">
      <PageHeader
        title="Homepage layout"
        subtitle="Choose the order of the homepage sections and which ones to show. Content inside each section stays the same."
        actions={
          <>
            <button type="button" className="ax-btn ax-btn-ghost" onClick={() => setItems((data.sections ?? []).map((s) => ({ key: s.key, visible: true })))}>
              <ArrowCounterClockwise size={16} /> Reset to default
            </button>
            <button type="button" className="ax-btn ax-btn-primary" onClick={save} disabled={!dirty || saving}>
              {saving && <CircleNotch size={16} className="ax-spin" />} Save layout
            </button>
          </>
        }
      />

      <section className="ax-card">
        <header className="ax-card-head">
          <div>
            <h2>Sections, top to bottom</h2>
            <p>{shown} of {items.length} sections showing{dirty ? " · unsaved changes" : ""}</p>
          </div>
        </header>
        <ol className="ax-layout-list">
          {items.map((item, i) => (
            <li key={item.key} className={`ax-layout-row ${item.visible ? "" : "is-hidden"}`}>
              <span className="ax-layout-num">{i + 1}</span>
              <span className="ax-layout-name">
                <strong>{labels[item.key] ?? item.key}</strong>
                {!item.visible && <span>Hidden from the homepage</span>}
              </span>
              <span className="ax-layout-actions">
                <button type="button" className="ax-icon-btn" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${labels[item.key]} up`}>
                  <ArrowUp size={18} />
                </button>
                <button type="button" className="ax-icon-btn" onClick={() => move(i, 1)} disabled={i === items.length - 1} aria-label={`Move ${labels[item.key]} down`}>
                  <ArrowDown size={18} />
                </button>
                <Switch
                  checked={item.visible}
                  onChange={(v) => setItems((list) => list.map((x) => (x.key === item.key ? { ...x, visible: v } : x)))}
                  label={`Show ${labels[item.key]}`}
                />
              </span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

/* ---------------- Small building blocks ---------------- */

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: React.ReactNode }) {
  return (
    <div className="ax-page-head">
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actions && <div className="ax-page-actions">{actions}</div>}
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  hint,
  optional,
  multiline,
  icon,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  hint?: string;
  optional?: boolean;
  multiline?: boolean;
  icon?: React.ReactNode;
}) {
  return (
    <label className="ax-field">
      <span className="ax-label">
        {label} {optional && <span className="ax-optional">(optional)</span>}
      </span>
      {multiline ? (
        <textarea className="ax-input" rows={2} value={value} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <span className={`ax-input-wrap ${icon ? "has-icon" : ""}`}>
          {icon}
          <input className="ax-input" value={value} onChange={(e) => onChange(e.target.value)} />
        </span>
      )}
      {hint && <span className="ax-hint">{hint}</span>}
    </label>
  );
}

function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} className={`ax-switch ${checked ? "is-on" : ""}`} onClick={() => onChange(!checked)}>
      <span />
    </button>
  );
}

function LoadingCard() {
  return (
    <div className="ax-page">
      <div className="ax-sk-header">
        <Sk w={200} h={26} />
        <Sk w={320} h={13} />
      </div>
      <FormSkeleton />
    </div>
  );
}

function ErrorCard({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="ax-page">
      <div className="ax-card ax-state">
        <p>{message}</p>
        <button type="button" className="ax-btn ax-btn-primary" onClick={onRetry}>Try again</button>
      </div>
    </div>
  );
}
