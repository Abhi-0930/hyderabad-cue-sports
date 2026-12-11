"use client";

import { FormEvent, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { CheckCircle, CircleNotch, PhoneCall, X } from "@phosphor-icons/react";
import { apiFetch } from "@/lib/api";

/* "Request a call back" — saves an enquiry (/api/inquiries) that the team
   sees in the admin panel's Enquiries screen. */

export function CallbackButton({ className = "", interest }: { className?: string; interest?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        <PhoneCall size={18} /> Request a call back
      </button>
      {open && <CallbackDialog onClose={() => setOpen(false)} interest={interest} />}
    </>
  );
}

function CallbackDialog({ onClose, interest }: { onClose: () => void; interest?: string }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("Hyderabad");
  const [room, setRoom] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", esc);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", esc);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (name.trim().length < 2) return setError("Tell us your name.");
    if (!/^[6-9]\d{9}$/.test(phone)) return setError("Enter a valid 10-digit mobile number.");
    if (!city.trim()) return setError("Tell us your city.");
    setSending(true);
    try {
      const res = await apiFetch<{ success: boolean; message?: string }>("/api/inquiries", {
        method: "POST",
        body: JSON.stringify({
          fullName: name.trim(),
          phone,
          city: city.trim(),
          roomDimensions: room.trim() || undefined,
          productInterest: interest,
          message: message.trim() || undefined,
        }),
      });
      if (!res.ok || !res.data.success) return setError(res.data.message || "Couldn't send. Please try again.");
      setDone(true);
    } catch {
      setError("Couldn't reach the server. Please try again, or message us on WhatsApp.");
    } finally {
      setSending(false);
    }
  };

  return createPortal(
    <div className="cb-overlay" onClick={onClose}>
      <div className="cb-card" role="dialog" aria-modal="true" aria-label="Request a call back" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="cb-close" onClick={onClose} aria-label="Close">
          <X size={20} />
        </button>
        {done ? (
          <div className="cb-done">
            <CheckCircle size={44} weight="fill" />
            <h2>Thanks, {name.split(" ")[0]}!</h2>
            <p>Our team will call you on {phone} soon to help you choose the right table.</p>
            <button type="button" className="cb-submit" onClick={onClose}>Done</button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate>
            <h2>Request a call back</h2>
            <p className="cb-sub">Tell us a little about your room and we'll call you with the right table, cloth and lighting. Free, no obligation.</p>
            <label className="cb-field">
              <span>Your name</span>
              <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
            </label>
            <label className="cb-field">
              <span>Mobile number</span>
              <span className="cb-prefix">
                <span>+91</span>
                <input value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))} inputMode="numeric" autoComplete="tel-national" />
              </span>
            </label>
            <div className="cb-row">
              <label className="cb-field">
                <span>City</span>
                <input value={city} onChange={(e) => setCity(e.target.value)} autoComplete="address-level2" />
              </label>
              <label className="cb-field">
                <span>Room size <em>(optional)</em></span>
                <input value={room} onChange={(e) => setRoom(e.target.value)} placeholder="E.g. 22 × 16 ft" />
              </label>
            </div>
            <label className="cb-field">
              <span>Anything else? <em>(optional)</em></span>
              <textarea rows={3} value={message} onChange={(e) => setMessage(e.target.value)} />
            </label>
            {error && <p className="cb-error" role="alert">{error}</p>}
            <button type="submit" className="cb-submit" disabled={sending}>
              {sending && <CircleNotch size={18} className="cb-spin" />} Request call back
            </button>
          </form>
        )}
      </div>
    </div>,
    document.body
  );
}
