"use client";

import React from "react";
import { AlertCircle, CheckCircle2, X } from "lucide-react";

export type FloatingToastVariant = "success" | "error";

export interface FloatingToastProps {
  message: string | null;
  variant?: FloatingToastVariant;
  onClose?: () => void;
}

export function FloatingToast({
  message,
  variant = "success",
  onClose,
}: FloatingToastProps) {
  const isVisible = Boolean(message);
  const isError = variant === "error";

  return (
    <div
      role={isError ? "alert" : "status"}
      aria-live={isError ? "assertive" : "polite"}
      aria-hidden={!isVisible}
      className={`fixed top-20 right-6 z-50 max-w-sm transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        isVisible
          ? "translate-y-0 opacity-100"
          : "pointer-events-none -translate-y-2 opacity-0"
      }`}
    >
      <div
        className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-xs font-medium shadow-xl backdrop-blur-sm ${
          isError
            ? "border-rose-200 bg-white/95 text-rose-800"
            : "border-emerald-200 bg-white/95 text-[#101828]"
        }`}
      >
        {isError ? (
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
        ) : (
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
        )}
        <span className="flex-1">{message}</span>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar notificacion"
            className="ml-1 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-current/60 transition-colors hover:bg-black/5 hover:text-current focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#101828]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
