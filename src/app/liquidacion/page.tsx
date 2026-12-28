"use client";

import React, {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  Building2,
  Check,
  ChevronDown,
  Clock,
  Download,
  ExternalLink,
  FileText,
  Mail,
  MoreVertical,
  Pencil,
  Trash2,
  User,
  UserPlus,
  Wallet,
  X,
} from "lucide-react";
import {
  calcularMontoGastoMes,
  gastoAplicaEnMes,
  getAlicuotaKey,
  useSurData,
} from "@/context/SurDataContext";
import { EstadoPagoInversor, InversorLiquidacion } from "@/data/sur-mock";
import {
  buildLiquidacionPdf,
  type GastoExtraPdfItem,
} from "@/lib/generateLiquidacionPdf";
import { buildLiquidacionEmail } from "@/lib/buildLiquidacionEmail";
import {
  computeEffectivePoolPct,
  computeTotalSubscribedUnits,
  computeUnitShareInPool,
  matchesUnidadCode,
  parseInvestorUnidadParts,
} from "@/lib/pool-calculations";
import {
  ActionButton,
  CbuCopyButton,
  DataTable,
  DataTableColumn,
  FilterBar,
  FloatingToast,
  FloatingToastVariant,
  PendingChangesPopup,
  QuickNotifyModal,
  QuickNotifyRecipient,
} from "@/components/ui";
import {
  notifyHoverOpen,
  useHoverCloseOnOtherOpen,
} from "@/components/ui/hover-coordinator";
import { ComprobanteModal } from "@/components/liquidacion/ComprobanteModal";

function formatArs(value: number): string {
  return `$${Math.round(value).toLocaleString("es-AR")}`;
}

function formatPct(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return Number.isInteger(rounded) ? `${rounded}` : `${rounded}`;
}

function extractUnidadCodes(
  unidadStr: string,
  knownCodes: Set<string>,
): string[] {
  const matches = unidadStr.toUpperCase().match(/\b\d+[A-Z]\b/g) ?? [];
  const unique: string[] = [];
  for (const code of matches) {
    if (knownCodes.size === 0 || knownCodes.has(code)) {
      if (!unique.includes(code)) unique.push(code);
    }
  }
  return unique;
}

function extractFractionPercent(unidadStr: string): number | null {
  const match = unidadStr.match(/(\d+(?:[.,]\d+)?)\s*%/);
  if (!match) return null;
  const parsed = Number(match[1].replace(",", "."));
  return Number.isFinite(parsed) ? parsed : null;
}

interface FloatingPosition {
  top: number;
  left: number;
  openUpward: boolean;
}

const POPOVER_GAP = 6;
const HOVER_CLOSE_DELAY_MS = 120;

function getCssZoom(): number {
  if (typeof window === "undefined") return 1;
  return (
    parseFloat(
      window.getComputedStyle(document.documentElement).zoom || "1",
    ) || 1
  );
}

function getInvestorGroupKey(inv: InversorLiquidacion): string {
  const cuit = (inv.cuit ?? "").trim().toLowerCase();
  if (cuit.length > 0) return `cuit:${cuit}`;
  const email = (inv.email ?? "").trim().toLowerCase();
  if (email.length > 0) return `email:${email}`;
  return `nombre:${(inv.nombre ?? "").trim().toLowerCase()}`;
}

interface GroupedInversorLiquidacion extends InversorLiquidacion {
  inversorIds: string[];
  entries: InversorLiquidacion[];
  unidades: string[];
}

interface EstadoQuickEditCellProps {
  row: GroupedInversorLiquidacion;
  onChangeEstado: (inversorIds: string[], estado: EstadoPagoInversor) => void;
}

function EstadoQuickEditCell({
  row,
  onChangeEstado,
}: EstadoQuickEditCellProps) {
  const instanceId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<FloatingPosition>({
    top: 0,
    left: 0,
    openUpward: false,
  });

  const close = useCallback(() => setOpen(false), []);
  useHoverCloseOnOtherOpen(instanceId, close);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger || typeof window === "undefined") return;
    const rect = trigger.getBoundingClientRect();
    const menuWidth = 168;
    const estimatedHeight = 92;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward =
      spaceBelow < estimatedHeight + POPOVER_GAP && rect.top > estimatedHeight;
    const top = openUpward ? rect.top - POPOVER_GAP : rect.bottom + POPOVER_GAP;
    const maxLeft = Math.max(8, window.innerWidth - menuWidth - 8);
    const left = Math.min(Math.max(8, rect.left), maxLeft);
    setPosition({ top, left, openUpward });
  }, []);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const handleReposition = () => updatePosition();

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", handleReposition, true);
    window.addEventListener("resize", handleReposition);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", handleReposition, true);
      window.removeEventListener("resize", handleReposition);
    };
  }, [open, updatePosition]);

  const isPagado = row.estadoPago === "Pagado";

  const handleToggle = () => {
    if (open) {
      setOpen(false);
      return;
    }
    notifyHoverOpen(instanceId);
    updatePosition();
    setOpen(true);
  };

  const handleSelect = (estado: EstadoPagoInversor) => {
    setOpen(false);
    if (estado !== row.estadoPago) {
      onChangeEstado(row.inversorIds, estado);
    }
  };

  return (
    <div className="space-y-0.5">
      <button
        ref={triggerRef}
        type="button"
        onClick={handleToggle}
        aria-haspopup="menu"
        aria-expanded={open}
        className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap transition-colors ${
          isPagado
            ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100/70"
            : "border-[#e4e7ec] bg-[#f9fafb] text-[#344054] hover:bg-[#f2f4f7]"
        }`}
      >
        <span>{isPagado ? "Transferido" : "Pendiente"}</span>
        <ChevronDown
          className={`h-3 w-3 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {isPagado && row.codigoTxn && (
        <p className="text-[11px] text-[#667085]">
          {row.codigoTxn} · {row.fechaPago}
        </p>
      )}

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            style={{
              position: "fixed",
              top: position.top,
              left: position.left,
              transform: position.openUpward ? "translateY(-100%)" : undefined,
              zIndex: 60,
              minWidth: 168,
            }}
            className="rounded-xl border border-[#e4e7ec] bg-white p-1.5 shadow-theme-lg"
          >
            {(
              [
                { value: "Pagado" as const, label: "Transferido" },
                { value: "Pendiente" as const, label: "Pendiente" },
              ] as const
            ).map((opt) => {
              const selected = row.estadoPago === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="menuitem"
                  onClick={() => handleSelect(opt.value)}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                    selected
                      ? "bg-[#ecf3ff] font-medium text-[#465fff]"
                      : "text-[#344054] hover:bg-[#f9fafb] hover:text-[#101828]"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        opt.value === "Pagado"
                          ? "bg-emerald-500"
                          : "bg-[#98a2b3]"
                      }`}
                    />
                    {opt.label}
                  </span>
                  {selected && <Check className="h-3.5 w-3.5 text-[#465fff]" />}
                </button>
              );
            })}
          </div>,
          document.body,
        )}
    </div>
  );
}

const ESTADO_LIQUIDACION_OPTIONS: {
  value: EstadoPagoInversor;
  label: string;
  dotClass: string;
}[] = [
  { value: "Pagado", label: "Transferido", dotClass: "bg-emerald-500" },
  { value: "Pendiente", label: "Pendiente", dotClass: "bg-[#98a2b3]" },
];

function EstadoHeaderAction({
  selectedCount,
  onSelectEstado,
}: {
  selectedCount: number;
  onSelectEstado: (estado: EstadoPagoInversor) => void;
}) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<FloatingPosition>({
    top: 0,
    left: 0,
    openUpward: false,
  });

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger || typeof window === "undefined") return;
    const zoom = getCssZoom();
    const rect = trigger.getBoundingClientRect();
    const triggerTop = rect.top / zoom;
    const triggerBottom = rect.bottom / zoom;
    const triggerLeft = rect.left / zoom;
    const viewportWidth = window.innerWidth / zoom;
    const viewportHeight = window.innerHeight / zoom;
    const margin = 12 / zoom;
    const menuWidth = popoverRef.current?.offsetWidth ?? 184;
    const menuHeight = popoverRef.current?.offsetHeight ?? 112;
    const spaceBelow = viewportHeight - triggerBottom - margin;
    const openUpward =
      spaceBelow < menuHeight + POPOVER_GAP && triggerTop - margin > spaceBelow;
    const top = openUpward
      ? triggerTop - POPOVER_GAP
      : triggerBottom + POPOVER_GAP;
    const maxLeft = Math.max(margin, viewportWidth - menuWidth - margin);
    const left = Math.min(Math.max(margin, triggerLeft), maxLeft);
    setPosition({ top, left, openUpward });
  }, []);

  useEffect(() => {
    if (!open) return;

    const handleMouseDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    const handleScrollOrResize = () => setOpen(false);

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
  }, [open]);

  return (
    <div
      className="relative inline-flex shrink-0"
      draggable={false}
      onDragStart={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        ref={triggerRef}
        type="button"
        title="Cambiar estado de los seleccionados"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Cambiar estado para ${selectedCount} ${selectedCount === 1 ? "inversor seleccionado" : "inversores seleccionados"}`}
        onClick={(e) => {
          e.stopPropagation();
          if (open) {
            setOpen(false);
          } else {
            updatePosition();
            setOpen(true);
          }
        }}
        className="inline-flex cursor-pointer items-center gap-0.5 rounded-md bg-[#eef2ff] px-1.5 py-0.5 text-[11px] font-medium normal-case tracking-normal text-[#465fff] whitespace-nowrap transition-colors hover:bg-[#e0e7ff] focus:outline-none"
      >
        <span>{selectedCount}</span>
        <ChevronDown
          className={`h-3 w-3 shrink-0 transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={popoverRef}
            data-table-portal="true"
            role="menu"
            aria-label={`Cambiar estado para ${selectedCount} inversores`}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: "fixed",
              top: position.top,
              left: position.left,
              transform: position.openUpward ? "translateY(-100%)" : undefined,
            }}
            className="z-50 w-44 rounded-xl border border-[#e4e7ec] bg-white p-1.5 shadow-theme-lg"
          >
            <div className="mb-1 border-b border-[#f2f4f7] px-2.5 py-1 text-[11px] font-medium normal-case tracking-normal text-[#667085]">
              Cambiar {selectedCount}{" "}
              {selectedCount === 1 ? "inversor" : "inversores"}
            </div>
            <div className="space-y-0.5">
              {ESTADO_LIQUIDACION_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpen(false);
                    onSelectEstado(option.value);
                  }}
                  className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-normal normal-case tracking-normal text-[#344054] transition-colors hover:bg-[#f9fafb]"
                >
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${option.dotClass}`}
                  />
                  <span>{option.label}</span>
                </button>
              ))}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}

function NotificacionHeaderAction({
  selectedCount,
  onNotifyChannel,
}: {
  selectedCount: number;
  onNotifyChannel: (channel: "mail" | "whatsapp") => void;
}) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<FloatingPosition>({
    top: 0,
    left: 0,
    openUpward: false,
  });

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger || typeof window === "undefined") return;
    const zoom = getCssZoom();
    const rect = trigger.getBoundingClientRect();
    const triggerTop = rect.top / zoom;
    const triggerBottom = rect.bottom / zoom;
    const triggerLeft = rect.left / zoom;
    const viewportWidth = window.innerWidth / zoom;
    const viewportHeight = window.innerHeight / zoom;
    const margin = 12 / zoom;
    const menuWidth = popoverRef.current?.offsetWidth ?? 200;
    const menuHeight = popoverRef.current?.offsetHeight ?? 112;
    const spaceBelow = viewportHeight - triggerBottom - margin;
    const openUpward =
      spaceBelow < menuHeight + POPOVER_GAP && triggerTop - margin > spaceBelow;
    const top = openUpward
      ? triggerTop - POPOVER_GAP
      : triggerBottom + POPOVER_GAP;
    const maxLeft = Math.max(margin, viewportWidth - menuWidth - margin);
    const left = Math.min(Math.max(margin, triggerLeft), maxLeft);
    setPosition({ top, left, openUpward });
  }, []);

  useEffect(() => {
    if (!open) return;

    const handleMouseDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    const handleScrollOrResize = () => setOpen(false);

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
  }, [open]);

  return (
    <div
      className="relative inline-flex shrink-0"
      draggable={false}
      onDragStart={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        ref={triggerRef}
        type="button"
        title="Notificar a los seleccionados"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Notificar a ${selectedCount} ${selectedCount === 1 ? "inversor seleccionado" : "inversores seleccionados"}`}
        onClick={(e) => {
          e.stopPropagation();
          if (open) {
            setOpen(false);
          } else {
            updatePosition();
            setOpen(true);
          }
        }}
        className="inline-flex cursor-pointer items-center gap-0.5 rounded-md bg-[#eef2ff] px-1.5 py-0.5 text-[11px] font-medium normal-case tracking-normal text-[#465fff] whitespace-nowrap transition-colors hover:bg-[#e0e7ff] focus:outline-none"
      >
        <span>{selectedCount}</span>
        <ChevronDown
          className={`h-3 w-3 shrink-0 transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={popoverRef}
            data-table-portal="true"
            role="menu"
            aria-label={`Notificar a ${selectedCount} inversores`}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: "fixed",
              top: position.top,
              left: position.left,
              transform: position.openUpward ? "translateY(-100%)" : undefined,
            }}
            className="z-50 w-52 rounded-xl border border-[#e4e7ec] bg-white p-1.5 shadow-theme-lg"
          >
            <div className="mb-1 border-b border-[#f2f4f7] px-2.5 py-1 text-[11px] font-medium normal-case tracking-normal text-[#667085]">
              Notificar {selectedCount}{" "}
              {selectedCount === 1 ? "inversor" : "inversores"}
            </div>
            <div className="space-y-0.5">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onNotifyChannel("mail");
                }}
                className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-normal normal-case tracking-normal text-[#344054] transition-colors hover:bg-[#f9fafb]"
              >
                <Mail className="h-3.5 w-3.5 shrink-0 text-[#465fff]" />
                <span>Notificar por Mail</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onNotifyChannel("whatsapp");
                }}
                className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-normal normal-case tracking-normal text-[#344054] transition-colors hover:bg-[#f9fafb]"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-3.5 w-3.5 shrink-0 text-emerald-600"
                  aria-hidden="true"
                >
                  <path d="M3 21l1.65-3.8a9 9 0 1 1 3.4 2.9L3 21" />
                  <path d="M9 10a.5.5 0 0 0 1 0V9a.5.5 0 0 0-1 0v1a5 5 0 0 0 5 5h1a.5.5 0 0 0 0-1h-1a.5.5 0 0 0 0 1" />
                </svg>
                <span>Notificar por WhatsApp</span>
              </button>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}

