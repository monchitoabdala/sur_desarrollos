"use client";

import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, Search, SlidersHorizontal, X } from "lucide-react";
import {
  notifyHoverOpen,
  useHoverCloseOnOtherOpen,
} from "./hover-coordinator";

export type ToolbarActionVariant = "default" | "primary" | "danger";

export interface ToolbarActionItem {
  label: string;
  icon?: React.ReactNode;
  onClick?: () => void;
  href?: string;
  variant?: ToolbarActionVariant;
  separated?: boolean;
  disabled?: boolean;
}

export interface ToolbarActionsButtonProps {
  items: ToolbarActionItem[];
  label?: string;
  className?: string;
}

const TOOLBAR_ACTION_VARIANTS: Record<ToolbarActionVariant, string> = {
  default: "text-[#475467] hover:bg-[#f9fafb] hover:text-[#101828]",
  primary: "font-medium text-[#465fff] hover:bg-[#ecf3ff]",
  danger: "text-[#d92d20] hover:bg-[#fef3f2] hover:text-[#b42318]",
};

const TOOLBAR_ICON_VARIANTS: Record<ToolbarActionVariant, string> = {
  default: "text-[#667085]",
  primary: "text-[#465fff]",
  danger: "text-[#d92d20]",
};

const HOVER_CLOSE_DELAY_MS = 150;
const INACTIVE_FILTER_VALUES = new Set(["", "all", "Todas", "Todos"]);

function isFilterValueActive(value: string): boolean {
  return !INACTIVE_FILTER_VALUES.has(value);
}

/**
 * Manages open/close state for hover- and click-triggered dropdowns/popovers
 * with a short close grace timer, outside-click dismissal, and Escape key support.
 */
function useHoverDropdown() {
  const instanceId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [open, setOpen] = useState(false);

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const openNow = useCallback(() => {
    clearCloseTimer();
    notifyHoverOpen(instanceId);
    setOpen(true);
  }, [clearCloseTimer, instanceId]);

  const closeNow = useCallback(() => {
    clearCloseTimer();
    setOpen(false);
  }, [clearCloseTimer]);

  const closeDelayed = useCallback(() => {
    clearCloseTimer();
    closeTimerRef.current = setTimeout(() => {
      setOpen(false);
    }, HOVER_CLOSE_DELAY_MS);
  }, [clearCloseTimer]);

  const toggle = useCallback(() => {
    if (open) {
      closeNow();
    } else {
      openNow();
    }
  }, [open, closeNow, openNow]);

  useHoverCloseOnOtherOpen(instanceId, closeNow);

  useEffect(() => {
    return () => clearCloseTimer();
  }, [clearCloseTimer]);

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        closeNow();
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeNow();
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, closeNow]);

  return {
    containerRef,
    open,
    openNow,
    closeNow,
    closeDelayed,
    toggle,
  };
}

export function ToolbarActionsButton({
  items,
  label = "Acciones",
  className = "",
}: ToolbarActionsButtonProps) {
  const { containerRef, open, openNow, closeNow, closeDelayed, toggle } =
    useHoverDropdown();

  if (items.length === 0) return null;

  return (
    <div
      ref={containerRef}
      className={`relative ${className}`}
      onMouseEnter={openNow}
      onMouseLeave={closeDelayed}
    >
      <button
        type="button"
        onClick={toggle}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex h-9 items-center gap-1.5 rounded-lg border border-[#e4e7ec] bg-white px-3 text-xs font-medium text-[#344054] transition-colors hover:bg-[#f9fafb] hover:text-[#101828] focus:outline-none"
      >
        <span>{label}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-[#667085] transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-1.5 min-w-[210px] rounded-xl border border-[#e4e7ec] bg-white p-1.5 shadow-theme-lg"
        >
          {items.map((item, idx) => {
            const variant: ToolbarActionVariant = item.variant ?? "default";
            const showDivider =
              idx > 0 && (variant === "primary" || Boolean(item.separated));
            const itemClasses = `flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors ${
              item.disabled
                ? "cursor-not-allowed text-[#98a2b3] opacity-60"
                : TOOLBAR_ACTION_VARIANTS[variant]
            }`;

            const content = (
              <>
                {item.icon && (
                  <span
                    className={`shrink-0 ${
                      item.disabled
                        ? "text-[#98a2b3]"
                        : TOOLBAR_ICON_VARIANTS[variant]
                    }`}
                  >
                    {item.icon}
                  </span>
                )}
                <span className="truncate">{item.label}</span>
              </>
            );

            let actionElement: React.ReactNode;
            if (item.href && !item.disabled) {
              const isExternal =
                item.href.startsWith("http://") ||
                item.href.startsWith("https://");
              if (isExternal) {
                actionElement = (
                  <a
                    role="menuitem"
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={closeNow}
                    className={itemClasses}
                  >
                    {content}
                  </a>
                );
              } else {
                actionElement = (
                  <Link
                    role="menuitem"
                    href={item.href}
                    onClick={closeNow}
                    className={itemClasses}
                  >
                    {content}
                  </Link>
                );
              }
            } else {
              actionElement = (
                <button
                  role="menuitem"
                  type="button"
                  disabled={item.disabled}
                  onClick={() => {
                    if (item.disabled) return;
                    closeNow();
                    item.onClick?.();
                  }}
                  className={itemClasses}
                >
                  {content}
                </button>
              );
            }

            return (
              <React.Fragment key={`${item.label}-${idx}`}>
                {showDivider && (
                  <div
                    role="separator"
                    className="my-1 border-t border-[#e4e7ec]"
                  />
                )}
                {actionElement}
              </React.Fragment>
            );
          })}
        </div>
      )}
    </div>
  );
}

