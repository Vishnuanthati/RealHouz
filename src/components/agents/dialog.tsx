'use client';
import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

export function PartnerDialog({
  title,
  subtitle,
  children,
  onClose,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [closing, setClosing] = useState(false);
  useEffect(() => {
    const dialog = ref.current!;
    const focus = document.activeElement as HTMLElement | null;
    const previous = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = 'hidden';
    return () => {
      dialog.close();
      document.body.style.overflow = previous;
      focus?.focus({ preventScroll: true });
    };
  }, []);
  useEffect(() => {
    if (!closing) return;
    const timer = setTimeout(onClose, 150);
    return () => clearTimeout(timer);
  }, [closing, onClose]);
  return (
    <dialog
      ref={ref}
      className="rh-dialog"
      data-closing={closing}
      aria-labelledby="partner-dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        setClosing(true);
      }}
      onClick={(e) => {
        if (e.target === ref.current) setClosing(true);
      }}
    >
      <div className="rh-dialog-inner">
        <div className="rh-dialog-heading">
          <h2 id="partner-dialog-title">{title}</h2>
          <button
            type="button"
            className="rh-icon"
            aria-label="Close dialog"
            onClick={() => setClosing(true)}
          >
            <X size={18} />
          </button>
        </div>
        {subtitle && <p className="rh-muted">{subtitle}</p>}
        {children}
      </div>
    </dialog>
  );
}
export function Field({
  label,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="rh-field">
      {label}
      <input required {...props} />
    </label>
  );
}
export async function jsonRequest<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { cache: 'no-store', ...init });
  const data = await response.json().catch(() => null);
  if (!response.ok || data === null)
    throw new Error(data?.error || 'Unable to complete this request. Please try again.');
  return data;
}