function computeAnchoredMenuPosition(
  trigger: HTMLElement,
  menu: HTMLElement | null,
  fallbackWidth: number,
  fallbackHeight: number,
): FloatingPosition {
  const zoom = getCssZoom();
  const rect = trigger.getBoundingClientRect();
  const triggerTop = rect.top / zoom;
  const triggerBottom = rect.bottom / zoom;
  const triggerRight = rect.right / zoom;
  const viewportWidth = window.innerWidth / zoom;
  const viewportHeight = window.innerHeight / zoom;
  const margin = 12 / zoom;

  const menuWidth = menu?.offsetWidth ?? fallbackWidth;
  const menuHeight = menu?.offsetHeight ?? fallbackHeight;
  const spaceBelow = viewportHeight - triggerBottom - margin;
  const openUpward =
    spaceBelow < menuHeight + POPOVER_GAP && triggerTop - margin > spaceBelow;
  const top = openUpward
    ? Math.min(viewportHeight - margin, Math.max(margin + menuHeight, triggerTop - POPOVER_GAP))
    : Math.max(margin, Math.min(viewportHeight - margin - menuHeight, triggerBottom + POPOVER_GAP));
  const rawLeft = triggerRight - menuWidth;
  const maxLeft = Math.max(margin, viewportWidth - menuWidth - margin);
  const left = Math.min(Math.max(margin, rawLeft), maxLeft);

  return { top, left, openUpward };
}

function LiquidacionToolbarAccionesMenu({
  selectedCount,
  onMarcarPagado,
  onMarcarPendiente,
  onEliminarSeleccionados,
  onExportCsv,
  onNuevoInversor,
}: {
  selectedCount: number;
  onMarcarPagado: () => void;
  onMarcarPendiente: () => void;
  onEliminarSeleccionados: () => Promise<void>;
  onExportCsv: () => void;
  onNuevoInversor: () => void;
}) {
  const instanceId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [open, setOpen] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [position, setPosition] = useState<FloatingPosition>({
    top: 0,
    left: 0,
    openUpward: false,
  });

  const clearTimer = useCallback(() => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger || typeof window === "undefined") return;
    setPosition(computeAnchoredMenuPosition(trigger, menuRef.current, 240, 260));
  }, []);

  const openNow = useCallback(() => {
    clearTimer();
    if (open) return;
    setConfirmingDelete(false);
    notifyHoverOpen(instanceId);
    updatePosition();
    setOpen(true);
  }, [clearTimer, instanceId, open, updatePosition]);

  const closeImmediate = useCallback(() => {
    clearTimer();
    setOpen(false);
    setConfirmingDelete(false);
  }, [clearTimer]);

  const closeDelayed = useCallback(() => {
    if (confirmingDelete || isDeleting) return;
    clearTimer();
    closeTimerRef.current = setTimeout(() => {
      setOpen(false);
      setConfirmingDelete(false);
    }, HOVER_CLOSE_DELAY_MS);
  }, [clearTimer, confirmingDelete, isDeleting]);

  useHoverCloseOnOtherOpen(instanceId, closeImmediate);

  useEffect(() => {
    return () => clearTimer();
  }, [clearTimer]);

  useLayoutEffect(() => {
    if (!open || typeof window === "undefined" || !menuRef.current) return;
    updatePosition();
  }, [open, confirmingDelete, selectedCount, updatePosition]);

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

  const handleConfirmDelete = async () => {
    if (isDeleting) return;
    setIsDeleting(true);
    try {
      await onEliminarSeleccionados();
    } finally {
      setIsDeleting(false);
      closeImmediate();
    }
  };

  return (
    <div
      className="relative"
      onMouseEnter={openNow}
      onMouseLeave={closeDelayed}
    >
      <button
        ref={triggerRef}
        data-table-portal="true"
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => {
          if (open) {
            closeImmediate();
          } else {
            openNow();
          }
        }}
        className={`flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors focus:outline-none ${
          selectedCount > 0
            ? "border-[#465fff]/40 bg-[#eef2ff] text-[#465fff] hover:bg-[#e0e7ff]"
            : "border-[#e4e7ec] bg-white text-[#344054] hover:bg-[#f9fafb] hover:text-[#101828]"
        }`}
      >
        <span>
          {selectedCount > 0 ? `Acciones (${selectedCount})` : "Acciones"}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 transition-transform ${
            selectedCount > 0 ? "text-[#465fff]" : "text-[#667085]"
          } ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            data-table-portal="true"
            role="menu"
            aria-label="Acciones de liquidacion"
            onMouseEnter={clearTimer}
            onMouseLeave={closeDelayed}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: "fixed",
              top: position.top,
              left: position.left,
              transform: position.openUpward ? "translateY(-100%)" : undefined,
            }}
            className="z-50 w-60 rounded-xl border border-[#e4e7ec] bg-white p-1.5 shadow-theme-lg"
          >
            {confirmingDelete && selectedCount > 0 ? (
              <div className="space-y-2.5 p-2">
                <p className="text-xs font-medium text-[#101828]">
                  ¿Eliminar {selectedCount} inversor(es)?
                </p>
                <div className="flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    disabled={isDeleting}
                    onClick={() => setConfirmingDelete(false)}
                    className="cursor-pointer rounded-lg border border-[#e4e7ec] bg-white px-2.5 py-1 text-xs font-medium text-[#344054] transition-colors hover:bg-[#f9fafb] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={isDeleting}
                    onClick={() => void handleConfirmDelete()}
                    className="cursor-pointer rounded-lg bg-[#d92d20] px-2.5 py-1 text-xs font-medium text-white transition-colors hover:bg-[#b42318] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isDeleting ? "Eliminando..." : "Confirmar"}
                  </button>
                </div>
              </div>
            ) : (
              <>
                {selectedCount > 0 && (
                  <>
                    <p className="px-2.5 pt-1 pb-1 text-[10px] font-semibold tracking-wider text-[#98a2b3] uppercase">
                      Seleccionados ({selectedCount})
                    </p>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        closeImmediate();
                        onMarcarPagado();
                      }}
                      className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-[#344054] transition-colors hover:bg-[#f9fafb] hover:text-[#101828]"
                    >
                      <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      <span>Marcar como Pagado ({selectedCount})</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        closeImmediate();
                        onMarcarPendiente();
                      }}
                      className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-[#344054] transition-colors hover:bg-[#f9fafb] hover:text-[#101828]"
                    >
                      <Clock className="h-3.5 w-3.5 shrink-0 text-[#667085]" />
                      <span>Marcar como Pendiente ({selectedCount})</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => setConfirmingDelete(true)}
                      className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-[#b42318] transition-colors hover:bg-[#fef3f2]"
                    >
                      <Trash2 className="h-3.5 w-3.5 shrink-0 text-[#b42318]" />
                      <span>Eliminar seleccionados ({selectedCount})</span>
                    </button>
                    <div
                      role="separator"
                      className="my-1 border-t border-[#e4e7ec]"
                    />
                  </>
                )}

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    closeImmediate();
                    onExportCsv();
                  }}
                  className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-[#475467] transition-colors hover:bg-[#f9fafb] hover:text-[#101828]"
                >
                  <Download className="h-3.5 w-3.5 shrink-0 text-[#667085]" />
                  <span>Exportar nomina CSV</span>
                </button>
                <Link
                  role="menuitem"
                  href="/portal"
                  onClick={() => closeImmediate()}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-[#475467] transition-colors hover:bg-[#f9fafb] hover:text-[#101828]"
                >
                  <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#667085]" />
                  <span>Abrir Portal Inversor</span>
                </Link>
                <div
                  role="separator"
                  className="my-1 border-t border-[#e4e7ec]"
                />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    closeImmediate();
                    onNuevoInversor();
                  }}
                  className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-[#465fff] transition-colors hover:bg-[#ecf3ff]"
                >
                  <UserPlus className="h-3.5 w-3.5 shrink-0 text-[#465fff]" />
                  <span>Nuevo inversor</span>
                </button>
              </>
            )}
          </div>,
          document.body,
        )}
    </div>
  );
}

function InversorRowActionsMenu({
  row,
  onRegistrarPago,
  onVerComprobante,
  onEditarFicha,
  onEliminar,
}: {
  row: GroupedInversorLiquidacion;
  onRegistrarPago: (row: GroupedInversorLiquidacion) => void;
  onVerComprobante: (row: GroupedInversorLiquidacion) => void;
  onEditarFicha: (row: GroupedInversorLiquidacion) => void;
  onEliminar: (row: GroupedInversorLiquidacion) => Promise<void>;
}) {
  const instanceId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [open, setOpen] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [position, setPosition] = useState<FloatingPosition>({
    top: 0,
    left: 0,
    openUpward: false,
  });

  const clearTimer = useCallback(() => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger || typeof window === "undefined") return;
    setPosition(computeAnchoredMenuPosition(trigger, menuRef.current, 196, 190));
  }, []);

  const openNow = useCallback(() => {
    clearTimer();
    notifyHoverOpen(instanceId);
    updatePosition();
    setOpen(true);
  }, [clearTimer, instanceId, updatePosition]);

  const closeImmediate = useCallback(() => {
    clearTimer();
    setOpen(false);
    setConfirmingDelete(false);
  }, [clearTimer]);

  const closeDelayed = useCallback(() => {
    if (confirmingDelete || isDeleting) return;
    clearTimer();
    closeTimerRef.current = setTimeout(() => {
      setOpen(false);
      setConfirmingDelete(false);
    }, HOVER_CLOSE_DELAY_MS);
  }, [clearTimer, confirmingDelete, isDeleting]);

  useHoverCloseOnOtherOpen(instanceId, closeImmediate);

  useEffect(() => {
    return () => clearTimer();
  }, [clearTimer]);

  useLayoutEffect(() => {
    if (!open || typeof window === "undefined" || !menuRef.current) return;
    updatePosition();
  }, [open, confirmingDelete, updatePosition]);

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

  const handleConfirmDelete = async () => {
    if (isDeleting) return;
    setIsDeleting(true);
    try {
      await onEliminar(row);
    } finally {
      setIsDeleting(false);
      closeImmediate();
    }
  };

  return (
    <div
      className="relative inline-flex"
      onMouseEnter={openNow}
      onMouseLeave={closeDelayed}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        ref={triggerRef}
        data-table-portal="true"
        type="button"
        aria-label={`Acciones para ${row.nombre}`}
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
        className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border transition-colors focus:outline-none ${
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
            data-table-portal="true"
            role="menu"
            onMouseEnter={clearTimer}
            onMouseLeave={closeDelayed}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: "fixed",
              top: position.top,
              left: position.left,
              minWidth: 196,
              transform: position.openUpward ? "translateY(-100%)" : undefined,
            }}
            className="z-50 rounded-xl border border-[#e4e7ec] bg-white py-1.5 shadow-theme-lg"
          >
            {confirmingDelete ? (
              <div className="space-y-2.5 px-3 py-2">
                <p className="max-w-[210px] text-xs font-medium text-[#101828]">
                  ¿Eliminar a {row.nombre}?
                </p>
                <div className="flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    disabled={isDeleting}
                    onClick={() => setConfirmingDelete(false)}
                    className="cursor-pointer rounded-lg border border-[#e4e7ec] bg-white px-2.5 py-1 text-xs font-medium text-[#344054] transition-colors hover:bg-[#f9fafb] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={isDeleting}
                    onClick={() => void handleConfirmDelete()}
                    className="cursor-pointer rounded-lg bg-[#d92d20] px-2.5 py-1 text-xs font-medium text-white transition-colors hover:bg-[#b42318] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isDeleting ? "Eliminando..." : "Eliminar"}
                  </button>
                </div>
              </div>
            ) : (
              <>
                {row.estadoPago === "Pendiente" && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      closeImmediate();
                      onRegistrarPago(row);
                    }}
                    className="flex w-full cursor-pointer items-center gap-2.5 px-3.5 py-2 text-left text-xs font-medium text-[#465fff] transition-colors hover:bg-[#ecf3ff] hover:text-[#3641f5]"
                  >
                    <Wallet className="h-3.5 w-3.5 shrink-0 text-[#465fff]" />
                    <span className="truncate">Registrar pago</span>
                  </button>
                )}
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    closeImmediate();
                    onVerComprobante(row);
                  }}
                  className="flex w-full cursor-pointer items-center gap-2.5 px-3.5 py-2 text-left text-xs font-medium text-[#344054] transition-colors hover:bg-[#f9fafb] hover:text-[#101828]"
                >
                  <FileText className="h-3.5 w-3.5 shrink-0 text-[#667085]" />
                  <span className="truncate">Ver comprobante</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    closeImmediate();
                    onEditarFicha(row);
                  }}
                  className="flex w-full cursor-pointer items-center gap-2.5 px-3.5 py-2 text-left text-xs font-medium text-[#344054] transition-colors hover:bg-[#f9fafb] hover:text-[#101828]"
                >
                  <Pencil className="h-3.5 w-3.5 shrink-0 text-[#667085]" />
                  <span className="truncate">Editar ficha</span>
                </button>
                <Link
                  role="menuitem"
                  href={`/inversores/${row.id}`}
                  onClick={() => closeImmediate()}
                  className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs font-medium text-[#344054] transition-colors hover:bg-[#f9fafb] hover:text-[#101828]"
                >
                  <User className="h-3.5 w-3.5 shrink-0 text-[#667085]" />
                  <span className="truncate">Ver ficha</span>
                </Link>
                <div
                  role="separator"
                  className="my-1 border-t border-[#e4e7ec]"
                />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => setConfirmingDelete(true)}
                  className="flex w-full cursor-pointer items-center gap-2.5 px-3.5 py-2 text-left text-xs font-medium text-[#b42318] transition-colors hover:bg-[#fef3f2]"
                >
                  <Trash2 className="h-3.5 w-3.5 shrink-0 text-[#b42318]" />
                  <span className="truncate">Eliminar</span>
                </button>
              </>
            )}
          </div>,
          document.body,
        )}
    </div>
  );
}

