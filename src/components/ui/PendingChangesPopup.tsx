"use client";

import React from "react";
import { ActionButton } from "./ActionButton";

export interface PendingChangesPopupProps {
  visible: boolean;
  onDiscard: () => void;
  onSave: () => void;
  discardLabel?: string;
  saveLabel?: string;
  ariaLabel?: string;
  leadingContent?: React.ReactNode;
}

export function PendingChangesPopup({
  visible,
  onDiscard,
  onSave,
  discardLabel = "Descartar",
  saveLabel = "Guardar",
  ariaLabel = "Cambios pendientes",
  leadingContent,
}: PendingChangesPopupProps) {
  return (
    <div
      role="region"
      aria-label={ariaLabel}
      aria-hidden={!visible}
      className={`fixed bottom-6 left-1/2 z-50 -translate-x-1/2 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        visible
          ? "translate-y-0 scale-100 opacity-100"
          : "pointer-events-none translate-y-4 scale-95 opacity-0"
      }`}
    >
      <div className="flex items-center gap-1.5 rounded-xl border border-[#e4e7ec] bg-white/95 p-1.5 shadow-xl backdrop-blur-sm">
        {leadingContent}
        <button
          type="button"
          tabIndex={visible ? 0 : -1}
          onClick={onDiscard}
          className="rounded-lg px-3 py-1.5 text-xs font-medium text-[#667085] transition-colors hover:bg-[#f2f4f7] hover:text-[#101828]"
        >
          {discardLabel}
        </button>
        <ActionButton
          variant="primary"
          size="sm"
          tabIndex={visible ? 0 : -1}
          onClick={onSave}
        >
          {saveLabel}
        </ActionButton>
      </div>
    </div>
  );
}