export interface FilterBarTab {
  key: string;
  label: string;
  count?: number;
}

export interface FilterBarSelectOption {
  value: string;
  label: string;
}

export interface FilterBarSelectConfig {
  key: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: FilterBarSelectOption[];
  allLabel?: string;
}

export interface FilterBarProps {
  tabs?: FilterBarTab[];
  activeTab?: string;
  onTabChange?: (key: string) => void;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  searchAutoFocus?: boolean;
  filters?: FilterBarSelectConfig[];
  filtersContent?: React.ReactNode;
  activeFiltersCount?: number;
  onClearFilters?: () => void;
  toolbarActions?: ToolbarActionItem[];
  toolbarActionsLabel?: string;
  actions?: React.ReactNode;
  className?: string;
}

export function FilterBar({
  tabs = [],
  activeTab,
  onTabChange,
  searchValue = "",
  onSearchChange,
  searchPlaceholder = "Buscar...",
  searchAutoFocus = true,
  filters = [],
  filtersContent,
  activeFiltersCount,
  onClearFilters,
  toolbarActions = [],
  toolbarActionsLabel = "Acciones",
  actions,
  className = "",
}: FilterBarProps) {
  const searchRef = useRef<HTMLInputElement>(null);
  const {
    containerRef: filtersRef,
    open: filtersOpen,
    openNow: openFiltersNow,
    closeNow: closeFiltersNow,
    closeDelayed: closeFiltersDelayed,
    toggle: toggleFilters,
  } = useHoverDropdown();

  useEffect(() => {
    if (searchAutoFocus && onSearchChange) {
      searchRef.current?.focus();
    }
    // Focus search input once on mount when entering the view
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const computedActiveCount =
    typeof activeFiltersCount === "number"
      ? activeFiltersCount
      : filters.filter((f) => isFilterValueActive(f.value)).length;

  const hasDropdownFilters = Boolean(filtersContent) || filters.length > 0;

  return (
    <div
      className={`flex flex-col gap-2 rounded-xl border border-[#e4e7ec] bg-white px-3 py-2.5 lg:flex-row lg:items-center lg:justify-between ${className}`}
    >
      {/* Left: Horizontal status/category tabs */}
      {tabs.length > 0 ? (
        <div className="no-scrollbar flex items-center gap-1 overflow-x-auto overflow-y-hidden">
          {tabs.map((tab) => {
            const isActive = tab.key === activeTab;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => onTabChange?.(tab.key)}
                className={`flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors focus:outline-none ${
                  isActive
                    ? "bg-[#ecf3ff] text-[#465fff]"
                    : "bg-transparent text-[#667085] hover:bg-[#f9fafb] hover:text-[#101828]"
                }`}
              >
                <span>{tab.label}</span>
                {typeof tab.count === "number" && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[11px] font-medium ${
                      isActive
                        ? "bg-[#dde9ff] text-[#465fff]"
                        : "bg-gray-100 text-[#667085]"
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      ) : (
        <div className="hidden lg:block" />
      )}

      {/* Right: Search + Filter Dropdown + Clear + Actions */}
      <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
        {onSearchChange && (
          <div className="relative w-full sm:w-72">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center">
              <Search className="h-4 w-4 text-[#667085]" />
            </span>
            <input
              ref={searchRef}
              type="text"
              value={searchValue}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={searchPlaceholder}
              className="h-9 w-full rounded-lg border border-[#e4e7ec] bg-white pr-8 pl-9 text-sm text-[#101828] transition-colors placeholder:text-[#667085] focus:border-[#465fff] focus:shadow-none focus:ring-1 focus:ring-[#465fff]/20 focus:outline-none"
            />
            {searchValue && (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                aria-label="Limpiar busqueda"
                className="absolute inset-y-0 right-2 flex items-center text-[#667085] hover:text-[#101828]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}

        {hasDropdownFilters && (
          <div
            ref={filtersRef}
            className="relative"
            onMouseEnter={openFiltersNow}
            onMouseLeave={closeFiltersDelayed}
          >
            <button
              type="button"
              onClick={toggleFilters}
              aria-expanded={filtersOpen}
              className="flex h-9 items-center gap-1.5 rounded-lg border border-[#e4e7ec] bg-white px-3 text-xs font-medium text-[#344054] transition-colors hover:bg-[#f9fafb]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#667085]" />
              <span>Filtros</span>
              {computedActiveCount > 0 && (
                <span className="rounded bg-[#465fff] px-1.5 py-0.5 text-[11px] font-medium text-white">
                  {computedActiveCount}
                </span>
              )}
              <ChevronDown
                className={`h-3.5 w-3.5 text-[#667085] transition-transform ${
                  filtersOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {filtersOpen && (
              <div className="absolute right-0 z-30 mt-1.5 min-w-[260px] rounded-xl border border-[#e4e7ec] bg-white p-3.5 shadow-theme-md">
                <div className="mb-3 flex items-center justify-between border-b border-[#e4e7ec] pb-2">
                  <span className="text-xs font-semibold text-[#101828]">
                    Filtros
                  </span>
                  <button
                    type="button"
                    onClick={closeFiltersNow}
                    aria-label="Cerrar filtros"
                    className="rounded p-0.5 text-[#667085] transition-colors hover:bg-[#f9fafb] hover:text-[#101828]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                {filters.length > 0 && (
                  <div className="space-y-3">
                    {filters.map((filter) => {
                      const isActive = isFilterValueActive(filter.value);
                      return (
                        <div key={filter.key}>
                          <label className="mb-1 block text-xs font-medium text-[#667085]">
                            {filter.label}
                          </label>
                          <div className="relative">
                            <select
                              value={filter.value}
                              onChange={(e) => filter.onChange(e.target.value)}
                              className={`w-full appearance-none rounded-lg border py-2 pr-8 pl-3 text-sm text-[#101828] transition-colors focus:border-[#465fff] focus:outline-none ${
                                isActive
                                  ? "border-[#465fff] bg-[#ecf3ff]/50"
                                  : "border-[#e4e7ec] bg-white"
                              }`}
                            >
                              <option value="">
                                {filter.allLabel ?? "Todos"}
                              </option>
                              {filter.options.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                            {isActive ? (
                              <button
                                type="button"
                                onClick={() => filter.onChange("")}
                                aria-label={`Limpiar filtro ${filter.label}`}
                                className="absolute inset-y-0 right-2 flex items-center px-1 text-[#667085] transition-colors hover:text-[#101828]"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            ) : (
                              <span className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-[#667085]">
                                <ChevronDown className="h-3.5 w-3.5" />
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {filtersContent}

                {computedActiveCount > 0 && onClearFilters && (
                  <div className="mt-3 flex justify-end border-t border-[#e4e7ec] pt-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        onClearFilters();
                      }}
                      className="text-xs font-medium text-[#465fff] transition-colors hover:text-[#3641f5]"
                    >
                      Limpiar filtros
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {toolbarActions.length > 0 && (
          <ToolbarActionsButton
            items={toolbarActions}
            label={toolbarActionsLabel}
          />
        )}

        {actions}
      </div>
    </div>
  );
}