interface DeptoDisponibleOption {
  codigo: string;
  disponible: number;
}

interface UnidadHoverCellProps {
  row: GroupedInversorLiquidacion;
  investorEntries: InversorLiquidacion[];
  knownUnitCodes: Set<string>;
  deptosDisponibles: DeptoDisponibleOption[];
  totalUnitsCount: number;
  onAddUnidad: (params: { unidadCode: string; fraccionPct: number }) => void;
  onRemoveUnidad: (
    entry: InversorLiquidacion,
    codigo: string,
  ) => Promise<void> | void;
}

function UnidadHoverCell({
  row,
  investorEntries,
  knownUnitCodes,
  deptosDisponibles,
  totalUnitsCount,
  onAddUnidad,
  onRemoveUnidad,
}: UnidadHoverCellProps) {
  const instanceId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const unidadTriggerRef = useRef<HTMLButtonElement>(null);
  const unidadMenuRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [isAddingUnidad, setIsAddingUnidad] = useState(false);
  const [unidadMenuOpen, setUnidadMenuOpen] = useState(false);
  const [confirmRemoveKey, setConfirmRemoveKey] = useState<string | null>(null);
  const [removingKey, setRemovingKey] = useState<string | null>(null);
  const [selectedUnidad, setSelectedUnidad] = useState<string>("");
  const [fraccionInput, setFraccionInput] = useState<string>("50");
  const [position, setPosition] = useState<FloatingPosition>({
    top: 0,
    left: 0,
    openUpward: false,
  });
  const [unidadMenuPos, setUnidadMenuPos] = useState<
    FloatingPosition & { width: number }
  >({
    top: 0,
    left: 0,
    openUpward: false,
    width: 180,
  });

  const unitRows = useMemo(() => {
    const rows: Array<{
      rowKey: string;
      entry: InversorLiquidacion;
      codigo: string;
      hasLink: boolean;
      fraction: number | null;
      poolPct: number;
    }> = [];

    for (const entry of investorEntries) {
      if (!entry.unidad.trim()) continue;
      const codes = extractUnidadCodes(entry.unidad, knownUnitCodes);
      if (codes.length > 0) {
        for (const codigo of codes) {
          const parts =
            codes.length > 1
              ? parseInvestorUnidadParts(entry.unidad, [{ codigo }])
              : [];
          const fraction =
            parts.length > 0
              ? parts[0].fractionPct
              : extractFractionPercent(entry.unidad);
          const poolPct =
            codes.length > 1 && fraction !== null
              ? computeUnitShareInPool(fraction, true, totalUnitsCount)
              : entry.porcentaje;

          rows.push({
            rowKey: `${entry.id}:${codigo}`,
            entry,
            codigo,
            hasLink: true,
            fraction,
            poolPct,
          });
        }
      } else {
        rows.push({
          rowKey: `${entry.id}:${entry.unidad}`,
          entry,
          codigo: entry.unidad,
          hasLink: false,
          fraction: extractFractionPercent(entry.unidad),
          poolPct: entry.porcentaje,
        });
      }
    }

    return rows;
  }, [investorEntries, knownUnitCodes, totalUnitsCount]);

  const selectableDeptos = useMemo(() => {
    return deptosDisponibles
      .filter((d) => d.disponible > 0)
      .slice()
      .sort((a, b) =>
        a.codigo.localeCompare(b.codigo, undefined, {
          numeric: true,
          sensitivity: "base",
        }),
      );
  }, [deptosDisponibles]);

  const close = useCallback(() => {
    setOpen(false);
    setIsAddingUnidad(false);
    setUnidadMenuOpen(false);
    setConfirmRemoveKey(null);
    setRemovingKey(null);
  }, []);
  useHoverCloseOnOtherOpen(instanceId, close);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger || typeof window === "undefined") return;

    const zoom = getCssZoom();
    const rect = trigger.getBoundingClientRect();
    const triggerTop = rect.top / zoom;
    const triggerBottom = rect.bottom / zoom;
    const triggerLeft = rect.left / zoom;
    const viewportWidth = window.innerWidth / zoom;
    const viewportHeight = window.innerHeight / zoom;
    const margin = 8 / zoom;

    const tooltipWidth = tooltipRef.current?.offsetWidth ?? 264;
    const estimatedHeight = 84 + unitRows.length * 44;
    const tooltipHeight = tooltipRef.current?.offsetHeight ?? estimatedHeight;

    const spaceBelow = viewportHeight - triggerBottom - margin;
    const spaceAbove = triggerTop - margin;
    const openUpward =
      spaceBelow < tooltipHeight + POPOVER_GAP && spaceAbove > spaceBelow;

    const rawTop = openUpward
      ? triggerTop - POPOVER_GAP
      : triggerBottom + POPOVER_GAP;
    const top = openUpward
      ? Math.min(viewportHeight - margin, Math.max(margin + tooltipHeight, rawTop))
      : Math.max(margin, Math.min(viewportHeight - margin - tooltipHeight, rawTop));

    const maxLeft = Math.max(margin, viewportWidth - tooltipWidth - margin);
    const left = Math.min(Math.max(margin, triggerLeft), maxLeft);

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
  }, [unitRows.length]);

  const updateUnidadMenuPosition = useCallback(() => {
    const trigger = unidadTriggerRef.current;
    if (!trigger || typeof window === "undefined") return;

    const zoom = getCssZoom();
    const rect = trigger.getBoundingClientRect();
    const triggerTop = rect.top / zoom;
    const triggerBottom = rect.bottom / zoom;
    const triggerLeft = rect.left / zoom;
    const triggerWidth = rect.width / zoom;
    const viewportWidth = window.innerWidth / zoom;
    const viewportHeight = window.innerHeight / zoom;
    const margin = 8 / zoom;

    const menuWidth = Math.max(triggerWidth, 168);
    const menuHeight = Math.min(unidadMenuRef.current?.offsetHeight ?? 208, 208);

    const spaceBelow = viewportHeight - triggerBottom - margin;
    const spaceAbove = triggerTop - margin;
    const openUpward = spaceBelow < menuHeight + 4 && spaceAbove > spaceBelow;

    const rawTop = openUpward ? triggerTop - 4 : triggerBottom + 4;
    const top = openUpward
      ? Math.min(viewportHeight - margin, Math.max(margin + menuHeight, rawTop))
      : Math.max(margin, Math.min(viewportHeight - margin - menuHeight, rawTop));

    const maxLeft = Math.max(margin, viewportWidth - menuWidth - margin);
    const left = Math.min(Math.max(margin, triggerLeft), maxLeft);

    setUnidadMenuPos((prev) => {
      if (
        prev.top === top &&
        prev.left === left &&
        prev.openUpward === openUpward &&
        prev.width === menuWidth
      ) {
        return prev;
      }
      return { top, left, openUpward, width: menuWidth };
    });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, isAddingUnidad, confirmRemoveKey, unitRows.length, updatePosition]);

  useLayoutEffect(() => {
    if (!unidadMenuOpen) return;
    updateUnidadMenuPosition();
  }, [unidadMenuOpen, selectableDeptos.length, updateUnidadMenuPosition]);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        unidadMenuOpen &&
        !unidadTriggerRef.current?.contains(target) &&
        !unidadMenuRef.current?.contains(target)
      ) {
        setUnidadMenuOpen(false);
      }
      if (
        triggerRef.current?.contains(target) ||
        tooltipRef.current?.contains(target) ||
        unidadMenuRef.current?.contains(target)
      ) {
        return;
      }
      close();
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (unidadMenuOpen) {
          setUnidadMenuOpen(false);
          unidadTriggerRef.current?.focus();
          return;
        }
        if (confirmRemoveKey !== null) {
          setConfirmRemoveKey(null);
          return;
        }
        if (isAddingUnidad) {
          setIsAddingUnidad(false);
          return;
        }
        close();
        triggerRef.current?.focus();
      }
    };
    const handleReposition = () => {
      updatePosition();
      if (unidadMenuOpen) {
        updateUnidadMenuPosition();
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", handleReposition, true);
    window.addEventListener("resize", handleReposition);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", handleReposition, true);
      window.removeEventListener("resize", handleReposition);
    };
  }, [
    open,
    isAddingUnidad,
    unidadMenuOpen,
    confirmRemoveKey,
    close,
    updatePosition,
    updateUnidadMenuPosition,
  ]);

  const handleToggle = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (open) {
      close();
      return;
    }
    notifyHoverOpen(instanceId);
    updatePosition();
    setOpen(true);
  };

  const handleOpenAddForm = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const firstDepto = selectableDeptos[0];
    setSelectedUnidad(firstDepto?.codigo ?? "");
    setFraccionInput(
      firstDepto ? String(Math.min(50, firstDepto.disponible)) : "",
    );
    setConfirmRemoveKey(null);
    setUnidadMenuOpen(false);
    setIsAddingUnidad(true);
  };

  const handleConfirmRemove = async (
    rowKey: string,
    entry: InversorLiquidacion,
    codigo: string,
  ) => {
    setRemovingKey(rowKey);
    try {
      await onRemoveUnidad(entry, codigo);
    } finally {
      setRemovingKey(null);
      setConfirmRemoveKey(null);
    }
  };

  const selectedDeptoOption = useMemo(
    () => selectableDeptos.find((d) => d.codigo === selectedUnidad) ?? null,
    [selectableDeptos, selectedUnidad],
  );
  const maxDisponible = selectedDeptoOption?.disponible ?? 0;
  const minFraccion = maxDisponible > 0 && maxDisponible < 1 ? 0.01 : 1;

  const parsedFraccion = Number(fraccionInput.replace(",", "."));
  const exceedsDisponible =
    Number.isFinite(parsedFraccion) && parsedFraccion > maxDisponible;
  const validFraccion =
    selectedDeptoOption !== null &&
    Number.isFinite(parsedFraccion) &&
    parsedFraccion >= minFraccion &&
    parsedFraccion <= maxDisponible;
  const clampedFraccion = validFraccion ? parsedFraccion : 0;
  const poolImpactStr = computeUnitShareInPool(
    clampedFraccion,
    true,
    totalUnitsCount + clampedFraccion / 100,
  ).toFixed(2);

  const handleConfirmAdd = (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!selectedUnidad || !validFraccion || parsedFraccion > maxDisponible) {
      return;
    }
    onAddUnidad({
      unidadCode: selectedUnidad,
      fraccionPct: parsedFraccion,
    });
    setUnidadMenuOpen(false);
    setIsAddingUnidad(false);
  };

  const unitCount = unitRows.length;
  const totalPorcentaje =
    Math.round(
      investorEntries.reduce((sum, e) => sum + e.porcentaje, 0) * 100,
    ) / 100;

  return (
    <div className="inline-block">
      <button
        ref={triggerRef}
        type="button"
        onClick={handleToggle}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={`inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 py-1 text-[12px] font-medium transition-colors focus:outline-none ${
          open
            ? "border-[#465fff] bg-[#ecf3ff] text-[#465fff]"
            : "border-[#e4e7ec] bg-[#f9fafb] text-[#344054] hover:border-[#cfd5e2] hover:bg-white"
        }`}
      >
        <Building2
          className={`h-3.5 w-3.5 ${open ? "text-[#465fff]" : "text-[#667085]"}`}
        />
        <span>
          {unitCount} {unitCount === 1 ? "unidad" : "unidades"}
        </span>
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={tooltipRef}
            role="dialog"
            aria-label={`Unidades de ${row.nombre}`}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: "fixed",
              top: position.top,
              left: position.left,
              transform: position.openUpward ? "translateY(-100%)" : undefined,
            }}
            className="z-[60] min-w-[260px] max-w-[320px] rounded-xl border border-[#e4e7ec] bg-white p-3 shadow-theme-lg"
          >
            <div className="mb-2 flex items-center justify-between gap-2 border-b border-[#f2f4f7] pb-1.5 text-[11px] font-medium text-[#667085]">
              <span className="truncate text-[#101828]">{row.nombre}</span>
              <span className="shrink-0">
                {unitCount} {unitCount === 1 ? "unidad" : "unidades"}
              </span>
            </div>

            <div className="space-y-1">
              {unitRows.map(({ rowKey, entry, codigo, hasLink, fraction, poolPct }) =>
                confirmRemoveKey === rowKey ? (
                  <div
                    key={rowKey}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#fecdca] bg-[#fef3f2]/70 px-2 py-1.5 text-xs"
                  >
                    <span className="min-w-0 truncate font-medium text-[#b42318]">
                      ¿Quitar?
                    </span>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        disabled={removingKey === rowKey}
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleConfirmRemove(rowKey, entry, codigo);
                        }}
                        className="cursor-pointer rounded-md bg-[#d92d20] px-2 py-0.5 text-[11px] font-medium text-white transition-colors hover:bg-[#b42318] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {removingKey === rowKey ? "..." : "Quitar"}
                      </button>
                      <button
                        type="button"
                        disabled={removingKey === rowKey}
                        onClick={(e) => {
                          e.stopPropagation();
                          setConfirmRemoveKey(null);
                        }}
                        className="cursor-pointer rounded-md border border-[#e4e7ec] bg-white px-2 py-0.5 text-[11px] font-medium text-[#344054] transition-colors hover:bg-[#f9fafb] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    key={rowKey}
                    className="group flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs transition-colors hover:bg-[#f9fafb]"
                  >
                    <div className="min-w-0 flex-1">
                      {hasLink ? (
                        <Link
                          href={`/unidades/${codigo}`}
                          onClick={() => close()}
                          className="inline-flex items-center gap-1 font-medium text-[#101828] transition-colors group-hover:text-[#465fff]"
                        >
                          <span>{codigo}</span>
                          <ExternalLink className="h-2.5 w-2.5 text-[#98a2b3]" />
                        </Link>
                      ) : (
                        <p className="truncate font-medium text-[#101828]">
                          {codigo}
                        </p>
                      )}
                      {fraction !== null && (
                        <p className="text-[11px] text-[#667085]">
                          {formatPct(fraction)}% de la unidad
                        </p>
                      )}
                    </div>
                    <span className="shrink-0 rounded-md border border-[#e4e7ec] bg-[#f9fafb] px-1.5 py-0.5 text-[11px] font-medium text-[#344054] tabular-nums">
                      {formatPct(poolPct)}% pool
                    </span>
                    <button
                      type="button"
                      aria-label={`Quitar unidad ${codigo} de ${row.nombre}`}
                      title="Quitar unidad"
                      onClick={(e) => {
                        e.stopPropagation();
                        setUnidadMenuOpen(false);
                        setIsAddingUnidad(false);
                        setConfirmRemoveKey(rowKey);
                      }}
                      className="shrink-0 cursor-pointer rounded-md p-1 text-[#98a2b3] transition-colors hover:bg-[#fef3f2] hover:text-[#b42318]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ),
              )}
            </div>

            {unitRows.length > 1 && (
              <div className="mt-2 flex items-center justify-between border-t border-[#f2f4f7] pt-2 text-[11px]">
                <span className="text-[#667085]">Total en el pool</span>
                <span className="tabular-nums font-medium text-[#101828]">
                  {formatPct(totalPorcentaje)}%
                </span>
              </div>
            )}

            <div className="mt-2 border-t border-[#f2f4f7] pt-2">
              {selectableDeptos.length === 0 ? (
                <p className="text-[11px] text-[#667085]">
                  No hay unidades con porcentaje disponible
                </p>
              ) : !isAddingUnidad ? (
                <button
                  type="button"
                  onClick={handleOpenAddForm}
                  className="cursor-pointer text-xs font-medium text-[#465fff] hover:text-[#3641f5]"
                >
                  + Agregar unidad
                </button>
              ) : (
                <form onSubmit={handleConfirmAdd} className="space-y-2">
                  <div className="flex items-center gap-1.5">
                    <div className="relative min-w-0 flex-1">
                      <button
                        ref={unidadTriggerRef}
                        type="button"
                        aria-label="Unidad a agregar"
                        aria-haspopup="listbox"
                        aria-expanded={unidadMenuOpen}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (unidadMenuOpen) {
                            setUnidadMenuOpen(false);
                            return;
                          }
                          updateUnidadMenuPosition();
                          setUnidadMenuOpen(true);
                        }}
                        className="w-full flex items-center justify-between gap-2 rounded-lg border border-[#e4e7ec] bg-white px-2.5 py-1.5 text-left text-[12px] font-medium text-[#101828] hover:border-[#cfd5e2] focus:outline-none cursor-pointer"
                      >
                        {selectedDeptoOption ? (
                          <span className="flex min-w-0 flex-1 items-center justify-between gap-2">
                            <span className="truncate font-semibold text-[#101828]">
                              {selectedDeptoOption.codigo}
                            </span>
                            <span
                              className={`inline-flex shrink-0 items-center rounded-md px-1.5 py-0.5 text-[11px] font-medium ${
                                selectedDeptoOption.disponible === 100
                                  ? "bg-[#ecfdf3] text-[#027a48]"
                                  : "bg-[#fffaeb] text-[#b54708]"
                              }`}
                            >
                              {selectedDeptoOption.disponible}% disp.
                            </span>
                          </span>
                        ) : (
                          <span className="truncate text-[#667085]">
                            Seleccionar
                          </span>
                        )}
                        <ChevronDown
                          className={`h-3.5 w-3.5 shrink-0 text-[#667085] transition-transform ${
                            unidadMenuOpen ? "rotate-180" : ""
                          }`}
                        />
                      </button>

                      {isAddingUnidad &&
                        unidadMenuOpen &&
                        typeof document !== "undefined" &&
                        createPortal(
                          <div
                            ref={unidadMenuRef}
                            role="listbox"
                            aria-label="Unidades disponibles"
                            data-table-portal="true"
                            onMouseDown={(e) => e.stopPropagation()}
                            onClick={(e) => e.stopPropagation()}
                            style={{
                              position: "fixed",
                              top: unidadMenuPos.top,
                              left: unidadMenuPos.left,
                              width: unidadMenuPos.width,
                              transform: unidadMenuPos.openUpward
                                ? "translateY(-100%)"
                                : undefined,
                            }}
                            className="z-[9999] max-h-52 overflow-y-auto rounded-lg border border-[#e4e7ec] bg-white p-1 shadow-lg"
                          >
                            {selectableDeptos.map((depto) => {
                              const selected = depto.codigo === selectedUnidad;
                              return (
                                <button
                                  key={depto.codigo}
                                  type="button"
                                  role="option"
                                  aria-selected={selected}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedUnidad(depto.codigo);
                                    setFraccionInput(
                                      String(Math.min(50, depto.disponible)),
                                    );
                                    setUnidadMenuOpen(false);
                                  }}
                                  className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-[12px] transition-colors ${
                                    selected
                                      ? "bg-[#eef2ff]"
                                      : "hover:bg-[#f9fafb]"
                                  }`}
                                >
                                  <span className="truncate font-semibold text-[#101828]">
                                    {depto.codigo}
                                  </span>
                                  <span
                                    className={`inline-flex shrink-0 items-center rounded-md px-1.5 py-0.5 text-[11px] font-medium ${
                                      depto.disponible === 100
                                        ? "bg-[#ecfdf3] text-[#027a48]"
                                        : "bg-[#fffaeb] text-[#b54708]"
                                    }`}
                                  >
                                    {depto.disponible}% disp.
                                  </span>
                                </button>
                              );
                            })}
                          </div>,
                          document.body,
                        )}
                    </div>
                    <div className="flex h-7 w-20 shrink-0 items-center rounded-md border border-[#d0d5dd] bg-white px-2 focus-within:border-[#465fff]">
                      <input
                        type="number"
                        min={minFraccion}
                        max={maxDisponible}
                        step="any"
                        aria-label="Porcentaje de la unidad"
                        value={fraccionInput}
                        onChange={(e) => {
                          const raw = e.target.value;
                          if (raw === "") {
                            setFraccionInput("");
                            return;
                          }
                          const num = Number(raw.replace(",", "."));
                          if (
                            Number.isFinite(num) &&
                            maxDisponible > 0 &&
                            num > maxDisponible
                          ) {
                            setFraccionInput(String(maxDisponible));
                            return;
                          }
                          setFraccionInput(raw);
                        }}
                        className="w-full min-w-0 border-0 bg-transparent p-0 text-right font-mono text-xs text-[#101828] outline-none"
                      />
                      <span className="ml-1 text-[11px] text-[#667085]">%</span>
                    </div>
                  </div>

                  {exceedsDisponible && (
                    <p className="text-[11px] text-[#d92d20]">
                      Máximo disponible: {maxDisponible}%
                    </p>
                  )}

                  <div className="flex items-center justify-between gap-2">
                    <span className="tabular-nums text-[11px] text-[#667085]">
                      {poolImpactStr}% pool
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setUnidadMenuOpen(false);
                          setIsAddingUnidad(false);
                        }}
                        className="cursor-pointer rounded-md px-2 py-1 text-[11px] font-medium text-[#667085] hover:bg-[#f2f4f7] hover:text-[#344054]"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        disabled={!selectedUnidad || !validFraccion}
                        className="cursor-pointer rounded-md bg-[#465fff] px-2.5 py-1 text-[11px] font-medium text-white transition-colors hover:bg-[#3641f5] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Agregar
                      </button>
                    </div>
                  </div>
                </form>
              )}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}

interface PorcentajeCellProps {
  row: GroupedInversorLiquidacion;
  investorEntries: InversorLiquidacion[];
  activeUnitsCount: number;
  onSavePorcentaje: (inversorId: string, porcentaje: number) => void;
}

function PorcentajeCell({
  row,
  investorEntries,
  activeUnitsCount,
  onSavePorcentaje,
}: PorcentajeCellProps) {
  const instanceId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<string>("");
  const [openTooltip, setOpenTooltip] = useState(false);
  const [position, setPosition] = useState<FloatingPosition>({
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

  const closeImmediate = useCallback(() => {
    clearCloseTimer();
    setOpenTooltip(false);
  }, [clearCloseTimer]);

  useHoverCloseOnOtherOpen(instanceId, closeImmediate);

  useEffect(() => {
    return () => clearCloseTimer();
  }, [clearCloseTimer]);

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editing]);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger || typeof window === "undefined") return;
    const rect = trigger.getBoundingClientRect();
    const tooltipWidth = 288;
    const estimatedHeight = 104 + investorEntries.length * 24;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward =
      spaceBelow < estimatedHeight + POPOVER_GAP && rect.top > estimatedHeight;
    const top = openUpward ? rect.top - POPOVER_GAP : rect.bottom + POPOVER_GAP;
    const rawLeft = rect.right - tooltipWidth;
    const maxLeft = Math.max(8, window.innerWidth - tooltipWidth - 8);
    const left = Math.min(Math.max(8, rawLeft), maxLeft);
    setPosition({ top, left, openUpward });
  }, [investorEntries.length]);

  const openNow = useCallback(() => {
    if (editing) return;
    clearCloseTimer();
    notifyHoverOpen(instanceId);
    updatePosition();
    setOpenTooltip(true);
  }, [clearCloseTimer, editing, instanceId, updatePosition]);

  const closeDelayed = useCallback(() => {
    clearCloseTimer();
    closeTimerRef.current = setTimeout(() => {
      setOpenTooltip(false);
    }, HOVER_CLOSE_DELAY_MS);
  }, [clearCloseTimer]);

  useEffect(() => {
    if (!openTooltip) return;
    const handleReposition = () => updatePosition();
    window.addEventListener("scroll", handleReposition, true);
    window.addEventListener("resize", handleReposition);
    return () => {
      window.removeEventListener("scroll", handleReposition, true);
      window.removeEventListener("resize", handleReposition);
    };
  }, [openTooltip, updatePosition]);

  const canEditInline = investorEntries.length === 1;

  const startEditing = () => {
    if (!canEditInline) return;
    closeImmediate();
    setDraft(String(investorEntries[0].porcentaje));
    setEditing(true);
  };

  const commitEdit = () => {
    const parsed = Number(draft.replace(",", "."));
    setEditing(false);
    if (!canEditInline) return;
    const targetEntry = investorEntries[0];
    if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 100) {
      if (parsed !== targetEntry.porcentaje) {
        onSavePorcentaje(targetEntry.id, parsed);
      }
    }
  };

  const cancelEdit = () => {
    setEditing(false);
  };

  if (editing) {
    return (
      <div className="inline-flex items-center justify-start gap-1">
        <input
          ref={inputRef}
          type="number"
          step="0.01"
          min="0"
          max="100"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commitEdit}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              commitEdit();
            } else if (e.key === "Escape") {
              e.preventDefault();
              cancelEdit();
            }
          }}
          aria-label={`Editar porcentaje de ${row.nombre}`}
          className="w-20 rounded-lg border border-[#465fff] bg-white px-2 py-1 text-left text-xs font-medium text-[#101828] focus:outline-none focus:ring-2 focus:ring-[#465fff]/20"
        />
        <span className="text-xs text-[#667085]">%</span>
      </div>
    );
  }

  const perUnitPct = activeUnitsCount > 0 ? 100 / activeUnitsCount : 0;
  const totalConsolidated =
    Math.round(
      investorEntries.reduce((sum, e) => sum + e.porcentaje, 0) * 100,
    ) / 100;

  return (
    <div className="inline-flex justify-start">
      <button
        ref={triggerRef}
        type="button"
        onClick={startEditing}
        onMouseEnter={openNow}
        onMouseLeave={closeDelayed}
        title={
          canEditInline
            ? "Click para editar porcentaje"
            : "Desglose de participacion por unidad"
        }
        className={`group inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-sm font-medium text-[#101828] transition-colors ${
          canEditInline
            ? "cursor-pointer hover:bg-[#ecf3ff] hover:text-[#465fff]"
            : "cursor-default hover:bg-[#f9fafb]"
        }`}
      >
        <span>{formatPct(row.porcentaje)}%</span>
        {canEditInline && (
          <Pencil className="h-3 w-3 text-[#98a2b3] opacity-0 transition-opacity group-hover:opacity-100 group-hover:text-[#465fff]" />
        )}
      </button>

      {openTooltip &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            onMouseEnter={clearCloseTimer}
            onMouseLeave={closeDelayed}
            style={{
              position: "fixed",
              top: position.top,
              left: position.left,
              transform: position.openUpward ? "translateY(-100%)" : undefined,
              zIndex: 60,
              width: 288,
            }}
            className="rounded-xl border border-[#e4e7ec] bg-white p-3 text-left shadow-theme-lg"
          >
            <p className="mb-2 border-b border-[#e4e7ec] pb-1.5 text-xs font-medium text-[#101828]">
              Desmenuzacion de participacion
            </p>
            <div className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2 text-[#667085]">
                <span>Unidades activas</span>
                <span className="font-medium text-[#344054]">
                  {activeUnitsCount} deptos activos → {formatPct(perUnitPct)}%
                  c/u
                </span>
              </div>
              <div className="space-y-1 border-t border-[#f2f4f7] pt-1.5">
                {investorEntries.map((entry) => {
                  const fraction = extractFractionPercent(entry.unidad);
                  return (
                    <div
                      key={entry.id}
                      className="flex items-center justify-between gap-2 text-[#667085]"
                    >
                      <span className="truncate text-[#344054]">
                        {entry.unidad}
                      </span>
                      <span className="shrink-0 tabular-nums font-medium text-[#344054]">
                        {fraction !== null
                          ? `${formatPct(fraction)}% → ${formatPct(entry.porcentaje)}%`
                          : `${formatPct(entry.porcentaje)}%`}
                      </span>
                    </div>
                  );
                })}
              </div>
              {investorEntries.length > 1 && (
                <div className="flex items-center justify-between gap-2 border-t border-[#e4e7ec] pt-1.5 text-[#101828]">
                  <span className="text-[#667085]">
                    Consolidado ({investorEntries.length} unid.)
                  </span>
                  <span className="tabular-nums font-medium text-[#465fff]">
                    {formatPct(totalConsolidated)}% total en el pool
                  </span>
                </div>
              )}
            </div>
            <p className="mt-2 border-t border-[#f2f4f7] pt-1.5 text-[11px] text-[#98a2b3]">
              {canEditInline
                ? "Click en el valor para editar inline"
                : "Edita cada unidad desde su ficha"}
            </p>
          </div>,
          document.body,
        )}
    </div>
  );
}

export default function LiquidacionPage() {
  const {
    desarrolloActual,
    unidadesDetalleActual,
    selectedMes,
    resumenMes,
    deducciones,
    gastosExtra,
    inversoresLiquidacion,
    agregarInversor,
    actualizarInversor,
    actualizarPorcentajeInversor,
    registrarPagoInversor,
    cambiarEstadoPagoInversor,
    eliminarInversores,
  } = useSurData();

  const totalSubscribedUnits = useMemo(() => {
    const subscribed = computeTotalSubscribedUnits(
      inversoresLiquidacion,
      unidadesDetalleActual,
    );
    return subscribed > 0 ? subscribed : desarrolloActual.deptos.length;
  }, [
    inversoresLiquidacion,
    unidadesDetalleActual,
    desarrolloActual.deptos.length,
  ]);

  const [activeTab, setActiveTab] = useState<string>("todos");
  const [searchValue, setSearchValue] = useState<string>("");
  const [bancoFilter, setBancoFilter] = useState<string>("");
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [toastVariant, setToastVariant] =
    useState<FloatingToastVariant>("success");
  const [selectedInversorIds, setSelectedInversorIds] = useState<Set<string>>(
    () => new Set(),
  );
  const tableContainerRef = useRef<HTMLDivElement>(null);

  // Modal Registrar Pago
  const [pagoTarget, setPagoTarget] =
    useState<GroupedInversorLiquidacion | null>(null);
  const [pagoBanco, setPagoBanco] = useState<string>("");
  const [pagoTxn, setPagoTxn] = useState<string>("");
  const [pagoFecha, setPagoFecha] = useState<string>(() =>
    new Date().toISOString().slice(0, 10),
  );

  // Modal Comprobante
  const [comprobanteTarget, setComprobanteTarget] =
    useState<GroupedInversorLiquidacion | null>(null);

  // Modal Notificacion Rapida
  const [quickNotifyState, setQuickNotifyState] = useState<{
    channel: "mail" | "whatsapp";
    rows: GroupedInversorLiquidacion[];
    recipients: QuickNotifyRecipient[];
    contextLabel?: string;
    defaultSubject: string;
    defaultMessage: string;
    defaultAdditionalComment: string;
  } | null>(null);
  const [savedComentarios, setSavedComentarios] = useState<
    Record<string, string | null>
  >({});

  const getComentarioKey = useCallback(
    (inversorId: string) =>
      `${desarrolloActual.id}::${selectedMes}::${inversorId}`,
    [desarrolloActual.id, selectedMes],
  );

  const getEffectiveComentario = useCallback(
    (inversorIds: string[], fallback?: string | null): string => {
      for (const id of inversorIds) {
        const key = getComentarioKey(id);
        if (key in savedComentarios) {
          return savedComentarios[key] ?? "";
        }
      }
      return fallback?.trim() ?? "";
    },
    [getComentarioKey, savedComentarios],
  );

  const gastosExtraItemsMes = useMemo<GastoExtraPdfItem[]>(() => {
    return gastosExtra
      .filter(
        (g) =>
          gastoAplicaEnMes(g, resumenMes.mes) &&
          getAlicuotaKey(g) === null &&
          (g.frecuencia ?? "Unico") === "Unico",
      )
      .map((g) => ({
        concepto: g.concepto,
        categoria: g.categoria,
        depto: g.depto,
        monto: calcularMontoGastoMes(g, resumenMes.cobradoNeto),
      }));
  }, [gastosExtra, resumenMes.cobradoNeto, resumenMes.mes]);

  // Inline Nuevo / Editar Inversor
  const DRAFT_INVERSOR_ID = "__draft_inversor__";
  const [isAddingInline, setIsAddingInline] = useState<boolean>(false);
  const [editingInversorId, setEditingInversorId] = useState<string | null>(null);
  const [invNombre, setInvNombre] = useState<string>("");
  const [invEmail, setInvEmail] = useState<string>("");
  const [invCuit, setInvCuit] = useState<string>("");
  const [invUnidad, setInvUnidad] = useState<string>("");
  const [draftUnits, setDraftUnits] = useState<
    Array<{ codigo: string; fractionPct: number }>
  >([]);
  const [invPorcentaje, setInvPorcentaje] = useState<string>("");
  const [invBanco, setInvBanco] = useState<string>("");
  const [invCbu, setInvCbu] = useState<string>("");
  const [invError, setInvError] = useState<string | null>(null);

  const showToast = useCallback(
    (msg: string, variant: FloatingToastVariant = "success") => {
      setToastVariant(variant);
      setToastMsg(msg);
      setTimeout(() => setToastMsg(null), 4000);
    },
    [],
  );

  useEffect(() => {
    if (
      selectedInversorIds.size === 0 ||
      pagoTarget !== null ||
      comprobanteTarget !== null ||
      quickNotifyState !== null
    ) {
      return;
    }

    const handleMouseDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (tableContainerRef.current?.contains(target)) return;
      const targetElement =
        target instanceof Element ? target : target.parentElement;
      if (targetElement?.closest('[data-table-portal="true"]')) return;
      setSelectedInversorIds(new Set());
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (
        document.querySelector(
          '[data-table-portal="true"], [role="dialog"][aria-modal="true"]',
        )
      ) {
        return;
      }
      setSelectedInversorIds(new Set());
    };

    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [comprobanteTarget, pagoTarget, quickNotifyState, selectedInversorIds.size]);

  const groupedInversores = useMemo<GroupedInversorLiquidacion[]>(() => {
    const groups = new Map<string, InversorLiquidacion[]>();
    for (const inv of inversoresLiquidacion) {
      const key = getInvestorGroupKey(inv);
      const list = groups.get(key) ?? [];
      list.push(inv);
      groups.set(key, list);
    }

    const result: GroupedInversorLiquidacion[] = [];
    for (const entries of groups.values()) {
      const primary = entries[0];
      const inversorIds = entries.map((e) => e.id);
      const unidades = entries.map((e) => e.unidad).filter(Boolean);
      const totalPorcentaje =
        Math.round(entries.reduce((sum, e) => sum + e.porcentaje, 0) * 100) /
        100;
      const totalMonto = entries.reduce((sum, e) => sum + e.montoLiquidar, 0);
      const allPagado =
        entries.length > 0 && entries.every((e) => e.estadoPago === "Pagado");
      const estadoPago: EstadoPagoInversor = allPagado ? "Pagado" : "Pendiente";
      const paidWithTxn = allPagado
        ? entries.find((e) => e.codigoTxn)
        : undefined;

      const existingComment =
        entries.find((e) => e.comentarioAdicional?.trim())
          ?.comentarioAdicional ?? null;

      result.push({
        ...primary,
        porcentaje: totalPorcentaje,
        montoLiquidar: totalMonto,
        unidad: unidades.join(", "),
        estadoPago,
        codigoTxn: allPagado ? (paidWithTxn?.codigoTxn ?? null) : null,
        fechaPago: allPagado ? (paidWithTxn?.fechaPago ?? null) : null,
        comentarioAdicional: existingComment,
        inversorIds,
        entries,
        unidades,
      });
    }
    return result;
  }, [inversoresLiquidacion]);

  const selectedRows = useMemo(
    () =>
      groupedInversores.filter(
        (g) => selectedInversorIds.has(g.id) && g.id !== DRAFT_INVERSOR_ID,
      ),
    [groupedInversores, selectedInversorIds],
  );
  const selectedCount = selectedRows.length;

  const handleBulkEstadoChange = useCallback(
    (nuevoEstado: EstadoPagoInversor) => {
      const targetIds = selectedRows.flatMap((row) => row.inversorIds);
      if (targetIds.length === 0) return;

      for (const id of targetIds) {
        cambiarEstadoPagoInversor(id, nuevoEstado);
      }

      setSelectedInversorIds(new Set());
      const estadoLabel =
        nuevoEstado === "Pagado" ? "Transferido" : "Pendiente";
      showToast(
        selectedRows.length === 1
          ? `Estado de pago cambiado a ${estadoLabel}.`
          : `Se actualizaron ${selectedRows.length} inversores a ${estadoLabel}.`,
      );
    },
    [cambiarEstadoPagoInversor, selectedRows, showToast],
  );

  const handleBulkEliminarSeleccionados = useCallback(async () => {
    const targetIds = selectedRows.flatMap((row) => row.inversorIds);
    if (targetIds.length === 0) return;

    const result = await eliminarInversores(targetIds);
    if (result.ok) {
      setSelectedInversorIds(new Set());
      showToast(
        selectedRows.length === 1
          ? `Inversor ${selectedRows[0].nombre} eliminado.`
          : `Se eliminaron ${selectedRows.length} inversores.`,
      );
    } else {
      showToast(
        result.error ?? "No se pudieron eliminar los inversores seleccionados.",
        "error",
      );
    }
  }, [eliminarInversores, selectedRows, showToast]);

  const handleEliminarRow = useCallback(
    async (row: GroupedInversorLiquidacion) => {
      const result = await eliminarInversores(row.inversorIds);
      setSelectedInversorIds((prev) => {
        if (!prev.has(row.id)) return prev;
        const next = new Set(prev);
        next.delete(row.id);
        return next;
      });
      if (result.ok) {
        showToast(`Inversor ${row.nombre} eliminado.`);
      } else {
        showToast(
          result.error ?? `No se pudo eliminar a ${row.nombre}.`,
          "error",
        );
      }
    },
    [eliminarInversores, showToast],
  );

  const handleRemoveUnidadFromInversor = useCallback(
    async (entry: InversorLiquidacion, codigo: string) => {
      const segments = entry.unidad
        .split(/[+,;]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      const remainingSegments = segments.filter(
        (seg) => !matchesUnidadCode(seg, codigo),
      );

      if (remainingSegments.length === 0) {
        const res = await eliminarInversores([entry.id]);
        if (!res.ok) {
          showToast(
            res.error ??
              `No se pudo quitar la unidad ${codigo} de ${entry.nombre}.`,
            "error",
          );
          return;
        }
        showToast(`Unidad ${codigo} quitada de ${entry.nombre}.`);
        return;
      }

      const nextUnidad = remainingSegments.join(" + ");
      const { displayPct } = computeEffectivePoolPct(
        { unidad: nextUnidad, porcentaje: entry.porcentaje },
        desarrolloActual.deptos.map((d) => ({ codigo: d })),
        totalSubscribedUnits,
      );

      actualizarInversor(entry.id, {
        unidad: nextUnidad,
        porcentaje: displayPct,
      });
      showToast(`Unidad ${codigo} quitada de ${entry.nombre}.`);
    },
    [
      actualizarInversor,
      desarrolloActual.deptos,
      eliminarInversores,
      showToast,
      totalSubscribedUnits,
    ],
  );

  const knownUnitCodes = useMemo(
    () => new Set(unidadesDetalleActual.map((u) => u.codigo.toUpperCase())),
    [unidadesDetalleActual],
  );

  const activeUnitsCount = useMemo(
    () =>
      unidadesDetalleActual.filter((u) => u.estadoEtapa === "Activa en Pool")
        .length,
    [unidadesDetalleActual],
  );

  const deptosDisponibles = useMemo<DeptoDisponibleOption[]>(() => {
    const ocupadoPorUnidad = new Map<string, number>();
    const unitCandidates =
      unidadesDetalleActual.length > 0
        ? unidadesDetalleActual
        : desarrolloActual.deptos.map((codigo) => ({ codigo }));

    for (const inv of inversoresLiquidacion) {
      const parts = parseInvestorUnidadParts(inv.unidad, unitCandidates);
      for (const part of parts) {
        const key = part.codigo.trim().toUpperCase();
        ocupadoPorUnidad.set(
          key,
          (ocupadoPorUnidad.get(key) ?? 0) + part.fractionPct,
        );
      }
    }

    return desarrolloActual.deptos
      .map((codigo) => {
        const ocupado =
          ocupadoPorUnidad.get(codigo.trim().toUpperCase()) ?? 0;
        const disponible = Math.max(0, Number((100 - ocupado).toFixed(2)));
        return { codigo, disponible };
      })
      .filter((item) => item.disponible > 0)
      .sort((a, b) =>
        a.codigo.localeCompare(b.codigo, undefined, {
          numeric: true,
          sensitivity: "base",
        }),
      );
  }, [desarrolloActual.deptos, inversoresLiquidacion, unidadesDetalleActual]);

  const draftTotalSubscribedUnits = useMemo(() => {
    const subscribed = computeTotalSubscribedUnits(
      inversoresLiquidacion,
      unidadesDetalleActual,
    );
    const draftSubscribed = draftUnits.reduce(
      (sum, u) => sum + u.fractionPct / 100,
      0,
    );
    const combined = subscribed + draftSubscribed;
    return combined > 0 ? combined : desarrolloActual.deptos.length;
  }, [
    inversoresLiquidacion,
    unidadesDetalleActual,
    draftUnits,
    desarrolloActual.deptos.length,
  ]);

  const draftDeptosDisponibles = useMemo<DeptoDisponibleOption[]>(() => {
    if (draftUnits.length === 0) return deptosDisponibles;
    const draftByCode = new Map<string, number>();
    for (const u of draftUnits) {
      const key = u.codigo.trim().toUpperCase();
      draftByCode.set(key, (draftByCode.get(key) ?? 0) + u.fractionPct);
    }
    return deptosDisponibles
      .map((d) => {
        const usedInDraft =
          draftByCode.get(d.codigo.trim().toUpperCase()) ?? 0;
        const disponible = Math.max(
          0,
          Number((d.disponible - usedInDraft).toFixed(2)),
        );
        return { codigo: d.codigo, disponible };
      })
      .filter((d) => d.disponible > 0);
  }, [deptosDisponibles, draftUnits]);

  const draftEntries = useMemo<InversorLiquidacion[]>(() => {
    return draftUnits.map((u, idx) => ({
      id: `__draft_unit_${idx}_${u.codigo}`,
      desarrolloId: desarrolloActual.id,
      nombre: invNombre.trim() || "Nuevo inversor",
      email: invEmail,
      cuit: invCuit,
      unidad: `${u.fractionPct}% ${u.codigo}`,
      porcentaje: computeUnitShareInPool(
        u.fractionPct,
        true,
        draftTotalSubscribedUnits,
      ),
      banco: invBanco,
      cbu: invCbu,
      estadoPago: "Pendiente",
      codigoTxn: null,
      fechaPago: null,
      montoLiquidar: 0,
    }));
  }, [
    draftUnits,
    desarrolloActual.id,
    invNombre,
    invEmail,
    invCuit,
    invBanco,
    invCbu,
    draftTotalSubscribedUnits,
  ]);

  const syncDraftUnits = useCallback(
    (nextUnits: Array<{ codigo: string; fractionPct: number }>) => {
      setDraftUnits(nextUnits);
      if (nextUnits.length === 0) {
        setInvUnidad("");
        setInvPorcentaje("0");
        if (invError) setInvError(null);
        return;
      }
      const nextUnidad = nextUnits
        .map((u) => `${u.fractionPct}% ${u.codigo}`)
        .join(" + ");
      const rawSubscribed = computeTotalSubscribedUnits(
        inversoresLiquidacion,
        unidadesDetalleActual,
      );
      const draftSubscribed = nextUnits.reduce(
        (sum, u) => sum + u.fractionPct / 100,
        0,
      );
      const combined = rawSubscribed + draftSubscribed;
      const effectiveDenominator =
        combined > 0 ? combined : desarrolloActual.deptos.length;
      const unitCandidates =
        unidadesDetalleActual.length > 0
          ? unidadesDetalleActual
          : desarrolloActual.deptos.map((codigo) => ({ codigo }));
      const { displayPct } = computeEffectivePoolPct(
        { unidad: nextUnidad, porcentaje: 0 },
        unitCandidates,
        effectiveDenominator,
      );
      setInvUnidad(nextUnidad);
      setInvPorcentaje(String(displayPct));
      if (invError) setInvError(null);
    },
    [
      desarrolloActual.deptos,
      invError,
      inversoresLiquidacion,
      unidadesDetalleActual,
    ],
  );

  const bancosDisponibles = useMemo(() => {
    const unique = Array.from(
      new Set(groupedInversores.map((inv) => inv.banco).filter(Boolean)),
    );
    return unique.map((b) => ({ value: b, label: b }));
  }, [groupedInversores]);

  const counts = useMemo(() => {
    const leads = groupedInversores.filter(
      (i) => i.unidades.length === 0 && i.porcentaje === 0,
    ).length;
    const transferidos = groupedInversores.filter(
      (i) =>
        !(i.unidades.length === 0 && i.porcentaje === 0) &&
        i.estadoPago === "Pagado",
    ).length;
    const pendientes = groupedInversores.filter(
      (i) =>
        !(i.unidades.length === 0 && i.porcentaje === 0) &&
        i.estadoPago === "Pendiente",
    ).length;
    return {
      todos: groupedInversores.length,
      transferidos,
      pendientes,
      leads,
    };
  }, [groupedInversores]);

  const filteredInversores = useMemo(() => {
    const q = searchValue.trim().toLowerCase();
    return groupedInversores.filter((inv) => {
      const isLead = inv.unidades.length === 0 && inv.porcentaje === 0;
      if (activeTab === "leads" && !isLead) return false;
      if (activeTab === "pagado" && (isLead || inv.estadoPago !== "Pagado"))
        return false;
      if (
        activeTab === "pendiente" &&
        (isLead || inv.estadoPago !== "Pendiente")
      )
        return false;
      if (bancoFilter && inv.banco !== bancoFilter) return false;
      if (q) {
        const match =
          inv.nombre.toLowerCase().includes(q) ||
          inv.email.toLowerCase().includes(q) ||
          inv.cuit.toLowerCase().includes(q) ||
          inv.unidad.toLowerCase().includes(q) ||
          inv.cbu.toLowerCase().includes(q) ||
          inv.banco.toLowerCase().includes(q) ||
          (inv.codigoTxn ?? "").toLowerCase().includes(q) ||
          inv.entries.some(
            (e) =>
              e.unidad.toLowerCase().includes(q) ||
              (e.codigoTxn ?? "").toLowerCase().includes(q),
          );
        if (!match) return false;
      }
      return true;
    });
  }, [groupedInversores, activeTab, bancoFilter, searchValue]);

  const tableData = useMemo<GroupedInversorLiquidacion[]>(() => {
    if (!isAddingInline) return filteredInversores;
    const pct = Number(invPorcentaje.replace(",", ".")) || 0;
    const draft: GroupedInversorLiquidacion = {
      id: DRAFT_INVERSOR_ID,
      desarrolloId: desarrolloActual.id,
      nombre: invNombre,
      email: invEmail,
      porcentaje: pct,
      unidad: invUnidad,
      cbu: invCbu,
      banco: invBanco,
      cuit: invCuit,
      estadoPago: "Pendiente",
      codigoTxn: null,
      fechaPago: null,
      montoLiquidar: Math.round(
        Math.max(0, resumenMes.totalDistribuible) * (pct / 100),
      ),
      inversorIds: [],
      entries: [],
      unidades: invUnidad ? [invUnidad] : [],
    };
    return [draft, ...filteredInversores];
  }, [
    isAddingInline,
    filteredInversores,
    desarrolloActual.id,
    invNombre,
    invEmail,
    invPorcentaje,
    invUnidad,
    invCbu,
    invBanco,
    invCuit,
    resumenMes.totalDistribuible,
  ]);

  const handleExportCsv = () => {
    const headers = [
      "Inversor",
      "CUIT",
      "Unidad",
      "Porcentaje",
      "Monto Neto ARS",
      "CBU",
      "Banco",
      "Estado",
      "TXN",
      "Fecha Pago",
    ];
    const rows = filteredInversores.map((inv) => [
      inv.nombre,
      inv.cuit,
      inv.unidad,
      `${inv.porcentaje}%`,
      Math.round(inv.montoLiquidar).toString(),
      inv.cbu,
      inv.banco,
      inv.estadoPago === "Pagado" ? "Transferido" : "Pendiente",
      inv.codigoTxn ?? "",
      inv.fechaPago ?? "",
    ]);
    const csvContent = [headers, ...rows]
      .map((line) =>
        line.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(","),
      )
      .join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `liquidacion-inversores-${selectedMes}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast(
      `Nomina exportada (${filteredInversores.length} inversores · ${resumenMes.label}).`,
    );
  };

  const openNuevoInversorInline = () => {
    setEditingInversorId(null);
    setInvNombre("");
    setInvEmail("");
    setInvCuit("");
    setDraftUnits([]);
    setInvUnidad("");
    setInvPorcentaje("0");
    setInvBanco("");
    setInvCbu("");
    setInvError(null);
    setIsAddingInline(true);
  };

  const startEditInversor = (row: GroupedInversorLiquidacion) => {
    setIsAddingInline(false);
    setEditingInversorId(row.id);
    setInvNombre(row.nombre);
    setInvEmail(row.email);
    setInvCuit(row.cuit);
    setDraftUnits([]);
    setInvUnidad(row.entries[0]?.unidad ?? row.unidad);
    setInvPorcentaje(String(row.entries[0]?.porcentaje ?? row.porcentaje));
    setInvBanco(row.banco);
    setInvCbu(row.cbu);
    setInvError(null);
  };

  const cancelInlineForm = () => {
    setIsAddingInline(false);
    setEditingInversorId(null);
    setDraftUnits([]);
    setInvError(null);
  };

  const handleSaveInlineInversor = async () => {
    const isDraftLead = !editingInversorId && draftUnits.length === 0;
    const isEditingLead = Boolean(editingInversorId) && !invUnidad.trim();
    const isLeadSave = isDraftLead || isEditingLead;
    const porcentajeNum = isLeadSave
      ? 0
      : Number(invPorcentaje.replace(",", "."));
    if (
      !invNombre.trim() ||
      !invEmail.trim() ||
      !invBanco.trim() ||
      !invCbu.trim()
    ) {
      setInvError("Completa todos los campos obligatorios.");
      return;
    }
    if (
      !isLeadSave &&
      (!Number.isFinite(porcentajeNum) || porcentajeNum <= 0 || porcentajeNum > 100)
    ) {
      setInvError("Ingresa un porcentaje de participacion valido (mayor a 0 y hasta 100).");
      return;
    }

    if (editingInversorId) {
      const targetGroup = groupedInversores.find(
        (g) => g.id === editingInversorId,
      );
      if (targetGroup && targetGroup.entries.length > 1) {
        for (const entry of targetGroup.entries) {
          actualizarInversor(entry.id, {
            nombre: invNombre,
            email: invEmail,
            cuit: invCuit,
            unidad: entry.unidad,
            porcentaje: entry.porcentaje,
            banco: invBanco,
            cbu: invCbu,
          });
        }
      } else {
        actualizarInversor(editingInversorId, {
          nombre: invNombre,
          email: invEmail,
          cuit: invCuit,
          unidad: invUnidad,
          porcentaje: porcentajeNum,
          banco: invBanco,
          cbu: invCbu,
        });
      }
      setEditingInversorId(null);
      setInvError(null);
      showToast(`Ficha de ${invNombre.trim()} actualizada.`);
      return;
    }

    const res = await agregarInversor({
      nombre: invNombre,
      email: invEmail,
      cuit: invCuit,
      unidad: isDraftLead ? "" : invUnidad,
      porcentaje: isDraftLead ? 0 : porcentajeNum,
      banco: invBanco,
      cbu: invCbu,
    });
    if (!res.ok) {
      setInvError(res.error);
      showToast(res.error, "error");
      return;
    }
    setDraftUnits([]);
    setIsAddingInline(false);
    setInvError(null);
    showToast(
      `Inversor ${res.inversor.nombre} agregado a ${desarrolloActual.nombreCorto} (${res.inversor.porcentaje}%).`,
    );
  };



  const openPagoModal = (inv: GroupedInversorLiquidacion) => {
    setPagoTarget(inv);
    setPagoBanco(inv.banco);
    setPagoTxn(`TXN-${Math.floor(90000 + Math.random() * 9999)}`);
    setPagoFecha(new Date().toISOString().slice(0, 10));
  };

  const handleConfirmarPago = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pagoTarget) return;
    const txnFinal =
      pagoTxn.trim() || `TXN-${Math.floor(90000 + Math.random() * 9999)}`;
    const targetIds =
      pagoTarget.inversorIds.length > 0
        ? pagoTarget.inversorIds
        : [pagoTarget.id];
    for (const id of targetIds) {
      registrarPagoInversor(id, txnFinal, selectedMes);
    }
    showToast(
      `Transferencia registrada para ${pagoTarget.nombre} (${pagoBanco} · ${txnFinal}).`,
    );
    setPagoTarget(null);
  };

  const openQuickNotifyForRows = useCallback(
    (rows: GroupedInversorLiquidacion[], channel: "mail" | "whatsapp") => {
      if (rows.length === 0) return;
      const recipients: QuickNotifyRecipient[] = rows.map((row) => ({
        id: row.id,
        nombre: row.nombre,
        email: row.email,
      }));
      const isSingle = rows.length === 1;
      const singleName = isSingle ? rows[0].nombre : "";
      const defaultAdditionalComment = isSingle
        ? getEffectiveComentario(
            rows[0].inversorIds,
            rows[0].comentarioAdicional,
          )
        : "";
      const defaultSubject = `Liquidación ${resumenMes.label} · ${desarrolloActual.nombreCorto}`;
      const defaultMessage = isSingle
        ? `Hola ${singleName}, te compartimos el detalle de tu liquidación de ${resumenMes.label} para ${desarrolloActual.nombreCorto}. Cualquier consulta quedamos a disposición.`
        : `Hola, les compartimos el detalle de la liquidación de ${resumenMes.label} para ${desarrolloActual.nombreCorto}. Cualquier consulta quedamos a disposición.`;
      setQuickNotifyState({
        channel,
        rows,
        recipients,
        contextLabel: `${desarrolloActual.nombreCorto} · ${resumenMes.label}`,
        defaultSubject,
        defaultMessage,
        defaultAdditionalComment,
      });
    },
    [desarrolloActual.nombreCorto, getEffectiveComentario, resumenMes.label],
  );

  const handleSaveAdditionalComment = useCallback(
    async (comment: string) => {
      if (!quickNotifyState || quickNotifyState.rows.length === 0) return;
      const inversorIds = Array.from(
        new Set(quickNotifyState.rows.flatMap((row) => row.inversorIds)),
      );
      if (inversorIds.length === 0) return;
      const normalized = comment.trim() || null;

      const response = await fetch("/api/pagos", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          desarrolloId: desarrolloActual.id,
          mes: selectedMes,
          inversorIds,
          comentarioAdicional: normalized,
        }),
      });
      const data = (await response.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
      } | null;
      if (!response.ok || data?.ok === false) {
        throw new Error(
          data?.error || "No se pudo guardar el comentario adicional.",
        );
      }

      setSavedComentarios((prev) => {
        const next = { ...prev };
        for (const id of inversorIds) {
          next[getComentarioKey(id)] = normalized;
        }
        return next;
      });
    },
    [desarrolloActual.id, getComentarioKey, quickNotifyState, selectedMes],
  );

  const handleBuildLiquidacionMailPayload = useCallback(
    async ({
      additionalComment,
      recipient,
    }: {
      subject: string;
      message: string;
      additionalComment: string;
      recipient: QuickNotifyRecipient;
    }) => {
      const row = quickNotifyState?.rows.find((r) => r.id === recipient.id);
      if (!row) return null;

      const mailType: "liquidacion" | "cobro" =
        row.estadoPago === "Pagado" ? "cobro" : "liquidacion";
      const unidadesLabel = row.unidades.join(", ") || row.unidad;
      const trimmedComment = additionalComment.trim() || undefined;

      const { html, text } = buildLiquidacionEmail({
        desarrolloNombre: desarrolloActual.nombre,
        periodoLabel: resumenMes.label,
        inversorNombre: row.nombre,
        unidadesLabel,
        porcentajeTotal: row.porcentaje,
        mailType,
        ingresosCobrados: resumenMes.cobradoNeto,
        comercializadoraPct: deducciones.comercializadoraMantenimiento,
        deduccionComercializadora: resumenMes.deduccionComercializadora,
        fiduciarioPct: deducciones.fiduciario,
        deduccionFiduciario: resumenMes.deduccionFiduciario,
        serviciosSegurosPct: deducciones.prestadoraServiciosSeguros,
        deduccionServiciosSeguros: resumenMes.deduccionServiciosSeguros,
        gastosFijos: resumenMes.gastosFijos,
        gastosExtraTotal: resumenMes.gastosExtraordinariosUnicos,
        gastosExtraItems: gastosExtraItemsMes,
        netoDistribuible: resumenMes.totalDistribuible,
        montoLiquidarTotal: row.montoLiquidar,
        pendienteCobrarMes: resumenMes.pendienteCobrar,
        estadoPago: row.estadoPago,
        banco: row.banco,
        cbu: row.cbu,
        comentarioAdicional: trimmedComment,
      });

      const { blob, fileName } = buildLiquidacionPdf({
        desarrolloNombre: desarrolloActual.nombre,
        fideicomiso: desarrolloActual.fideicomiso,
        ubicacion: desarrolloActual.ubicacion,
        resumen: resumenMes,
        deducciones,
        inversorNombre: row.nombre,
        inversorEmail: row.email,
        banco: row.banco,
        cbu: row.cbu,
        porcentajeTotal: row.porcentaje,
        unidadesLabel,
        montoLiquidarTotal: row.montoLiquidar,
        estadoPago: row.estadoPago,
        mailType,
        gastosExtraItems: gastosExtraItemsMes,
        pendienteCobrarMes: resumenMes.pendienteCobrar,
        comentarioAdicional: trimmedComment,
      });

      const arrayBuffer = await blob.arrayBuffer();
      const bytes = new Uint8Array(arrayBuffer);
      let binary = "";
      for (let i = 0; i < bytes.byteLength; i++) {
        binary += String.fromCharCode(bytes[i]);
      }
      const contentBase64 = btoa(binary);

      return {
        html,
        text,
        attachment: {
          fileName,
          contentBase64,
          contentType: "application/pdf",
        },
      };
    },
    [
      deducciones,
      desarrolloActual.fideicomiso,
      desarrolloActual.nombre,
      desarrolloActual.ubicacion,
      gastosExtraItemsMes,
      quickNotifyState,
      resumenMes,
    ],
  );

  const columns: DataTableColumn<GroupedInversorLiquidacion>[] = [
    {
      key: "nombre",
      header: "Inversor",
      sortValue: (row) => row.nombre,
      render: (row) => {
        const isInlineEditingRow =
          row.id === DRAFT_INVERSOR_ID || row.id === editingInversorId;
        if (isInlineEditingRow) {
          return (
            <div className="space-y-0.5">
              <input
                type="text"
                autoFocus
                value={invNombre}
                onChange={(e) => {
                  setInvNombre(e.target.value);
                  if (invError) setInvError(null);
                }}
                placeholder="Nombre y apellido"
                aria-label="Nombre y apellido"
                className="w-full border-0 bg-transparent p-0 text-sm font-medium text-[#101828] placeholder:text-[#98a2b3] outline-none focus:outline-none focus:ring-0"
              />
              <input
                type="email"
                value={invEmail}
                onChange={(e) => {
                  setInvEmail(e.target.value);
                  if (invError) setInvError(null);
                }}
                placeholder="email@ejemplo.com"
                aria-label="Email"
                className="w-full border-0 bg-transparent p-0 text-xs text-[#667085] placeholder:text-[#98a2b3] outline-none focus:outline-none focus:ring-0"
              />
            </div>
          );
        }
        return (
          <div>
            <Link
              href={`/inversores/${row.id}`}
              className="font-medium text-[#101828] transition-colors hover:text-[#465fff]"
            >
              {row.nombre}
            </Link>
            <p className="text-xs text-[#667085]">{row.email}</p>
          </div>
        );
      },
    },
    {
      key: "unidad",
      header: "Unidad",
      sortValue: (row) => row.unidad,
      render: (row) => {
        if (row.id === DRAFT_INVERSOR_ID) {
          return (
            <UnidadHoverCell
              row={{
                ...row,
                nombre: row.nombre.trim() || "Nuevo inversor",
              }}
              investorEntries={draftEntries}
              knownUnitCodes={knownUnitCodes}
              deptosDisponibles={draftDeptosDisponibles}
              totalUnitsCount={draftTotalSubscribedUnits}
              onAddUnidad={({ unidadCode, fraccionPct }) => {
                const existingIdx = draftUnits.findIndex(
                  (u) => u.codigo.toUpperCase() === unidadCode.toUpperCase(),
                );
                const nextUnits =
                  existingIdx >= 0
                    ? draftUnits.map((u, idx) =>
                        idx === existingIdx
                          ? {
                              ...u,
                              fractionPct: Number(
                                (u.fractionPct + fraccionPct).toFixed(2),
                              ),
                            }
                          : u,
                      )
                    : [
                        ...draftUnits,
                        { codigo: unidadCode, fractionPct: fraccionPct },
                      ];
                syncDraftUnits(nextUnits);
              }}
              onRemoveUnidad={(_entry, codigo) => {
                const nextUnits = draftUnits.filter(
                  (u) => u.codigo.toUpperCase() !== codigo.toUpperCase(),
                );
                syncDraftUnits(nextUnits);
              }}
            />
          );
        }
        if (row.id === editingInversorId) {
          return (
            <input
              type="text"
              value={invUnidad}
              onChange={(e) => {
                setInvUnidad(e.target.value);
                if (invError) setInvError(null);
              }}
              placeholder="Ej: 50% 1A"
              aria-label="Unidad"
              className="w-full border-0 bg-transparent p-0 text-sm text-[#101828] placeholder:text-[#98a2b3] outline-none focus:outline-none focus:ring-0"
            />
          );
        }
        return (
          <UnidadHoverCell
            row={row}
            investorEntries={row.entries}
            knownUnitCodes={knownUnitCodes}
            deptosDisponibles={deptosDisponibles}
            totalUnitsCount={totalSubscribedUnits}
            onAddUnidad={async ({ unidadCode, fraccionPct }) => {
              const poolPct = computeUnitShareInPool(
                fraccionPct,
                true,
                totalSubscribedUnits + fraccionPct / 100,
              );
              const nextUnidadText = `${fraccionPct}% ${unidadCode}`;
              const emptyLeadEntry = row.entries.find(
                (entry) => !entry.unidad.trim(),
              );
              if (emptyLeadEntry) {
                await actualizarInversor(emptyLeadEntry.id, {
                  unidad: nextUnidadText,
                  porcentaje: poolPct,
                });
                showToast(
                  `Unidad ${unidadCode} (${fraccionPct}%) asignada a ${row.nombre}.`,
                );
                return;
              }
              const res = await agregarInversor({
                nombre: row.nombre,
                email: row.email,
                cuit: row.cuit,
                banco: row.banco,
                cbu: row.cbu,
                unidad: nextUnidadText,
                porcentaje: poolPct,
              });
              if (!res.ok) {
                showToast(res.error, "error");
                return;
              }
              showToast(
                `Unidad ${unidadCode} (${fraccionPct}%) agregada a ${row.nombre}.`,
              );
            }}
            onRemoveUnidad={handleRemoveUnidadFromInversor}
          />
        );
      },
    },
    {
      key: "porcentaje",
      header: "% Participacion",
      align: "left",
      sortValue: (row) => row.porcentaje,
      render: (row) => {
        if (row.id === DRAFT_INVERSOR_ID) {
          return (
            <span className="font-mono text-sm font-medium text-[#101828]">
              {invPorcentaje || "0"}%
            </span>
          );
        }
        if (row.id === editingInversorId) {
          return (
            <div className="inline-flex items-center justify-start gap-0.5 text-sm font-medium text-[#101828]">
              <input
                type="text"
                inputMode="decimal"
                value={invPorcentaje}
                onChange={(e) => {
                  setInvPorcentaje(e.target.value);
                  if (invError) setInvError(null);
                }}
                placeholder="12.5"
                aria-label="Porcentaje de participacion"
                className="[field-sizing:content] min-w-[3ch] border-0 bg-transparent p-0 text-left font-mono text-sm font-medium text-[#101828] placeholder:text-[#98a2b3] outline-none focus:outline-none focus:ring-0"
              />
              <span className="text-[#667085]">%</span>
            </div>
          );
        }
        return (
          <PorcentajeCell
            row={row}
            investorEntries={row.entries}
            activeUnitsCount={activeUnitsCount}
            onSavePorcentaje={(inversorId, porcentaje) => {
              actualizarPorcentajeInversor(inversorId, porcentaje);
              showToast(
                `Participacion de ${row.nombre} actualizada a ${formatPct(porcentaje)}%.`,
              );
            }}
          />
        );
      },
    },
    {
      key: "montoLiquidar",
      header: "Monto Neto ARS",
      align: "left",
      sortValue: (row) => row.montoLiquidar,
      render: (row) => {
        const isInlineEditingRow =
          row.id === DRAFT_INVERSOR_ID || row.id === editingInversorId;
        const displayMonto = isInlineEditingRow
          ? Math.round(
              Math.max(0, resumenMes.totalDistribuible) *
                ((Number(invPorcentaje.replace(",", ".")) || 0) / 100),
            )
          : row.montoLiquidar;
        return (
          <span className="font-heading font-medium text-[#101828]">
            {formatArs(displayMonto)}
          </span>
        );
      },
    },
    {
      key: "cbu",
      header: "CBU / Banco",
      sortValue: (row) => row.banco,
      render: (row) => {
        const isInlineEditingRow =
          row.id === DRAFT_INVERSOR_ID || row.id === editingInversorId;
        if (isInlineEditingRow) {
          return (
            <div className="space-y-0.5">
              <input
                type="text"
                value={invCbu}
                onChange={(e) => {
                  setInvCbu(e.target.value);
                  if (invError) setInvError(null);
                }}
                placeholder="CBU (22 digitos)"
                aria-label="CBU"
                className="w-full border-0 bg-transparent p-0 font-mono text-xs text-[#101828] placeholder:text-[#98a2b3] outline-none focus:outline-none focus:ring-0"
              />
              <input
                type="text"
                value={invBanco}
                onChange={(e) => {
                  setInvBanco(e.target.value);
                  if (invError) setInvError(null);
                }}
                placeholder="Banco"
                aria-label="Banco"
                className="w-full border-0 bg-transparent p-0 text-xs text-[#667085] placeholder:text-[#98a2b3] outline-none focus:outline-none focus:ring-0"
              />
            </div>
          );
        }
        return (
          <div>
            <CbuCopyButton cbu={row.cbu} textClassName="text-xs text-[#101828]" />
            <p className="text-xs text-[#667085]">{row.banco}</p>
          </div>
        );
      },
    },
    {
      key: "estado",
      header: "Estado",
      headerClassName: "w-[176px] min-w-[176px] max-w-[176px]",
      className: "w-[176px] min-w-[176px] max-w-[176px]",
      headerAddon:
        selectedCount > 0 ? (
          <EstadoHeaderAction
            selectedCount={selectedCount}
            onSelectEstado={handleBulkEstadoChange}
          />
        ) : undefined,
      sortValue: (row) =>
        row.unidades.length === 0 && row.porcentaje === 0
          ? "Lead"
          : row.estadoPago,
      render: (row) => {
        if (row.id === DRAFT_INVERSOR_ID) {
          return (
            <span className="inline-flex items-center whitespace-nowrap rounded-full border border-[#e4e7ec] bg-[#f9fafb] px-2.5 py-0.5 text-xs font-medium text-[#344054]">
              Nuevo
            </span>
          );
        }
        if (row.unidades.length === 0 && row.porcentaje === 0) {
          return (
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#e4e7ec] bg-[#f9fafb] px-2.5 py-0.5 text-xs font-medium text-[#475467]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#98a2b3]" />
              Lead
            </span>
          );
        }
        return (
          <EstadoQuickEditCell
            row={row}
            onChangeEstado={(inversorIds, estadoPago) => {
              for (const id of inversorIds) {
                cambiarEstadoPagoInversor(id, estadoPago);
              }
              showToast(
                `Estado de pago de ${row.nombre} cambiado a ${
                  estadoPago === "Pagado" ? "Transferido" : "Pendiente"
                }.`,
              );
            }}
          />
        );
      },
    },
    {
      key: "notificacion",
      header: "Notificación",
      headerClassName: "w-[120px] min-w-[120px] max-w-[120px]",
      className: "w-[120px] min-w-[120px] max-w-[120px]",
      headerAddon:
        selectedCount > 0 ? (
          <NotificacionHeaderAction
            selectedCount={selectedCount}
            onNotifyChannel={(channel) =>
              openQuickNotifyForRows(selectedRows, channel)
            }
          />
        ) : undefined,
      render: (row) => {
        const isInlineEditingRow =
          row.id === DRAFT_INVERSOR_ID || row.id === editingInversorId;
        if (isInlineEditingRow) {
          return <span className="text-xs text-[#98a2b3]">—</span>;
        }
        const pref = row.preferenciaNotificacion ?? "ambos";
        const isMailMuted = pref === "whatsapp";
        const isWhatsappMuted = pref === "mail";
        const prefLabel =
          pref === "mail"
            ? "Canal preferido: Mail"
            : pref === "whatsapp"
              ? "Canal preferido: WhatsApp"
              : "Canales preferidos: Mail y WhatsApp";
        return (
          <div
            className="flex items-center justify-start gap-1.5"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openQuickNotifyForRows([row], "mail");
              }}
              title={`Enviar mail a ${row.nombre} · ${prefLabel}`}
              aria-label={`Notificar por mail a ${row.nombre}`}
              className={`inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-[#e4e7ec] bg-[#f9fafb] text-[#667085] transition-colors hover:border-[#d0d5dd] hover:text-[#101828] ${
                isMailMuted ? "opacity-45 hover:opacity-100" : ""
              }`}
            >
              <Mail className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openQuickNotifyForRows([row], "whatsapp");
              }}
              title={`Enviar WhatsApp a ${row.nombre} · ${prefLabel}`}
              aria-label={`Notificar por WhatsApp a ${row.nombre}`}
              className={`inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-[#e4e7ec] bg-[#f9fafb] text-[#667085] transition-colors hover:border-emerald-200 hover:bg-emerald-50/50 hover:text-emerald-700 ${
                isWhatsappMuted ? "opacity-45 hover:opacity-100" : ""
              }`}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-3.5 w-3.5"
                aria-hidden="true"
              >
                <path d="M3 21l1.65-3.8a9 9 0 1 1 3.4 2.9L3 21" />
                <path d="M9 10a.5.5 0 0 0 1 0V9a.5.5 0 0 0-1 0v1a5 5 0 0 0 5 5h1a.5.5 0 0 0 0-1h-1a.5.5 0 0 0 0 1" />
              </svg>
            </button>
          </div>
        );
      },
    },
    {
      key: "acciones",
      header: "Acciones",
      align: "right",
      stickyRight: true,
      draggable: false,
      render: (row) => {
        const isInlineEditingRow =
          row.id === DRAFT_INVERSOR_ID || row.id === editingInversorId;
        if (isInlineEditingRow) {
          return (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={cancelInlineForm}
                aria-label={
                  editingInversorId
                    ? "Cancelar edicion de ficha"
                    : "Cancelar nuevo inversor"
                }
                title="Cancelar"
                className="rounded-lg p-1.5 text-[#667085] transition-colors hover:bg-[#f2f4f7] hover:text-[#101828]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        }
        return (
          <div className="flex justify-end">
            <InversorRowActionsMenu
              row={row}
              onRegistrarPago={openPagoModal}
              onVerComprobante={setComprobanteTarget}
              onEditarFicha={startEditInversor}
              onEliminar={handleEliminarRow}
            />
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <FloatingToast
        message={toastMsg}
        variant={toastVariant}
        onClose={() => setToastMsg(null)}
      />

      {/* FilterBar + DataTable de Inversores */}
      <div className="space-y-3">
        <FilterBar
          tabs={[
            { key: "todos", label: "Todos", count: counts.todos },
            { key: "pagado", label: "Transferido", count: counts.transferidos },
            { key: "pendiente", label: "Pendiente", count: counts.pendientes },
            { key: "leads", label: "Leads", count: counts.leads },
          ]}
          activeTab={activeTab}
          onTabChange={setActiveTab}
          searchValue={searchValue}
          onSearchChange={setSearchValue}
          searchPlaceholder="Buscar inversor..."
          searchAutoFocus
          filters={[
            {
              key: "banco",
              label: "Banco",
              value: bancoFilter,
              onChange: setBancoFilter,
              options: bancosDisponibles,
              allLabel: "Todos los bancos",
            },
          ]}
          onClearFilters={() => {
            setActiveTab("todos");
            setSearchValue("");
            setBancoFilter("");
          }}
          actions={
            <LiquidacionToolbarAccionesMenu
              selectedCount={selectedCount}
              onMarcarPagado={() => handleBulkEstadoChange("Pagado")}
              onMarcarPendiente={() => handleBulkEstadoChange("Pendiente")}
              onEliminarSeleccionados={handleBulkEliminarSeleccionados}
              onExportCsv={handleExportCsv}
              onNuevoInversor={openNuevoInversorInline}
            />
          }
        />

        <FloatingToast
          message={isAddingInline || editingInversorId !== null ? invError : null}
          variant="error"
          onClose={() => setInvError(null)}
        />

        <div ref={tableContainerRef}>
          <DataTable
            columns={columns}
            data={tableData}
            rowKey={(row) => row.id}
            storageKey="liquidacion_inversores"
            selectable={true}
            selectedKeys={selectedInversorIds}
            onSelectionChange={setSelectedInversorIds}
            emptyText="No se encontraron inversores con los filtros aplicados."
          />
        </div>
      </div>

      {/* Modal: Registrar Pago Inversor */}
      {pagoTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#101828]/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-[#e4e7ec] bg-white shadow-theme-lg">
            <div className="flex items-center justify-between border-b border-[#e4e7ec] px-5 py-4">
              <div>
                <h2 className="font-heading text-base font-semibold text-[#101828]">
                  Registrar Transferencia a Inversor
                </h2>
                <p className="text-xs text-[#667085]">
                  {pagoTarget.nombre} · {pagoTarget.unidad}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPagoTarget(null)}
                className="rounded-lg p-1.5 text-[#667085] hover:bg-gray-100 hover:text-[#101828]"
                aria-label="Cerrar modal de pago"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmarPago} className="space-y-4 p-5">
              <div className="rounded-xl border border-[#e4e7ec] bg-[#f9fafb] p-3.5">
                <div className="flex items-center justify-between text-xs text-[#667085]">
                  <span>Monto Neto a Transferir ({pagoTarget.porcentaje}%)</span>
                  <span className="font-heading text-base font-semibold text-[#101828]">
                    {formatArs(pagoTarget.montoLiquidar)}
                  </span>
                </div>
                <p className="mt-1 font-mono text-xs text-[#344054]">
                  CBU destino: {pagoTarget.cbu}
                </p>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#344054]">
                  Banco Emisor / Destino
                </label>
                <input
                  type="text"
                  value={pagoBanco}
                  onChange={(e) => setPagoBanco(e.target.value)}
                  required
                  className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828]"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#344054]">
                    Codigo de Transaccion (TXN)
                  </label>
                  <input
                    type="text"
                    value={pagoTxn}
                    onChange={(e) => setPagoTxn(e.target.value)}
                    placeholder="Ej. TXN-94501"
                    required
                    className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 font-mono text-sm text-[#101828]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#344054]">
                    Fecha de Transferencia
                  </label>
                  <input
                    type="date"
                    value={pagoFecha}
                    onChange={(e) => setPagoFecha(e.target.value)}
                    required
                    className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-[#e4e7ec] pt-4">
                <ActionButton
                  variant="outline"
                  size="md"
                  onClick={() => setPagoTarget(null)}
                >
                  Cancelar
                </ActionButton>
                <ActionButton type="submit" variant="primary" size="md">
                  Confirmar Transferencia
                </ActionButton>
              </div>
            </form>
          </div>
        </div>
      )}

      <PendingChangesPopup
        visible={isAddingInline || editingInversorId !== null}
        discardLabel="Cancelar"
        saveLabel={editingInversorId ? "Guardar cambios" : "Guardar inversor"}
        saveDisabled={isAddingInline && invNombre.trim() === ""}
        ariaLabel={editingInversorId ? "Editar ficha de inversor" : "Nuevo inversor"}
        onDiscard={cancelInlineForm}
        onSave={handleSaveInlineInversor}
      />

      {/* Modal: Ver Comprobante */}
      <ComprobanteModal
        open={Boolean(comprobanteTarget)}
        onClose={() => setComprobanteTarget(null)}
        inversor={comprobanteTarget}
        resumen={resumenMes}
        deducciones={deducciones}
        pago={
          comprobanteTarget
            ? {
                estadoPago: comprobanteTarget.estadoPago,
                codigoTxn: comprobanteTarget.codigoTxn,
                fechaPago: comprobanteTarget.fechaPago,
                comentarioAdicional:
                  getEffectiveComentario(
                    comprobanteTarget.inversorIds,
                    comprobanteTarget.comentarioAdicional,
                  ) || null,
              }
            : {
                estadoPago: "Pendiente",
                codigoTxn: null,
                fechaPago: null,
                comentarioAdicional: null,
              }
        }
        montoLiquidar={comprobanteTarget?.montoLiquidar ?? 0}
      />

      {/* Modal: Notificacion Rapida */}
      <QuickNotifyModal
        open={Boolean(quickNotifyState)}
        channel={quickNotifyState?.channel ?? "mail"}
        recipients={quickNotifyState?.recipients ?? []}
        contextLabel={quickNotifyState?.contextLabel}
        defaultSubject={quickNotifyState?.defaultSubject}
        defaultMessage={quickNotifyState?.defaultMessage}
        showAdditionalComment={true}
        defaultAdditionalComment={
          quickNotifyState?.defaultAdditionalComment ?? ""
        }
        onAdditionalCommentSubmit={handleSaveAdditionalComment}
        buildMailPayload={handleBuildLiquidacionMailPayload}
        onClose={() => setQuickNotifyState(null)}
        onSent={(summary) => {
          showToast(summary);
          setQuickNotifyState(null);
        }}
      />
    </div>
  );
}
