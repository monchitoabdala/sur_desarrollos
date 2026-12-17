"use client";

import React, {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { MoreVertical } from "lucide-react";
import {
  notifyHoverOpen,
  useHoverCloseOnOtherOpen,
} from "./hover-coordinator";

export type RowActionVariant = "default" | "primary" | "danger";

export interface RowActionItem {
  label: string;
  icon?: React.ReactNode;
  onClick?: () => void;
  href?: string;
  variant?: RowActionVariant;
  disabled?: boolean;
  section?: string;
  dividerBefore?: boolean;
}

export interface RowActionsMenuProps {
  items: RowActionItem[];
  ariaLabel?: string;
  align?: "left" | "right";
  className?: string;
}

interface MenuPosition {
  top: number;
  left: number;
  openUpward: boolean;
}

const VARIANT_CLASSES: Record<RowActionVariant, string> = {
  default: "text-[#344054] hover:bg-[#f9fafb] hover:text-[#101828]",
  primary: "font-medium text-[#465fff] hover:bg-[#ecf3ff] hover:text-[#3641f5]",
  danger: "text-[#d92d20] hover:bg-[#fef3f2] hover:text-[#b42318]",
};

const ICON_VARIANT_CLASSES: Record<RowActionVariant, string> = {
  default: "text-[#667085]",
  primary: "text-[#465fff]",
  danger: "text-[#d92d20]",
};

const MENU_MIN_WIDTH = 184;
const MENU_GAP = 6;
const VIEWPORT_MARGIN = 12;
const HOVER_CLOSE_DELAY_MS = 120;

function getCssZoom(): number {
  if (typeof window === "undefined") return 1;
  return parseFloat(window.getComputedStyle(document.documentElement).zoom || "1") || 1;
}

export function RowActionsMenu({
  items,
  ariaLabel = "Acciones de fila",
  align = "right",
  className = "",
}: RowActionsMenuProps) {
  const instanceId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<MenuPosition>({
    top: 0,
    left: 0,
    openUpward: false,
  });

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger || typeof window === "undefined") return;

    const zoom = getCssZoom();
    const rect = trigger.getBoundingClientRect();
    const triggerTop = rect.top / zoom;
    const triggerBottom = rect.bottom / zoom;
    const triggerLeft = rect.left / zoom;
    const triggerRight = rect.right / zoom;
    const viewportWidth = window.innerWidth / zoom;
    const viewportHeight = window.innerHeight / zoom;
    const margin = VIEWPORT_MARGIN / zoom;

    const menuWidth = menuRef.current?.offsetWidth ?? MENU_MIN_WIDTH;
    const estimatedHeight = Math.max(48, items.length * 36 + 14);
    const menuHeight = menuRef.current?.offsetHeight ?? estimatedHeight;

    const spaceBelow = viewportHeight - triggerBottom - margin;
    const spaceAbove = triggerTop - margin;
    const openUpward =
      spaceBelow < menuHeight + MENU_GAP && spaceAbove > spaceBelow;

    const rawTop = openUpward
      ? triggerTop - MENU_GAP
      : triggerBottom + MENU_GAP;
    const top = openUpward
      ? Math.min(viewportHeight - margin, Math.max(margin + menuHeight, rawTop))
      : Math.max(margin, Math.min(viewportHeight - margin - menuHeight, rawTop));

    const rawLeft = align === "right" ? triggerRight - menuWidth : triggerLeft;
    const maxLeft = Math.max(margin, viewportWidth - menuWidth - margin);
    const left = Math.min(Math.max(margin, rawLeft), maxLeft);

    setPosition((prev) => {
      if (
        prev.top === top &&
        prev.left === left &&
        prev.openUpward === openUpward
      ) {
        return prev;
      }
      return { top, left, openUpward };
    });
  }, [align, items.length]);

  useLayoutEffect(() => {
    if (!open || typeof window === "undefined") return;
    if (!menuRef.current) return;
    updatePosition();
  }, [open, updatePosition]);

  const openNow = useCallback(() => {
    clearCloseTimer();
    notifyHoverOpen(instanceId);
    updatePosition();
    setOpen(true);
  }, [clearCloseTimer, instanceId, updatePosition]);

  const closeDelayed = useCallback(() => {
    clearCloseTimer();
    closeTimerRef.current = setTimeout(() => {
      setOpen(false);
    }, HOVER_CLOSE_DELAY_MS);
  }, [clearCloseTimer]);

  const closeImmediate = useCallback(() => {
    clearCloseTimer();
    setOpen(false);
  }, [clearCloseTimer]);

  useHoverCloseOnOtherOpen(instanceId, closeImmediate);

  useEffect(() => {
    return () => {
      clearCloseTimer();
    };
  }, [clearCloseTimer]);

  useEffect(() => {
    if (!open) return;

    const handleMouseDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      closeImmediate();
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeImmediate();
        triggerRef.current?.focus();
      }
    };

    const handleScrollOrResize = () => {
      updatePosition();
    };

    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", handleScrollOrResize, true);
    window.addEventListener("resize", handleScrollOrResize);

    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", handleScrollOrResize, true);
      window.removeEventListener("resize", handleScrollOrResize);
    };
  }, [open, closeImmediate, updatePosition]);

  if (items.length === 0) return null;

  return (
    <div
      className={`relative inline-flex ${className}`}
      onMouseEnter={openNow}
      onMouseLeave={closeDelayed}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          if (open) {
            closeImmediate();
          } else {
            openNow();
          }
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            e.stopPropagation();
            if (open) {
              closeImmediate();
            } else {
              openNow();
            }
          }
        }}
        className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors focus:outline-none ${
          open
            ? "border-[#d0d5dd] bg-[#f9fafb] text-[#101828]"
            : "border-[#e4e7ec] bg-white text-[#667085] hover:bg-[#f9fafb] hover:text-[#101828]"
        }`}
      >
        <MoreVertical className="h-4 w-4" />
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            onMouseEnter={clearCloseTimer}
            onMouseLeave={closeDelayed}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: "fixed",
              top: position.top,
              left: position.left,
              minWidth: MENU_MIN_WIDTH,
              transform: position.openUpward ? "translateY(-100%)" : undefined,
            }}
            className="z-50 rounded-xl border border-[#e4e7ec] bg-white py-1.5 shadow-theme-lg"
          >
            {items.map((item, idx) => {
              const prevSection = idx > 0 ? items[idx - 1]?.section : undefined;
              const showSectionHeader = Boolean(
                item.section && item.section !== prevSection,
              );
              const showDivider =
                idx > 0 &&
                (Boolean(item.dividerBefore) || item.section !== prevSection);

              const variant: RowActionVariant = item.variant ?? "default";
              const baseClasses = `flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs font-medium transition-colors ${
                item.disabled
                  ? "cursor-not-allowed text-[#98a2b3] opacity-60"
                  : VARIANT_CLASSES[variant]
              }`;

              const content = (
                <>
                  {item.icon && (
                    <span
                      className={`shrink-0 ${
                        item.disabled
                          ? "text-[#98a2b3]"
                          : ICON_VARIANT_CLASSES[variant]
                      }`}
                    >
                      {item.icon}
                    </span>
                  )}
                  <span className="truncate">{item.label}</span>
                </>
              );

              let actionNode: React.ReactNode;
              if (item.href && !item.disabled) {
                const isExternal =
                  item.href.startsWith("http://") ||
                  item.href.startsWith("https://");
                if (isExternal) {
                  actionNode = (
                    <a
                      role="menuitem"
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => closeImmediate()}
                      className={baseClasses}
                    >
                      {content}
                    </a>
                  );
                } else {
                  actionNode = (
                    <Link
                      role="menuitem"
                      href={item.href}
                      onClick={() => closeImmediate()}
                      className={baseClasses}
                    >
                      {content}
                    </Link>
                  );
                }
              } else {
                actionNode = (
                  <button
                    role="menuitem"
                    type="button"
                    disabled={item.disabled}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (item.disabled) return;
                      closeImmediate();
                      item.onClick?.();
                    }}
                    className={baseClasses}
                  >
                    {content}
                  </button>
                );
              }

              return (
                <React.Fragment key={`${item.label}-${idx}`}>
                  {showDivider && (
                    <div className="my-1 border-t border-[#f2f4f7]" />
                  )}
                  {showSectionHeader && (
                    <p className="px-3 pt-1.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[#98a2b3]">
                      {item.section}
                    </p>
                  )}
                  {actionNode}
                </React.Fragment>
              );
            })}
          </div>,
          document.body,
        )}
    </div>
  );
}
