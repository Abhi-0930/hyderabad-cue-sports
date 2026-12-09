"use client";

import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { Trash } from "@phosphor-icons/react";

/* =========================================================
   Confirm dialog (replaces the browser's alert/confirm).
   Centred card on desktop, bottom sheet on phones. Esc, the backdrop
   and Cancel all close it; focus starts on Cancel so Enter is safe.
   ========================================================= */

type Props = {
  open: boolean;
  title: string;
  message: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Optional product photo shown beside the message */
  image?: string;
  tone?: "danger" | "default";
  onConfirm: () => void;
  onCancel: () => void;
};

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  image,
  tone = "danger",
  onConfirm,
  onCancel,
}: Props) {
  const titleId = useId();
  const textId = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const t = window.setTimeout(() => cancelRef.current?.focus(), 30);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
      window.clearTimeout(t);
    };
  }, [open, onCancel]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div className="cd-overlay" onClick={onCancel}>
      <div
        className="cd-card"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={textId}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="cd-body">
          {image ? (
            <img className="cd-image" src={image} alt="" />
          ) : (
            <span className={`cd-icon ${tone}`} aria-hidden="true"><Trash size={22} /></span>
          )}
          <div className="cd-text">
            <h2 id={titleId}>{title}</h2>
            <p id={textId}>{message}</p>
          </div>
        </div>
        <div className="cd-actions">
          <button ref={cancelRef} type="button" className="cd-btn cd-btn-ghost" onClick={onCancel}>
            {cancelLabel}
          </button>
          <button type="button" className={`cd-btn cd-btn-${tone}`} onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
