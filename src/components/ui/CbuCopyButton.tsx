"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";

export interface CbuCopyButtonProps {
  cbu: string;
  textClassName?: string;
  className?: string;
}

/**
 * Clickable CBU display that copies the value to the clipboard and swaps
 * the copy icon in-place to a green check icon for 1.5 seconds.
 */
export function CbuCopyButton({
  cbu,
  textClassName = "text-xs text-[#101828]",
  className = "",
}: CbuCopyButtonProps) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleCopy = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(cbu).catch(() => {});
    }
    setCopied(true);
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }
    timerRef.current = setTimeout(() => {
      setCopied(false);
      timerRef.current = null;
    }, 1500);
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={copied ? "CBU copiado" : "Copiar CBU"}
      aria-label={`Copiar CBU ${cbu}`}
      className={`group -mx-1 inline-flex items-center gap-1.5 rounded-md px-1 py-0.5 text-left transition-colors hover:bg-[#f2f4f7] focus:outline-none ${className}`}
    >
      <span className={`font-mono ${textClassName}`}>{cbu}</span>
      {copied ? (
        <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600 opacity-100" />
      ) : (
        <Copy className="h-3.5 w-3.5 shrink-0 text-[#667085] opacity-0 transition-opacity group-hover:text-[#465fff] group-hover:opacity-100" />
      )}
    </button>
  );
}
