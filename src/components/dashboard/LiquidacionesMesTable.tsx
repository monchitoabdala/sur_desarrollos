"use client";

import React, {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  Download,
  FilePlus2,
  FileSpreadsheet,
  FileText,
  FileUp,
  GripVertical,
  Mail,
  Receipt,
  RotateCcw,
  Search,
  Send,
  SlidersHorizontal,
  User,
  X,
  Zap,
} from "lucide-react";
import {
  notifyHoverOpen,
  useHoverCloseOnOtherOpen,
} from "@/components/ui/hover-coordinator";
import {
  ActionButton,
  FloatingToast,
  RowActionsMenu,
} from "@/components/ui";
import {
  EstadoPagoInversor,
  InversorLiquidacion,
  MesPool,
  PreferenciaNotificacion,
} from "@/data/sur-mock";
import {
  calcularMontoGastoMes,
  getAlicuotaKey,
  ResumenPoolMes,
  useSurData,
} from "@/context/SurDataContext";
import { buildLiquidacionPdf } from "@/lib/generateLiquidacionPdf";
import { buildLiquidacionEmail } from "@/lib/buildLiquidacionEmail";
import { useDragSelect } from "@/hooks/useDragSelect";
import {
  AutomatizacionesModal,
  DEFAULT_AUTOMATIZACIONES_CONFIG,
  type AutomatizacionesConfig,
} from "@/components/dashboard/AutomatizacionesModal";

type ColumnId =
  | "inversor"
  | "participacion"
  | "banco"
  | "importe"
  | "estadoPago"
  | "liquidacionPdf"
  | "comprobante"
  | "notificacion";

const DEFAULT_COLUMN_ORDER: ColumnId[] = [
  "inversor",
  "participacion",
  "banco",
  "importe",
  "estadoPago",
  "liquidacionPdf",
  "comprobante",
  "notificacion",
];

const STORAGE_KEY = "sur_liquidaciones_col_order_v3";
const GENERATED_PDF_STORAGE_KEY = "sur_liquidaciones_generated_pdf_v1";

type GeneratedPdfEntry = { fileName: string; generatedAt: string };

function readGeneratedPdfStore(): Record<string, GeneratedPdfEntry> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(GENERATED_PDF_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    const result: Record<string, GeneratedPdfEntry> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (
        value &&
        typeof value === "object" &&
        typeof (value as { fileName?: unknown }).fileName === "string" &&
        typeof (value as { generatedAt?: unknown }).generatedAt === "string"
      ) {
        result[key] = {
          fileName: (value as { fileName: string }).fileName,
          generatedAt: (value as { generatedAt: string }).generatedAt,
        };
      }
    }
    return result;
  } catch {
    return {};
  }
}

function writeGeneratedPdfStore(next: Record<string, GeneratedPdfEntry>) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      GENERATED_PDF_STORAGE_KEY,
      JSON.stringify(next),
    );
  } catch {
    // ignore storage errors
  }
}

const COLUMN_META: Record<
  ColumnId,
  {
    label: string;
    alignRight?: boolean;
    nowrap?: boolean;
    widthClass?: string;
  }
> = {
  inversor: { label: "Inversor" },
  participacion: { label: "Participacion" },
  banco: { label: "Datos Bancarios", nowrap: true },
  importe: { label: "Importe a liquidar", nowrap: true },
  estadoPago: {
    label: "Estado de pago",
    nowrap: true,
    widthClass: "w-[196px] min-w-[196px] max-w-[196px]",
  },
  liquidacionPdf: { label: "Liquidación", nowrap: true },
  comprobante: { label: "Comprobante", nowrap: true },
  notificacion: {
    label: "Notificacion",
    nowrap: true,
    widthClass: "w-[176px] min-w-[176px] max-w-[176px]",
  },
};

function isValidColumnOrder(value: unknown): value is ColumnId[] {
  if (!Array.isArray(value) || value.length !== DEFAULT_COLUMN_ORDER.length) {
    return false;
  }
  const seen = new Set<string>();
  for (const item of value) {
    if (
      typeof item !== "string" ||
      !DEFAULT_COLUMN_ORDER.includes(item as ColumnId) ||
      seen.has(item)
    ) {
      return false;
    }
    seen.add(item);
  }
  return true;
}

const columnOrderListeners = new Set<() => void>();
let cachedRawColumnOrder: string | null = null;
let cachedParsedColumnOrder: ColumnId[] = DEFAULT_COLUMN_ORDER;

function notifyColumnOrderChange() {
  for (const listener of columnOrderListeners) {
    listener();
  }
}

function subscribeColumnOrder(callback: () => void) {
  columnOrderListeners.add(callback);
  const handleStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) {
      callback();
    }
  };
  window.addEventListener("storage", handleStorage);
  return () => {
    columnOrderListeners.delete(callback);
    window.removeEventListener("storage", handleStorage);
  };
}

function getColumnOrderSnapshot(): ColumnId[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRawColumnOrder) {
      return cachedParsedColumnOrder;
    }
    cachedRawColumnOrder = raw;
    if (!raw) {
      cachedParsedColumnOrder = DEFAULT_COLUMN_ORDER;
      return cachedParsedColumnOrder;
    }
    const parsed: unknown = JSON.parse(raw);
    cachedParsedColumnOrder = isValidColumnOrder(parsed)
      ? parsed
      : DEFAULT_COLUMN_ORDER;
    return cachedParsedColumnOrder;
  } catch {
    return DEFAULT_COLUMN_ORDER;
  }
}

function getColumnOrderServerSnapshot(): ColumnId[] {
  return DEFAULT_COLUMN_ORDER;
}

export interface LiquidacionesMesTableProps {
  resumenMes: ResumenPoolMes;
  inversoresLiquidacion: InversorLiquidacion[];
  onRegistrarPago: (
    inversorId: string,
    codigoTxn?: string,
    mes?: MesPool,
  ) => void;
  onCambiarEstadoPago: (
    inversorId: string,
    estadoPago: EstadoPagoInversor,
  ) => void;
  onMarcarMailEnviado: (mes?: MesPool, inversorIds?: string[]) => void;
}

interface ParticipacionDetalle {
  id: string;
  unidad: string;
  codigoUnidad: string | null;
  porcentajePool: number;
  porcentajeUnidad: number | null;
}

interface InversorAgrupado {
  key: string;
  id: string;
  inversorIds: string[];
  nombre: string;
  email: string;
  cbu: string;
  banco: string;
  unidades: string[];
  participaciones: ParticipacionDetalle[];
  porcentajeTotal: number;
  montoLiquidarTotal: number;
  estadoPago: EstadoPagoInversor;
  codigoTxn: string | null;
  fechaPago: string | null;
  mailEnviado: boolean;
  fechaMailEnviado: string | null;
  preferenciaNotificacion: PreferenciaNotificacion;
  comentarioAdicional: string | null;
}

interface ComprobanteAdjunto {
  id?: string;
  name: string;
  sizeLabel: string;
  url: string;
  type: string;
}

interface TooltipPosition {
  top: number;
  left: number;
  openUpward: boolean;
}

const PARTICIPACION_POPOVER_WIDTH = 288;
const TOOLTIP_GAP = 6;
const VIEWPORT_MARGIN = 12;

function getCssZoom(): number {
  if (typeof window === "undefined") return 1;
  return (
    parseFloat(
      window.getComputedStyle(document.documentElement).zoom || "1",
    ) || 1
  );
}

function computeAnchoredPositionFromRect({
  rect,
  menu,
  align,
  fallbackWidth,
  estimatedHeight,
}: {
  rect: { top: number; bottom: number; left: number; right: number };
  menu: HTMLElement | null;
  align: "left" | "right";
  fallbackWidth: number;
  estimatedHeight: number;
}): TooltipPosition {
  const zoom = getCssZoom();
  const triggerTop = rect.top / zoom;
  const triggerBottom = rect.bottom / zoom;
  const triggerLeft = rect.left / zoom;
  const triggerRight = rect.right / zoom;
  const viewportWidth = window.innerWidth / zoom;
  const viewportHeight = window.innerHeight / zoom;
  const margin = VIEWPORT_MARGIN / zoom;

  const menuWidth = menu?.offsetWidth ?? fallbackWidth;
  const menuHeight = menu?.offsetHeight ?? estimatedHeight;

  const spaceBelow = viewportHeight - triggerBottom - margin;
  const spaceAbove = triggerTop - margin;
  const openUpward =
    spaceBelow < menuHeight + TOOLTIP_GAP && spaceAbove > spaceBelow;

  const rawTop = openUpward
    ? triggerTop - TOOLTIP_GAP
    : triggerBottom + TOOLTIP_GAP;
  const top = openUpward
    ? Math.min(viewportHeight - margin, Math.max(margin + menuHeight, rawTop))
    : Math.max(margin, Math.min(viewportHeight - margin - menuHeight, rawTop));

  const rawLeft = align === "right" ? triggerRight - menuWidth : triggerLeft;
  const maxLeft = Math.max(margin, viewportWidth - menuWidth - margin);
  const left = Math.min(Math.max(margin, rawLeft), maxLeft);

  return { top, left, openUpward };
}

function computeAnchoredPosition({
  trigger,
  menu,
  align,
  fallbackWidth,
  estimatedHeight,
}: {
  trigger: HTMLElement;
  menu: HTMLElement | null;
  align: "left" | "right";
  fallbackWidth: number;
  estimatedHeight: number;
}): TooltipPosition {
  return computeAnchoredPositionFromRect({
    rect: trigger.getBoundingClientRect(),
    menu,
    align,
    fallbackWidth,
    estimatedHeight,
  });
}

function useClampAnchoredPosition(
  open: boolean,
  menuRef: React.RefObject<HTMLDivElement | null>,
  setPosition: React.Dispatch<React.SetStateAction<TooltipPosition>>,
) {
  useLayoutEffect(() => {
    if (!open || typeof window === "undefined") return;
    const menu = menuRef.current;
    if (!menu) return;

    const zoom = getCssZoom();
    const menuRect = menu.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const pad = VIEWPORT_MARGIN;

    let deltaLeft = 0;
    if (menuRect.right > vw - pad) {
      deltaLeft = (vw - pad - menuRect.right) / zoom;
    } else if (menuRect.left < pad) {
      deltaLeft = (pad - menuRect.left) / zoom;
    }
    if (menuRect.left + deltaLeft * zoom < pad) {
      deltaLeft = (pad - menuRect.left) / zoom;
    }

    let deltaTop = 0;
    if (menuRect.bottom > vh - pad) {
      deltaTop = (vh - pad - menuRect.bottom) / zoom;
    } else if (menuRect.top < pad) {
      deltaTop = (pad - menuRect.top) / zoom;
    }
    if (menuRect.top + deltaTop * zoom < pad) {
      deltaTop = (pad - menuRect.top) / zoom;
    }

    if (Math.abs(deltaLeft) > 0.5 || Math.abs(deltaTop) > 0.5) {
      setPosition((prev) => ({
        ...prev,
        left: prev.left + deltaLeft,
        top: prev.top + deltaTop,
      }));
    }
  }, [open, menuRef, setPosition]);
}

function parseParticipacionUnidad(rawUnidad: string): {
  unidad: string;
  codigoUnidad: string | null;
  porcentajeUnidad: number | null;
} {
  const trimmed = rawUnidad.trim();
  const match = trimmed.match(
    /^(?:Depto\s+)?(\d+(?:[.,]\d+)?)\s*%\s+([A-Za-z0-9-]+)$/i,
  );
  if (match) {
    const pct = Number(match[1].replace(",", "."));
    const codigo = match[2];
    return {
      unidad: codigo,
      codigoUnidad: codigo,
      porcentajeUnidad: Number.isFinite(pct) ? pct : null,
    };
  }
  return {
    unidad: trimmed,
    codigoUnidad: null,
    porcentajeUnidad: null,
  };
}

function ParticipacionCell({
  nombre,
  participaciones,
  porcentajeTotal,
}: {
  nombre: string;
  participaciones: ParticipacionDetalle[];
  porcentajeTotal: number;
}) {
  const instanceId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);

  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<TooltipPosition>({
    top: 0,
    left: 0,
    openUpward: false,
  });

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger || typeof window === "undefined") return;

    setPosition(
      computeAnchoredPosition({
        trigger,
        menu: tooltipRef.current,
        align: "left",
        fallbackWidth: PARTICIPACION_POPOVER_WIDTH,
        estimatedHeight: Math.max(84, participaciones.length * 44 + 44),
      }),
    );
  }, [participaciones.length]);

  useClampAnchoredPosition(open, tooltipRef, setPosition);

  const openNow = useCallback(() => {
    notifyHoverOpen(instanceId);
    updatePosition();
    setOpen(true);
  }, [instanceId, updatePosition]);

  const closeImmediate = useCallback(() => {
    setOpen(false);
  }, []);

  useHoverCloseOnOtherOpen(instanceId, closeImmediate);

  useEffect(() => {
    if (!open) return;

    const handleMouseDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        tooltipRef.current?.contains(target)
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

  if (participaciones.length === 0) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-[#e4e7ec] bg-[#f9fafb] px-2.5 py-1 text-xs text-[#667085]">
        <Building2 className="h-3.5 w-3.5 text-[#98a2b3]" />
        Sin asignar
      </span>
    );
  }

  return (
    <div
      className="relative inline-flex"
      onClick={(e) => e.stopPropagation()}
    >
      <button
        ref={triggerRef}
        data-table-portal="true"
        type="button"
        aria-expanded={open}
        aria-label={`Ver participacion de ${nombre}`}
        onClick={(e) => {
          e.stopPropagation();
          if (open) {
            closeImmediate();
          } else {
            openNow();
          }
        }}
        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors focus:outline-none ${
          open
            ? "border-[#465fff]/50 bg-[#ecf3ff] text-[#465fff]"
            : "border-[#e4e7ec] bg-white text-[#344054] hover:border-[#465fff]/40 hover:bg-[#ecf3ff]/40"
        }`}
      >
        <Building2
          className={`h-3.5 w-3.5 ${open ? "text-[#465fff]" : "text-[#667085]"}`}
        />
        <span className="tabular-nums">
          {participaciones.length}{" "}
          {participaciones.length === 1 ? "unidad" : "unidades"} ·{" "}
          {porcentajeTotal}%
        </span>
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={tooltipRef}
            role="tooltip"
            onClick={(e) => e.stopPropagation()}
            style={{
              position: "fixed",
              top: position.top,
              left: position.left,
              transform: position.openUpward ? "translateY(-100%)" : undefined,
            }}
            className="z-50 w-72 rounded-xl border border-[#e4e7ec] bg-white p-2 shadow-theme-lg"
          >
            <div className="mb-1.5 flex items-center justify-between gap-2 border-b border-[#f2f4f7] px-2 pb-1.5 text-[11px] font-medium text-[#667085]">
              <span className="truncate">{nombre}</span>
              <span className="shrink-0 tabular-nums">
                {porcentajeTotal}% del pool
              </span>
            </div>
            <div className="space-y-0.5">
              {participaciones.map((item) => (
                <Link
                  key={item.id}
                  href={
                    item.codigoUnidad
                      ? `/unidades/${item.codigoUnidad}`
                      : "/unidades"
                  }
                  onClick={() => closeImmediate()}
                  className="group flex items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-xs transition-colors hover:bg-[#f9fafb]"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-[#101828] transition-colors group-hover:text-[#465fff]">
                      {item.unidad}
                    </p>
                    {item.porcentajeUnidad !== null && (
                      <p className="text-[11px] text-[#667085]">
                        {item.porcentajeUnidad}% de la unidad
                      </p>
                    )}
                  </div>
                  <span className="shrink-0 rounded-md border border-[#e4e7ec] bg-[#f9fafb] px-1.5 py-0.5 text-[11px] font-medium text-[#344054] tabular-nums">
                    {item.porcentajePool}% pool
                  </span>
                </Link>
              ))}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}

const ESTADO_PAGO_OPTIONS: {
  value: EstadoPagoInversor;
  label: string;
  dotClass: string;
}[] = [
  { value: "Pagado", label: "Pagado", dotClass: "bg-[#12b76a]" },
  { value: "Pendiente", label: "Pendiente", dotClass: "bg-[#f79009]" },
];

function EstadoPagoHeaderAction({
  selectedCount,
  onSelectEstado,
}: {
  selectedCount: number;
  onSelectEstado: (nuevoEstado: EstadoPagoInversor) => void;
}) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<TooltipPosition>({
    top: 0,
    left: 0,
    openUpward: false,
  });

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger || typeof window === "undefined") return;
    setPosition(
      computeAnchoredPosition({
        trigger,
        menu: popoverRef.current,
        align: "left",
        fallbackWidth: 184,
        estimatedHeight: 112,
      }),
    );
  }, []);

  useClampAnchoredPosition(open, popoverRef, setPosition);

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

    const handleScrollOrResize = () => {
      setOpen(false);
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
        title="Cambiar estado de pago de los seleccionados"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Cambiar estado de pago para ${selectedCount} ${selectedCount === 1 ? "inversor seleccionado" : "inversores seleccionados"}`}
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
            aria-label={`Cambiar estado de pago para ${selectedCount} inversores`}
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
              {ESTADO_PAGO_OPTIONS.map((option) => (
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
  onEnviarLiquidacion,
}: {
  selectedCount: number;
  onEnviarLiquidacion: () => void;
}) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<TooltipPosition>({
    top: 0,
    left: 0,
    openUpward: false,
  });

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger || typeof window === "undefined") return;
    setPosition(
      computeAnchoredPosition({
        trigger,
        menu: popoverRef.current,
        align: "left",
        fallbackWidth: 212,
        estimatedHeight: 88,
      }),
    );
  }, []);

  useClampAnchoredPosition(open, popoverRef, setPosition);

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

    const handleScrollOrResize = () => {
      setOpen(false);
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
        aria-label={`Enviar notificacion a ${selectedCount} ${selectedCount === 1 ? "inversor seleccionado" : "inversores seleccionados"}`}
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
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onEnviarLiquidacion();
              }}
              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-normal normal-case tracking-normal text-[#344054] transition-colors hover:bg-[#f9fafb]"
            >
              <Mail className="h-3.5 w-3.5 shrink-0 text-[#465fff]" />
              <span>Enviar mail de liquidación</span>
            </button>
          </div>,
          document.body,
        )}
    </div>
  );
}

function EstadoPagoQuickSelect({
  estado,
  nombre,
  onSelect,
}: {
  estado: EstadoPagoInversor;
  nombre: string;
  onSelect: (nuevoEstado: EstadoPagoInversor) => void;
}) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<TooltipPosition>({
    top: 0,
    left: 0,
    openUpward: false,
  });

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger || typeof window === "undefined") return;
    setPosition(
      computeAnchoredPosition({
        trigger,
        menu: menuRef.current,
        align: "left",
        fallbackWidth: 160,
        estimatedHeight: 88,
      }),
    );
  }, []);

  useClampAnchoredPosition(open, menuRef, setPosition);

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
      setOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    const handleScrollOrResize = () => {
      setOpen(false);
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
  }, [open]);

  const pillClasses =
    estado === "Pagado"
      ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100/70"
      : "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100/70";

  return (
    <div className="relative inline-flex" onClick={(e) => e.stopPropagation()}>
      <button
        ref={triggerRef}
        data-table-portal="true"
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Cambiar estado de pago de ${nombre}`}
        onClick={(e) => {
          e.stopPropagation();
          if (open) {
            setOpen(false);
          } else {
            updatePosition();
            setOpen(true);
          }
        }}
        className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors focus:outline-none ${pillClasses}`}
      >
        <span>{estado}</span>
        <ChevronDown
          className={`h-3 w-3 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            aria-label={`Estado de pago para ${nombre}`}
            onClick={(e) => e.stopPropagation()}
            style={{
              top: position.top,
              left: position.left,
              transform: position.openUpward ? "translateY(-100%)" : undefined,
            }}
            className="fixed z-50 w-40 rounded-xl border border-[#e4e7ec] bg-white p-1.5 shadow-theme-lg"
          >
            {ESTADO_PAGO_OPTIONS.map((option) => {
              const isSelected = option.value === estado;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpen(false);
                    if (option.value !== estado) {
                      onSelect(option.value);
                    }
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-colors ${
                    isSelected
                      ? "bg-[#ecf3ff] text-[#1d2939]"
                      : "text-[#344054] hover:bg-[#f9fafb]"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${option.dotClass}`}
                    />
                    <span>{option.label}</span>
                  </span>
                  {isSelected && (
                    <Check className="h-3.5 w-3.5 shrink-0 text-[#465fff]" />
                  )}
                </button>
              );
            })}
          </div>,
          document.body,
        )}
    </div>
  );
}

type PagoFilter = "" | "Pagado" | "Pendiente";
type NotificacionFilter = "" | "Notificado" | "Sin notificar";
type ComprobanteFilter = "todos" | "con" | "sin";
type PdfFilter = "todos" | "generado" | "sin_generar";
type UnidadesFilter = "todas" | "una" | "varias";

type MailType = "liquidacion" | "cobro" | "comprobante";

type MailModalTarget =
  | { type: "single"; grupo: InversorAgrupado; mailType?: MailType }
  | {
      type: "batch";
      grupos: InversorAgrupado[];
      mailType: MailType;
      title?: string;
      subtitle?: string;
    }
  | null;

function formatARS(value: number): string {
  return `$${Math.round(value).toLocaleString("es-AR")}`;
}

function formatFechaEs(iso: string | null): string | null {
  if (!iso) return null;
  const parts = iso.split("-");
  if (parts.length !== 3) return iso;
  const [year, month, day] = parts;
  if (!year || !month || !day) return iso;
  return `${day}/${month}/${year}`;
}

const PAGO_FILTER_OPTIONS: { value: PagoFilter; label: string }[] = [
  { value: "", label: "Todos" },
  { value: "Pagado", label: "Pagado" },
  { value: "Pendiente", label: "Pendiente" },
];

const NOTIF_FILTER_OPTIONS: { value: NotificacionFilter; label: string }[] = [
  { value: "", label: "Todos" },
  { value: "Notificado", label: "Notificado" },
  { value: "Sin notificar", label: "Sin notificar" },
];

const COMPROBANTE_FILTER_OPTIONS: { value: ComprobanteFilter; label: string }[] =
  [
    { value: "todos", label: "Todos" },
    { value: "con", label: "Con comprobante" },
    { value: "sin", label: "Sin comprobante" },
  ];

const PDF_FILTER_OPTIONS: { value: PdfFilter; label: string }[] = [
  { value: "todos", label: "Todos" },
  { value: "generado", label: "Generado" },
  { value: "sin_generar", label: "Sin generar" },
];

const UNIDADES_FILTER_OPTIONS: { value: UnidadesFilter; label: string }[] = [
  { value: "todas", label: "Todas" },
  { value: "una", label: "1 unidad" },
  { value: "varias", label: "Varias (2+)" },
];

function FilterPillGroup<T extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <div className={className}>
      <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-[#667085]">
        {label}
      </p>
      <div className="flex flex-wrap gap-1.5">
        {options.map((option) => {
          const isActive = value === option.value;
          return (
            <button
              key={option.label}
              type="button"
              onClick={() => onChange(option.value)}
              className={`cursor-pointer rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                isActive
                  ? "border-[#465fff] bg-[#ecf3ff] text-[#465fff]"
                  : "border-[#e4e7ec] bg-white text-[#475467] hover:bg-[#f9fafb] hover:text-[#101828]"
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ToolbarFiltrosPopover({
  pagoFilter,
  onPagoFilterChange,
  notificacionFilter,
  onNotificacionFilterChange,
  comprobanteFilter,
  onComprobanteFilterChange,
  pdfFilter,
  onPdfFilterChange,
  unidadesFilter,
  onUnidadesFilterChange,
}: {
  pagoFilter: PagoFilter;
  onPagoFilterChange: (value: PagoFilter) => void;
  notificacionFilter: NotificacionFilter;
  onNotificacionFilterChange: (value: NotificacionFilter) => void;
  comprobanteFilter: ComprobanteFilter;
  onComprobanteFilterChange: (value: ComprobanteFilter) => void;
  pdfFilter: PdfFilter;
  onPdfFilterChange: (value: PdfFilter) => void;
  unidadesFilter: UnidadesFilter;
  onUnidadesFilterChange: (value: UnidadesFilter) => void;
}) {
  const instanceId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<TooltipPosition>({
    top: 0,
    left: 0,
    openUpward: false,
  });

  const activeCount =
    (pagoFilter !== "" ? 1 : 0) +
    (notificacionFilter !== "" ? 1 : 0) +
    (comprobanteFilter !== "todos" ? 1 : 0) +
    (pdfFilter !== "todos" ? 1 : 0) +
    (unidadesFilter !== "todas" ? 1 : 0);

  const clearTimer = useCallback(() => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger || typeof window === "undefined") return;
    setPosition(
      computeAnchoredPosition({
        trigger,
        menu: menuRef.current,
        align: "right",
        fallbackWidth: 320,
        estimatedHeight: 360,
      }),
    );
  }, []);

  const openNow = useCallback(() => {
    clearTimer();
    if (open) return;
    notifyHoverOpen(instanceId);
    updatePosition();
    setOpen(true);
  }, [clearTimer, instanceId, open, updatePosition]);

  const closeImmediate = useCallback(() => {
    clearTimer();
    setOpen(false);
  }, [clearTimer]);

  const closeDelayed = useCallback(() => {
    clearTimer();
    closeTimerRef.current = setTimeout(() => {
      setOpen(false);
    }, 140);
  }, [clearTimer]);

  useHoverCloseOnOtherOpen(instanceId, closeImmediate);

  useEffect(() => {
    return () => {
      clearTimer();
    };
  }, [clearTimer]);

  useClampAnchoredPosition(open, menuRef, setPosition);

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
      closeImmediate();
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
  }, [open, closeImmediate]);

  return (
    <>
      <button
        ref={triggerRef}
        data-table-portal="true"
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onMouseEnter={openNow}
        onMouseLeave={closeDelayed}
        onClick={() => {
          if (open) {
            closeImmediate();
          } else {
            openNow();
          }
        }}
        className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#e4e7ec] bg-white px-2.5 text-xs font-medium text-[#344054] transition-colors hover:bg-[#f9fafb] hover:text-[#101828]"
      >
        <SlidersHorizontal className="h-3.5 w-3.5 text-[#667085]" />
        <span>Filtros</span>
        {activeCount > 0 && (
          <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#465fff] px-1 text-[10px] font-semibold text-white tabular-nums">
            {activeCount}
          </span>
        )}
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            role="dialog"
            aria-label="Filtros de liquidaciones"
            onMouseEnter={openNow}
            onMouseLeave={closeDelayed}
            style={{
              top: position.top,
              left: position.left,
              transform: position.openUpward ? "translateY(-100%)" : undefined,
            }}
            className="fixed z-50 w-80 rounded-xl border border-[#e4e7ec] bg-white p-3.5 shadow-theme-lg"
          >
            <FilterPillGroup
              label="Estado de pago"
              options={PAGO_FILTER_OPTIONS}
              value={pagoFilter}
              onChange={onPagoFilterChange}
            />

            <FilterPillGroup
              label="Notificación"
              options={NOTIF_FILTER_OPTIONS}
              value={notificacionFilter}
              onChange={onNotificacionFilterChange}
              className="mt-3"
            />

            <FilterPillGroup
              label="Comprobante"
              options={COMPROBANTE_FILTER_OPTIONS}
              value={comprobanteFilter}
              onChange={onComprobanteFilterChange}
              className="mt-3"
            />

            <FilterPillGroup
              label="PDF de liquidación"
              options={PDF_FILTER_OPTIONS}
              value={pdfFilter}
              onChange={onPdfFilterChange}
              className="mt-3"
            />

            <FilterPillGroup
              label="Unidades"
              options={UNIDADES_FILTER_OPTIONS}
              value={unidadesFilter}
              onChange={onUnidadesFilterChange}
              className="mt-3"
            />

            {activeCount > 0 && (
              <div className="mt-3 flex justify-end border-t border-[#e4e7ec] pt-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onPagoFilterChange("");
                    onNotificacionFilterChange("");
                    onComprobanteFilterChange("todos");
                    onPdfFilterChange("todos");
                    onUnidadesFilterChange("todas");
                  }}
                  className="cursor-pointer text-xs font-medium text-[#667085] transition-colors hover:text-[#101828]"
                >
                  Limpiar
                </button>
              </div>
            )}
          </div>,
          document.body,
        )}
    </>
  );
}

function ToolbarAccionesMenu({
  selectedCount,
  inversoresCount,
  pagadosCount,
  hasCustomColumnOrder,
  onEnviarLiquidacion,
  onEnviarCobroRealizado,
  onGenerarPdf,
  onOpenAutomatizaciones,
  onExportCsv,
  onResetColumns,
}: {
  selectedCount: number;
  inversoresCount: number;
  pagadosCount: number;
  hasCustomColumnOrder: boolean;
  onEnviarLiquidacion: () => void;
  onEnviarCobroRealizado: () => void;
  onGenerarPdf: () => void;
  onOpenAutomatizaciones: () => void;
  onExportCsv: () => void;
  onResetColumns: () => void;
}) {
  const instanceId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<TooltipPosition>({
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
    setPosition(
      computeAnchoredPosition({
        trigger,
        menu: menuRef.current,
        align: "right",
        fallbackWidth: 256,
        estimatedHeight: 280,
      }),
    );
  }, []);

  const openNow = useCallback(() => {
    clearTimer();
    if (open) return;
    notifyHoverOpen(instanceId);
    updatePosition();
    setOpen(true);
  }, [clearTimer, instanceId, open, updatePosition]);

  const closeImmediate = useCallback(() => {
    clearTimer();
    setOpen(false);
  }, [clearTimer]);

  const closeDelayed = useCallback(() => {
    clearTimer();
    closeTimerRef.current = setTimeout(() => {
      setOpen(false);
    }, 140);
  }, [clearTimer]);

  useHoverCloseOnOtherOpen(instanceId, closeImmediate);

  useEffect(() => {
    return () => {
      clearTimer();
    };
  }, [clearTimer]);

  useClampAnchoredPosition(open, menuRef, setPosition);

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
      closeImmediate();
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
  }, [open, closeImmediate]);

  return (
    <>
      <button
        ref={triggerRef}
        data-table-portal="true"
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onMouseEnter={openNow}
        onMouseLeave={closeDelayed}
        onClick={() => {
          if (open) {
            closeImmediate();
          } else {
            openNow();
          }
        }}
        className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#e4e7ec] bg-white px-2.5 text-xs font-medium text-[#344054] transition-colors hover:bg-[#f9fafb] hover:text-[#101828]"
      >
        <span>Acciones</span>
        {selectedCount > 0 && (
          <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#465fff] px-1 text-[10px] font-semibold text-white tabular-nums">
            {selectedCount}
          </span>
        )}
        <ChevronDown
          className={`h-3.5 w-3.5 text-[#667085] transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            data-table-portal="true"
            role="menu"
            aria-label="Acciones de liquidaciones"
            onMouseEnter={openNow}
            onMouseLeave={closeDelayed}
            style={{
              top: position.top,
              left: position.left,
              transform: position.openUpward ? "translateY(-100%)" : undefined,
            }}
            className="fixed z-50 w-64 rounded-xl border border-[#e4e7ec] bg-white p-1.5 shadow-theme-lg"
          >
            <p className="px-2.5 pt-1 pb-1 text-[10px] font-semibold tracking-wider text-[#98a2b3] uppercase">
              Comunicaciones
            </p>
            <button
              type="button"
              role="menuitem"
              disabled={selectedCount === 0 && inversoresCount === 0}
              onClick={() => {
                closeImmediate();
                onEnviarLiquidacion();
              }}
              className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-colors ${
                selectedCount === 0 && inversoresCount === 0
                  ? "cursor-not-allowed text-[#98a2b3] opacity-60"
                  : "cursor-pointer text-[#344054] hover:bg-[#f9fafb] hover:text-[#101828]"
              }`}
            >
              <Mail className="h-3.5 w-3.5 shrink-0 text-[#667085]" />
              <span>Enviar mail de liquidación</span>
            </button>
            <button
              type="button"
              role="menuitem"
              disabled={selectedCount === 0 && pagadosCount === 0}
              onClick={() => {
                closeImmediate();
                onEnviarCobroRealizado();
              }}
              className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-colors ${
                selectedCount === 0 && pagadosCount === 0
                  ? "cursor-not-allowed text-[#98a2b3] opacity-60"
                  : "cursor-pointer text-[#344054] hover:bg-[#f9fafb] hover:text-[#101828]"
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#667085]" />
              <span>Enviar mail de pago realizado</span>
            </button>

            <div className="my-1.5 border-t border-[#f2f4f7]" />
            <p className="px-2.5 pt-0.5 pb-1 text-[10px] font-semibold tracking-wider text-[#98a2b3] uppercase">
              Herramientas
            </p>
            <button
              type="button"
              role="menuitem"
              disabled={selectedCount === 0 && inversoresCount === 0}
              onClick={() => {
                closeImmediate();
                onGenerarPdf();
              }}
              className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-colors ${
                selectedCount === 0 && inversoresCount === 0
                  ? "cursor-not-allowed text-[#98a2b3] opacity-60"
                  : "cursor-pointer text-[#344054] hover:bg-[#f9fafb] hover:text-[#101828]"
              }`}
            >
              <FileText className="h-3.5 w-3.5 shrink-0 text-[#667085]" />
              <span>Generar comprobante PDF</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                closeImmediate();
                onOpenAutomatizaciones();
              }}
              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-[#344054] transition-colors hover:bg-[#f9fafb] hover:text-[#101828]"
            >
              <Zap className="h-3.5 w-3.5 shrink-0 text-[#667085]" />
              <span>Automatizaciones</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                closeImmediate();
                onExportCsv();
              }}
              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-[#344054] transition-colors hover:bg-[#f9fafb] hover:text-[#101828]"
            >
              <Download className="h-3.5 w-3.5 shrink-0 text-[#667085]" />
              <span>Exportar resumen (CSV)</span>
            </button>
            {hasCustomColumnOrder && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  closeImmediate();
                  onResetColumns();
                }}
                className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-[#344054] transition-colors hover:bg-[#f9fafb] hover:text-[#101828]"
              >
                <RotateCcw className="h-3.5 w-3.5 shrink-0 text-[#667085]" />
                <span>Restablecer columnas</span>
              </button>
            )}
          </div>,
          document.body,
        )}
    </>
  );
}

export function LiquidacionesMesTable({
  resumenMes,
  inversoresLiquidacion,
  onRegistrarPago,
  onCambiarEstadoPago,
  onMarcarMailEnviado,
}: LiquidacionesMesTableProps) {
  const {
    desarrolloActual,
    deducciones,
    gastosExtraMes,
    actualizarPreferenciaInversor,
  } = useSurData();

  const pendienteCobrarMes = Math.max(
    0,
    resumenMes.facturadoTotal - resumenMes.cobradoNeto,
  );

  const gastosExtraItemsMes = useMemo(
    () =>
      gastosExtraMes
        .filter(
          (g) =>
            getAlicuotaKey(g) === null && (g.frecuencia ?? "Unico") === "Unico",
        )
        .map((g) => ({
          concepto: g.concepto,
          categoria: g.categoria,
          depto: g.depto,
          monto: calcularMontoGastoMes(g, resumenMes.cobradoNeto),
        })),
    [gastosExtraMes, resumenMes.cobradoNeto],
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [pagoFilter, setPagoFilter] = useState<PagoFilter>("");
  const [notificacionFilter, setNotificacionFilter] =
    useState<NotificacionFilter>("");
  const [comprobanteFilter, setComprobanteFilter] =
    useState<ComprobanteFilter>("todos");
  const [pdfFilter, setPdfFilter] = useState<PdfFilter>("todos");
  const [unidadesFilter, setUnidadesFilter] = useState<UnidadesFilter>("todas");
  const [mailModalTarget, setMailModalTarget] =
    useState<MailModalTarget>(null);
  const [showMailFullPreview, setShowMailFullPreview] = useState(false);
  const [mailPreviewKey, setMailPreviewKey] = useState<string | null>(null);
  const [attachPdf, setAttachPdf] = useState(true);
  const [emailModalTab, setEmailModalTab] = useState<"email" | "pdf">("email");
  const [savedComentarios, setSavedComentarios] = useState<
    Record<string, string | null>
  >({});
  const [mailAdditionalComment, setMailAdditionalComment] = useState("");
  const [isSendingMail, setIsSendingMail] = useState(false);
  const [mailSendError, setMailSendError] = useState<string | null>(null);

  const getComentarioKey = useCallback(
    (inversorId: string) =>
      `${desarrolloActual.id}::${resumenMes.mes}::${inversorId}`,
    [desarrolloActual.id, resumenMes.mes],
  );

  const getPdfPersistKey = useCallback(
    (groupKey: string) =>
      `${desarrolloActual.id}::${resumenMes.mes}::${groupKey}`,
    [desarrolloActual.id, resumenMes.mes],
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

  const previewGrupo = useMemo(() => {
    if (!mailModalTarget) return null;
    if (mailModalTarget.type === "single") return mailModalTarget.grupo;
    return (
      mailModalTarget.grupos.find((g) => g.key === mailPreviewKey) ??
      mailModalTarget.grupos[0] ??
      null
    );
  }, [mailModalTarget, mailPreviewKey]);

  const closeMailModal = useCallback(() => {
    setMailModalTarget(null);
    setShowMailFullPreview(false);
    setMailPreviewKey(null);
    setEmailModalTab("email");
    setAttachPdf(true);
    setMailAdditionalComment("");
    setMailSendError(null);
    setIsSendingMail(false);
  }, []);

  const openMailModal = useCallback(
    (target: MailModalTarget) => {
      setShowMailFullPreview(false);
      setMailSendError(null);
      setIsSendingMail(false);
      if (target?.type === "single") {
        setMailAdditionalComment(
          getEffectiveComentario(
            target.grupo.inversorIds,
            target.grupo.comentarioAdicional,
          ),
        );
      } else {
        setMailAdditionalComment("");
      }
      setMailModalTarget(target);
    },
    [getEffectiveComentario],
  );

  const handleToggleAttachPdf = useCallback((next: boolean) => {
    setAttachPdf(next);
    if (!next) {
      setEmailModalTab("email");
    }
  }, []);

  const pdfPreviewData = useMemo(() => {
    if (!mailModalTarget || !previewGrupo || !attachPdf) {
      return null;
    }

    const activeMailType: MailType = mailModalTarget.mailType ?? "liquidacion";
    const { blob, fileName } = buildLiquidacionPdf({
      desarrolloNombre: desarrolloActual.nombre,
      fideicomiso: desarrolloActual.fideicomiso,
      ubicacion: desarrolloActual.ubicacion,
      resumen: resumenMes,
      deducciones,
      inversorNombre: previewGrupo.nombre,
      inversorEmail: previewGrupo.email,
      banco: previewGrupo.banco,
      cbu: previewGrupo.cbu,
      porcentajeTotal: previewGrupo.porcentajeTotal,
      unidadesLabel: previewGrupo.unidades.join(", "),
      montoLiquidarTotal: previewGrupo.montoLiquidarTotal,
      estadoPago: previewGrupo.estadoPago,
      mailType: activeMailType === "liquidacion" ? "liquidacion" : "cobro",
      gastosExtraItems: gastosExtraItemsMes,
      pendienteCobrarMes,
      comentarioAdicional: mailAdditionalComment.trim() || undefined,
    });

    return {
      url: URL.createObjectURL(blob),
      fileName,
      sizeKb: Math.max(1, Math.round(blob.size / 1024)),
    };
  }, [
    attachPdf,
    deducciones,
    desarrolloActual.fideicomiso,
    desarrolloActual.nombre,
    desarrolloActual.ubicacion,
    gastosExtraItemsMes,
    mailAdditionalComment,
    mailModalTarget,
    pendienteCobrarMes,
    previewGrupo,
    resumenMes,
  ]);

  const pdfPreviewUrl = pdfPreviewData?.url ?? null;
  const pdfFileName = pdfPreviewData?.fileName ?? "";
  const pdfSizeKb = pdfPreviewData?.sizeKb ?? 0;

  useEffect(() => {
    if (!pdfPreviewUrl) return;
    return () => {
      URL.revokeObjectURL(pdfPreviewUrl);
    };
  }, [pdfPreviewUrl]);
  const [autoModalOpen, setAutoModalOpen] = useState(false);
  const [autoConfig, setAutoConfig] = useState<AutomatizacionesConfig>(
    DEFAULT_AUTOMATIZACIONES_CONFIG,
  );
  const [bulkSelection, setBulkSelection] = useState<{
    mes: MesPool;
    keys: string[];
  }>({ mes: resumenMes.mes, keys: [] });

  const [sortKey, setSortKey] = useState<ColumnId | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  const columnOrder = useSyncExternalStore(
    subscribeColumnOrder,
    getColumnOrderSnapshot,
    getColumnOrderServerSnapshot,
  );
  const [draggedCol, setDraggedCol] = useState<ColumnId | null>(null);
  const [dragOverCol, setDragOverCol] = useState<ColumnId | null>(null);

  const hasCustomColumnOrder = useMemo(
    () => columnOrder.some((col, idx) => col !== DEFAULT_COLUMN_ORDER[idx]),
    [columnOrder],
  );

  const reorderColumns = useCallback(
    (sourceId: ColumnId, targetId: ColumnId) => {
      if (sourceId === targetId) return;
      const current = getColumnOrderSnapshot();
      const fromIndex = current.indexOf(sourceId);
      const toIndex = current.indexOf(targetId);
      if (fromIndex === -1 || toIndex === -1) return;
      const next = [...current];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      notifyColumnOrderChange();
    },
    [],
  );

  const handleSort = useCallback(
    (key: ColumnId) => {
      if (sortKey !== key) {
        setSortKey(key);
        setSortDir("asc");
      } else if (sortDir === "asc") {
        setSortDir("desc");
      } else {
        setSortKey(null);
        setSortDir("asc");
      }
    },
    [sortKey, sortDir],
  );

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [copiedCbuKey, setCopiedCbuKey] = useState<string | null>(null);
  const [dragOverComprobanteKey, setDragOverComprobanteKey] = useState<
    string | null
  >(null);
  const [comprobantesByKey, setComprobantesByKey] = useState<
    Record<string, ComprobanteAdjunto>
  >({});
  const [generatedLiquidacionPdfByKey, setGeneratedLiquidacionPdfByKey] =
    useState<Record<string, GeneratedPdfEntry>>({});
  useEffect(() => {
    setGeneratedLiquidacionPdfByKey(readGeneratedPdfStore());
  }, []);
  const [previewComprobante, setPreviewComprobante] = useState<{
    key: string;
    nombre: string;
    adjunto: ComprobanteAdjunto;
  } | null>(null);
  const [whatsappSentByKey, setWhatsappSentByKey] = useState<
    Record<string, string>
  >({});
  const [docHoverTooltip, setDocHoverTooltip] = useState<{
    text: string;
    rect: {
      top: number;
      bottom: number;
      left: number;
      right: number;
      width: number;
    };
  } | null>(null);
  const showDocHoverTooltip = (el: HTMLElement, text: string) => {
    const r = el.getBoundingClientRect();
    setDocHoverTooltip({
      text,
      rect: {
        top: r.top,
        bottom: r.bottom,
        left: r.left,
        right: r.right,
        width: r.width,
      },
    });
  };
  const [docConfirmTooltip, setDocConfirmTooltip] = useState<{
    action:
      | "generate_pdf"
      | "remove_liquidacion"
      | "remove_comprobante"
      | "send_whatsapp";
    key: string;
    grupo: InversorAgrupado;
    title: string;
    anchorRect: { top: number; bottom: number; left: number; right: number };
  } | null>(null);
  const docConfirmTooltipRef = useRef<HTMLDivElement>(null);
  const [docConfirmPosition, setDocConfirmPosition] = useState<TooltipPosition>(
    {
      top: 0,
      left: 0,
      openUpward: false,
    },
  );

  useLayoutEffect(() => {
    if (!docConfirmTooltip || typeof window === "undefined") return;
    setDocConfirmPosition(
      computeAnchoredPositionFromRect({
        rect: docConfirmTooltip.anchorRect,
        menu: docConfirmTooltipRef.current,
        align: "right",
        fallbackWidth: 240,
        estimatedHeight: 96,
      }),
    );
  }, [docConfirmTooltip]);

  useClampAnchoredPosition(
    Boolean(docConfirmTooltip),
    docConfirmTooltipRef,
    setDocConfirmPosition,
  );

  useEffect(() => {
    if (!docConfirmTooltip) return;

    const handleMouseDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (docConfirmTooltipRef.current?.contains(target)) {
        return;
      }
      setDocConfirmTooltip(null);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setDocConfirmTooltip(null);
      }
    };

    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [docConfirmTooltip]);

  const notificacionCellRefs = useRef<Map<string, HTMLTableCellElement>>(
    new Map(),
  );
  const comprobanteCellRefs = useRef<Map<string, HTMLTableCellElement>>(
    new Map(),
  );

  const [postComprobantePrompt, setPostComprobantePrompt] = useState<{
    key: string;
    grupo: InversorAgrupado;
    anchorRect: { top: number; bottom: number; left: number; right: number };
  } | null>(null);
  const postComprobantePromptRef = useRef<HTMLDivElement>(null);
  const [postComprobantePosition, setPostComprobantePosition] =
    useState<TooltipPosition>({
      top: 0,
      left: 0,
      openUpward: false,
    });

  useLayoutEffect(() => {
    if (!postComprobantePrompt || typeof window === "undefined") return;
    setPostComprobantePosition(
      computeAnchoredPositionFromRect({
        rect: postComprobantePrompt.anchorRect,
        menu: postComprobantePromptRef.current,
        align: "right",
        fallbackWidth: 280,
        estimatedHeight: 112,
      }),
    );
  }, [postComprobantePrompt]);

  useClampAnchoredPosition(
    Boolean(postComprobantePrompt),
    postComprobantePromptRef,
    setPostComprobantePosition,
  );

  useEffect(() => {
    if (!postComprobantePrompt) return;

    const handleMouseDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (postComprobantePromptRef.current?.contains(target)) {
        return;
      }
      setPostComprobantePrompt(null);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setPostComprobantePrompt(null);
      }
    };

    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [postComprobantePrompt]);

  const [prefPopover, setPrefPopover] = useState<{
    key: string;
    grupo: InversorAgrupado;
    anchorRect: { top: number; bottom: number; left: number; right: number };
  } | null>(null);
  const prefPopoverRef = useRef<HTMLDivElement>(null);
  const [prefPopoverPosition, setPrefPopoverPosition] =
    useState<TooltipPosition>({
      top: 0,
      left: 0,
      openUpward: false,
    });

  useLayoutEffect(() => {
    if (!prefPopover || typeof window === "undefined") return;
    setPrefPopoverPosition(
      computeAnchoredPositionFromRect({
        rect: prefPopover.anchorRect,
        menu: prefPopoverRef.current,
        align: "right",
        fallbackWidth: 184,
        estimatedHeight: 120,
      }),
    );
  }, [prefPopover]);

  useClampAnchoredPosition(
    Boolean(prefPopover),
    prefPopoverRef,
    setPrefPopoverPosition,
  );

  useEffect(() => {
    if (!prefPopover) return;

    const handleMouseDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (prefPopoverRef.current?.contains(target)) {
        return;
      }
      setPrefPopover(null);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setPrefPopover(null);
      }
    };

    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [prefPopover]);
  const [previewPdf, setPreviewPdf] = useState<{
    nombre: string;
    periodo: string;
    fileName: string;
    url: string;
    isManagedUrl?: boolean;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const uploadTargetKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!previewPdf?.url || previewPdf.isManagedUrl) return;
    const urlToRevoke = previewPdf.url;
    return () => {
      URL.revokeObjectURL(urlToRevoke);
    };
  }, [previewPdf?.url, previewPdf?.isManagedUrl]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  const handleOpenComprobantePicker = useCallback((comprobanteKey: string) => {
    uploadTargetKeyRef.current = comprobanteKey;
    fileInputRef.current?.click();
  }, []);

  const handleRemoveComprobante = useCallback((comprobanteKey: string) => {
    setComprobantesByKey((prev) => {
      const existing = prev[comprobanteKey];
      if (!existing) return prev;
      if (existing.url.startsWith("blob:")) {
        URL.revokeObjectURL(existing.url);
      }
      if (existing.id) {
        void fetch(`/api/comprobantes/${encodeURIComponent(existing.id)}`, {
          method: "DELETE",
        }).catch((err) => {
          console.error("[LiquidacionesMesTable] Error eliminando comprobante:", err);
        });
      }
      const next = { ...prev };
      delete next[comprobanteKey];
      return next;
    });
  }, []);

  const handleRemoveLiquidacionDoc = useCallback((docKey: string) => {
    setGeneratedLiquidacionPdfByKey((prev) => {
      if (!prev[docKey]) return prev;
      const next = { ...prev };
      delete next[docKey];
      writeGeneratedPdfStore(next);
      return next;
    });
  }, []);

  const openLiquidacionPdfPreview = useCallback(
    (g: InversorAgrupado) => {
      const { blob, fileName } = buildLiquidacionPdf({
        desarrolloNombre: desarrolloActual.nombre,
        fideicomiso: desarrolloActual.fideicomiso,
        ubicacion: desarrolloActual.ubicacion,
        resumen: resumenMes,
        deducciones,
        inversorNombre: g.nombre,
        inversorEmail: g.email,
        banco: g.banco,
        cbu: g.cbu,
        porcentajeTotal: g.porcentajeTotal,
        unidadesLabel: g.unidades.join(", "),
        montoLiquidarTotal: g.montoLiquidarTotal,
        estadoPago: g.estadoPago,
        mailType: g.estadoPago === "Pagado" ? "cobro" : "liquidacion",
        gastosExtraItems: gastosExtraItemsMes,
        pendienteCobrarMes,
        comentarioAdicional:
          getEffectiveComentario(g.inversorIds, g.comentarioAdicional) ||
          undefined,
      });
      const url = URL.createObjectURL(blob);
      setPreviewPdf({
        nombre: g.nombre,
        periodo: resumenMes.mes,
        fileName,
        url,
        isManagedUrl: false,
      });
    },
    [
      deducciones,
      desarrolloActual.fideicomiso,
      desarrolloActual.nombre,
      desarrolloActual.ubicacion,
      gastosExtraItemsMes,
      getEffectiveComentario,
      pendienteCobrarMes,
      resumenMes,
    ],
  );

  useEffect(() => {
    if (!copiedCbuKey) return;
    const timer = setTimeout(() => {
      setCopiedCbuKey(null);
    }, 1600);
    return () => clearTimeout(timer);
  }, [copiedCbuKey]);

  const handleResetColumns = useCallback(() => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
    notifyColumnOrderChange();
    showToast("Orden de columnas restablecido.");
  }, [showToast]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => {
      setToastMessage(null);
    }, 3200);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const inversoresAgrupados = useMemo<InversorAgrupado[]>(() => {
    const result: InversorAgrupado[] = [];
    const gruposMap = new Map<string, InversorAgrupado>();

    for (const inv of inversoresLiquidacion) {
      const normalizedCuit = (inv.cuit ?? "").replace(/\D/g, "");
      const normalizedEmail = (inv.email ?? "").trim().toLowerCase();
      const normalizedName = (inv.nombre ?? "").trim().toLowerCase();
      const key = normalizedCuit
        ? `cuit:${normalizedCuit}`
        : normalizedEmail
          ? `email:${normalizedEmail}`
          : normalizedName
            ? `name:${normalizedName}`
            : inv.id;
      const parsedUnidad = inv.unidad
        ? parseParticipacionUnidad(inv.unidad)
        : null;
      const participacion: ParticipacionDetalle | null = parsedUnidad
        ? {
            id: inv.id,
            unidad: parsedUnidad.unidad,
            codigoUnidad: parsedUnidad.codigoUnidad,
            porcentajePool: inv.porcentaje,
            porcentajeUnidad: parsedUnidad.porcentajeUnidad,
          }
        : null;

      const existing = gruposMap.get(key);
      if (!existing) {
        const grupo: InversorAgrupado = {
          key,
          id: inv.id,
          inversorIds: [inv.id],
          nombre: inv.nombre,
          email: inv.email,
          cbu: inv.cbu,
          banco: inv.banco,
          unidades: inv.unidad ? [inv.unidad] : [],
          participaciones: participacion ? [participacion] : [],
          porcentajeTotal: inv.porcentaje,
          montoLiquidarTotal: inv.montoLiquidar,
          estadoPago: inv.estadoPago,
          codigoTxn: inv.codigoTxn,
          fechaPago: inv.fechaPago,
          mailEnviado: Boolean(inv.mailEnviado),
          fechaMailEnviado: inv.fechaMailEnviado ?? null,
          preferenciaNotificacion: inv.preferenciaNotificacion ?? "ambos",
          comentarioAdicional: inv.comentarioAdicional ?? null,
        };
        gruposMap.set(key, grupo);
        result.push(grupo);
      } else {
        existing.inversorIds.push(inv.id);
        if (!existing.cbu && inv.cbu) {
          existing.cbu = inv.cbu;
        }
        if (!existing.banco && inv.banco) {
          existing.banco = inv.banco;
        }
        if (inv.unidad && !existing.unidades.includes(inv.unidad)) {
          existing.unidades.push(inv.unidad);
        }
        if (participacion) {
          existing.participaciones.push(participacion);
        }
        existing.porcentajeTotal =
          Math.round((existing.porcentajeTotal + inv.porcentaje) * 100) / 100;
        existing.montoLiquidarTotal += inv.montoLiquidar;
        existing.estadoPago =
          existing.estadoPago === "Pagado" && inv.estadoPago === "Pagado"
            ? "Pagado"
            : "Pendiente";
        if (!existing.codigoTxn && inv.codigoTxn) {
          existing.codigoTxn = inv.codigoTxn;
        }
        if (!existing.fechaPago && inv.fechaPago) {
          existing.fechaPago = inv.fechaPago;
        }
        existing.mailEnviado =
          existing.mailEnviado && Boolean(inv.mailEnviado);
        if (!existing.fechaMailEnviado && inv.fechaMailEnviado) {
          existing.fechaMailEnviado = inv.fechaMailEnviado;
        }
        if (!existing.comentarioAdicional && inv.comentarioAdicional?.trim()) {
          existing.comentarioAdicional = inv.comentarioAdicional;
        }
      }
    }

    return result.filter(
      (g) => !(g.porcentajeTotal <= 0 && g.unidades.length === 0),
    );
  }, [inversoresLiquidacion]);

  useEffect(() => {
    let cancelled = false;
    async function hydrateAutomatizaciones() {
      try {
        const res = await fetch(
          `/api/automatizaciones?id=${encodeURIComponent(desarrolloActual.id)}`,
          { cache: "no-store" },
        );
        if (!res.ok) return;
        const data = (await res.json()) as {
          ok?: boolean;
          automatizacion?: { config?: AutomatizacionesConfig } | null;
        };
        if (!cancelled && data.ok && data.automatizacion?.config) {
          setAutoConfig(data.automatizacion.config);
        }
      } catch {
        // Fallback a configuracion por defecto
      }
    }
    void hydrateAutomatizaciones();
    return () => {
      cancelled = true;
    };
  }, [desarrolloActual.id]);

  useEffect(() => {
    let cancelled = false;
    const inversorIdToGrupoKey = new Map<string, string>();
    for (const g of inversoresAgrupados) {
      for (const id of g.inversorIds) {
        inversorIdToGrupoKey.set(id, g.key);
      }
    }

    async function hydrateMesPersistence() {
      try {
        const [compRes, pagosRes] = await Promise.all([
          fetch(
            `/api/comprobantes?desarrolloId=${encodeURIComponent(desarrolloActual.id)}&mes=${encodeURIComponent(resumenMes.mes)}`,
            { cache: "no-store" },
          ),
          fetch(
            `/api/pagos?desarrolloId=${encodeURIComponent(desarrolloActual.id)}&mes=${encodeURIComponent(resumenMes.mes)}`,
            { cache: "no-store" },
          ),
        ]);

        if (!cancelled && compRes.ok) {
          const compData = (await compRes.json()) as {
            ok?: boolean;
            comprobantes?: Array<{
              id: string;
              mes: string;
              inversorId: string;
              fileName: string;
              mimeType: string;
              sizeLabel: string;
              url: string;
            }>;
          };
          if (compData.ok && Array.isArray(compData.comprobantes)) {
            setComprobantesByKey((prev) => {
              const next = { ...prev };
              for (const c of compData.comprobantes ?? []) {
                const gKey = inversorIdToGrupoKey.get(c.inversorId) ?? c.inversorId;
                const fullKey = `${c.mes}::${gKey}`;
                next[fullKey] = {
                  id: c.id,
                  name: c.fileName,
                  sizeLabel: c.sizeLabel,
                  url: c.url,
                  type: c.mimeType,
                };
              }
              return next;
            });
          }
        }

        if (!cancelled && pagosRes.ok) {
          const pagosData = (await pagosRes.json()) as {
            ok?: boolean;
            pagos?: Array<{
              mes: string;
              inversorId: string;
              whatsappEnviado: boolean;
              fechaWhatsappEnviado: string | null;
              comentarioAdicional?: string | null;
            }>;
          };
          if (pagosData.ok && Array.isArray(pagosData.pagos)) {
            setWhatsappSentByKey((prev) => {
              const next = { ...prev };
              for (const p of pagosData.pagos ?? []) {
                if (p.whatsappEnviado && p.fechaWhatsappEnviado) {
                  const gKey = inversorIdToGrupoKey.get(p.inversorId) ?? p.inversorId;
                  next[`${p.mes}::${gKey}`] = p.fechaWhatsappEnviado;
                }
              }
              return next;
            });
            setSavedComentarios((prev) => {
              const next = { ...prev };
              for (const p of pagosData.pagos ?? []) {
                if (p.comentarioAdicional !== undefined) {
                  const key = `${desarrolloActual.id}::${p.mes}::${p.inversorId}`;
                  next[key] = p.comentarioAdicional ?? null;
                }
              }
              return next;
            });
          }
        }
      } catch {
        // Fallback silencioso
      }
    }

    void hydrateMesPersistence();
    return () => {
      cancelled = true;
    };
  }, [desarrolloActual.id, resumenMes.mes, inversoresAgrupados]);

  const unnotifiedGrupos = useMemo(
    () => inversoresAgrupados.filter((g) => !g.mailEnviado),
    [inversoresAgrupados],
  );
  const unnotifiedCount = unnotifiedGrupos.length;
  const pagadosGrupos = useMemo(
    () => inversoresAgrupados.filter((g) => g.estadoPago === "Pagado"),
    [inversoresAgrupados],
  );
  const pagadosCount = pagadosGrupos.length;

  const filteredGrupos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return inversoresAgrupados.filter((g) => {
      if (pagoFilter && g.estadoPago !== pagoFilter) return false;
      if (notificacionFilter === "Notificado" && !g.mailEnviado) return false;
      if (notificacionFilter === "Sin notificar" && g.mailEnviado) return false;
      const comprobanteKey = `${resumenMes.mes}::${g.key}`;
      if (comprobanteFilter !== "todos") {
        const hasComprobante = Boolean(comprobantesByKey[comprobanteKey]);
        if (comprobanteFilter === "con" && !hasComprobante) return false;
        if (comprobanteFilter === "sin" && hasComprobante) return false;
      }
      if (pdfFilter !== "todos") {
        const hasPdf = Boolean(
          generatedLiquidacionPdfByKey[getPdfPersistKey(g.key)],
        );
        if (pdfFilter === "generado" && !hasPdf) return false;
        if (pdfFilter === "sin_generar" && hasPdf) return false;
      }
      if (unidadesFilter === "una" && g.unidades.length !== 1) return false;
      if (unidadesFilter === "varias" && g.unidades.length <= 1) return false;
      if (!q) return true;
      return (
        g.nombre.toLowerCase().includes(q) ||
        g.email.toLowerCase().includes(q) ||
        g.unidades.some((u) => u.toLowerCase().includes(q))
      );
    });
  }, [
    inversoresAgrupados,
    searchQuery,
    pagoFilter,
    notificacionFilter,
    comprobanteFilter,
    pdfFilter,
    unidadesFilter,
    resumenMes.mes,
    comprobantesByKey,
    generatedLiquidacionPdfByKey,
    getPdfPersistKey,
  ]);

  const sortedGrupos = useMemo(() => {
    if (!sortKey) return filteredGrupos;
    const dir = sortDir === "asc" ? 1 : -1;
    return [...filteredGrupos].sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case "inversor":
          cmp = a.nombre.localeCompare(b.nombre, "es");
          break;
        case "participacion":
          cmp =
            a.porcentajeTotal - b.porcentajeTotal ||
            a.participaciones.length - b.participaciones.length ||
            a.nombre.localeCompare(b.nombre, "es");
          break;
        case "banco":
          cmp = a.banco.localeCompare(b.banco, "es");
          break;
        case "importe":
          cmp = a.montoLiquidarTotal - b.montoLiquidarTotal;
          break;
        case "estadoPago":
          cmp = a.estadoPago.localeCompare(b.estadoPago, "es");
          break;
        case "liquidacionPdf":
          cmp =
            Number(
              Boolean(generatedLiquidacionPdfByKey[getPdfPersistKey(a.key)]),
            ) -
            Number(
              Boolean(generatedLiquidacionPdfByKey[getPdfPersistKey(b.key)]),
            );
          break;
        case "comprobante":
          cmp =
            Number(Boolean(comprobantesByKey[`${resumenMes.mes}::${a.key}`])) -
            Number(Boolean(comprobantesByKey[`${resumenMes.mes}::${b.key}`]));
          break;
        case "notificacion":
          cmp = Number(a.mailEnviado) - Number(b.mailEnviado);
          break;
      }
      return cmp * dir;
    });
  }, [
    comprobantesByKey,
    filteredGrupos,
    generatedLiquidacionPdfByKey,
    getPdfPersistKey,
    resumenMes.mes,
    sortDir,
    sortKey,
  ]);

  const selectedGroupKeys = useMemo(
    () => (bulkSelection.mes === resumenMes.mes ? bulkSelection.keys : []),
    [bulkSelection.keys, bulkSelection.mes, resumenMes.mes],
  );
  const selectedKeySet = useMemo(
    () => new Set(selectedGroupKeys),
    [selectedGroupKeys],
  );

  const visibleGroupKeys = filteredGrupos.map((g) => g.key);
  const orderedGroupKeys = useMemo(
    () => sortedGrupos.map((g) => g.key),
    [sortedGrupos],
  );

  const handleChangeSelected = useCallback(
    (next: Set<string>) => {
      setBulkSelection({
        mes: resumenMes.mes,
        keys: Array.from(next),
      });
    },
    [resumenMes.mes],
  );

  const {
    isDragging: isDragSelecting,
    getCellProps: getDragCellProps,
    getRowProps: getDragRowProps,
  } = useDragSelect({
    orderedKeys: orderedGroupKeys,
    selectedKeys: selectedKeySet,
    onChangeSelected: handleChangeSelected,
  });

  const allSelected =
    visibleGroupKeys.length > 0 &&
    visibleGroupKeys.every((k) => selectedKeySet.has(k));
  const someSelected = selectedGroupKeys.length > 0 && !allSelected;

  const selectedGrupos = useMemo(() => {
    const keySet = new Set(selectedGroupKeys);
    return inversoresAgrupados.filter((g) => keySet.has(g.key));
  }, [inversoresAgrupados, selectedGroupKeys]);

  const toggleSelectAll = () => {
    setBulkSelection({
      mes: resumenMes.mes,
      keys: allSelected ? [] : visibleGroupKeys,
    });
  };

  const toggleSelectGrupo = (key: string) => {
    setBulkSelection((prev) => {
      const current = prev.mes === resumenMes.mes ? prev.keys : [];
      const exists = current.includes(key);
      return {
        mes: resumenMes.mes,
        keys: exists ? current.filter((k) => k !== key) : [...current, key],
      };
    });
  };

  const tableContainerRef = useRef<HTMLDivElement>(null);

  const clearSelection = useCallback(() => {
    setBulkSelection({ mes: resumenMes.mes, keys: [] });
  }, [resumenMes.mes]);

  useEffect(() => {
    if (
      selectedGroupKeys.length === 0 ||
      mailModalTarget !== null ||
      autoModalOpen
    ) {
      return;
    }

    const handleMouseDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (tableContainerRef.current?.contains(target)) return;
      const targetElement =
        target instanceof Element ? target : target.parentElement;
      if (targetElement?.closest('[data-table-portal="true"], [role="dialog"]')) {
        return;
      }
      clearSelection();
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (
        document.querySelector(
          '[data-table-portal="true"], [role="dialog"]',
        )
      ) {
        return;
      }
      clearSelection();
    };

    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [
    autoModalOpen,
    clearSelection,
    mailModalTarget,
    selectedGroupKeys.length,
  ]);

  const handleBulkEstadoPagoChange = useCallback(
    (nuevoEstado: EstadoPagoInversor) => {
      if (selectedGrupos.length === 0) return;
      for (const g of selectedGrupos) {
        for (const id of g.inversorIds) {
          if (nuevoEstado === "Pagado") {
            onRegistrarPago(id, undefined, resumenMes.mes);
          } else {
            onCambiarEstadoPago(id, "Pendiente");
          }
        }
      }
      clearSelection();
      if (nuevoEstado === "Pagado") {
        showToast(
          selectedGrupos.length === 1
            ? `Pago registrado para ${selectedGrupos[0].nombre}`
            : `Se registró el pago de ${selectedGrupos.length} inversores.`,
        );
      } else {
        showToast(
          selectedGrupos.length === 1
            ? `Liquidacion de ${selectedGrupos[0].nombre} marcada como Pendiente`
            : `Se marcaron ${selectedGrupos.length} inversores como Pendiente.`,
        );
      }
    },
    [
      clearSelection,
      onCambiarEstadoPago,
      onRegistrarPago,
      resumenMes.mes,
      selectedGrupos,
      showToast,
    ],
  );

  const handleBulkEnviarLiquidacion = useCallback(() => {
    if (selectedGrupos.length === 0) return;
    openMailModal({
      type: "batch",
      mailType: "liquidacion",
      grupos: selectedGrupos,
      title: "Enviar mail de liquidación",
      subtitle: "seleccionados",
    });
  }, [openMailModal, selectedGrupos]);

  const handleRegistrarPago = useCallback(
    (g: InversorAgrupado) => {
      for (const id of g.inversorIds) {
        onRegistrarPago(id, undefined, resumenMes.mes);
      }
      showToast(`Pago registrado para ${g.nombre}`);
    },
    [onRegistrarPago, resumenMes.mes, showToast],
  );

  const attachComprobanteFile = useCallback(
    (comprobanteKey: string, file: File) => {
      const isValidFile =
        file.type.startsWith("image/") ||
        file.type === "application/pdf" ||
        /\.(pdf|png|jpe?g|webp|gif)$/i.test(file.name);

      if (!isValidFile) {
        showToast("Formato no válido. Adjuntá un PDF o imagen.");
        return;
      }

      const url = URL.createObjectURL(file);
      const sizeLabel =
        file.size < 1024 * 1024
          ? `${Math.max(1, Math.round(file.size / 1024))} KB`
          : `${(file.size / (1024 * 1024)).toFixed(1)} MB`;

      setComprobantesByKey((prev) => {
        const existing = prev[comprobanteKey];
        if (existing && existing.url.startsWith("blob:")) {
          URL.revokeObjectURL(existing.url);
        }
        return {
          ...prev,
          [comprobanteKey]: {
            name: file.name,
            sizeLabel,
            url,
            type: file.type,
          },
        };
      });

      const grupo = inversoresAgrupados.find(
        (g) => `${resumenMes.mes}::${g.key}` === comprobanteKey,
      );
      const targetInversorId = grupo?.id ?? comprobanteKey.split("::")[1] ?? "";
      if (targetInversorId) {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("desarrolloId", desarrolloActual.id);
        formData.append("mes", resumenMes.mes);
        formData.append("inversorId", targetInversorId);

        void fetch("/api/comprobantes", {
          method: "POST",
          body: formData,
        })
          .then((res) => (res.ok ? res.json() : null))
          .then(
            (
              data: {
                ok?: boolean;
                comprobante?: {
                  id: string;
                  url: string;
                  fileName: string;
                  sizeLabel: string;
                  mimeType: string;
                };
              } | null,
            ) => {
              if (!data?.ok || !data.comprobante) return;
              const saved = data.comprobante;
              setComprobantesByKey((prev) => {
                const current = prev[comprobanteKey];
                if (current && current.url.startsWith("blob:")) {
                  URL.revokeObjectURL(current.url);
                }
                return {
                  ...prev,
                  [comprobanteKey]: {
                    id: saved.id,
                    name: saved.fileName,
                    sizeLabel: saved.sizeLabel,
                    url: saved.url,
                    type: saved.mimeType,
                  },
                };
              });
            },
          )
          .catch((err) => {
            console.error("[LiquidacionesMesTable] Error subiendo comprobante:", err);
          });
      }

      if (
        autoConfig.autoPagoPorComprobante?.enabled &&
        grupo &&
        grupo.estadoPago !== "Pagado"
      ) {
        handleRegistrarPago(grupo);
        showToast(`Comprobante "${file.name}" adjuntado y pago registrado.`);
      } else {
        showToast(`Comprobante "${file.name}" adjuntado.`);
      }

      if (grupo) {
        const anchorEl =
          notificacionCellRefs.current.get(comprobanteKey) ??
          comprobanteCellRefs.current.get(comprobanteKey);
        if (anchorEl) {
          const rect = anchorEl.getBoundingClientRect();
          setPostComprobantePrompt({
            key: comprobanteKey,
            grupo,
            anchorRect: {
              top: rect.top,
              bottom: rect.bottom,
              left: rect.left,
              right: rect.right,
            },
          });
        }
      }
    },
    [
      autoConfig.autoPagoPorComprobante?.enabled,
      desarrolloActual.id,
      handleRegistrarPago,
      inversoresAgrupados,
      resumenMes.mes,
      showToast,
    ],
  );

  const handleFileInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      const targetKey = uploadTargetKeyRef.current;
      e.target.value = "";
      uploadTargetKeyRef.current = null;
      if (!file || !targetKey) return;

      attachComprobanteFile(targetKey, file);
    },
    [attachComprobanteFile],
  );

  const handleMarcarPendiente = useCallback(
    (g: InversorAgrupado) => {
      for (const id of g.inversorIds) {
        onCambiarEstadoPago(id, "Pendiente");
      }
      showToast(`Liquidacion de ${g.nombre} marcada como Pendiente`);
    },
    [onCambiarEstadoPago, showToast],
  );

  const handleExportCsv = useCallback(() => {
    const totalDeducciones =
      resumenMes.deduccionComercializadora +
      resumenMes.deduccionFiduciario +
      resumenMes.deduccionServiciosSeguros +
      resumenMes.gastosExtraordinarios;
    const rows = [
      ["Periodo", "Desarrollo", "Concepto", "Importe ARS"],
      [
        resumenMes.label,
        desarrolloActual.nombre,
        "Ingresos cobrados",
        String(resumenMes.cobradoNeto),
      ],
      [
        resumenMes.label,
        desarrolloActual.nombre,
        "Comercializadora y Mant.",
        String(-resumenMes.deduccionComercializadora),
      ],
      [
        resumenMes.label,
        desarrolloActual.nombre,
        "Fiduciario",
        String(-resumenMes.deduccionFiduciario),
      ],
      [
        resumenMes.label,
        desarrolloActual.nombre,
        "Servicios y Seguros",
        String(-resumenMes.deduccionServiciosSeguros),
      ],
      [
        resumenMes.label,
        desarrolloActual.nombre,
        "Gastos fijos y extraordinarios",
        String(-resumenMes.gastosExtraordinarios),
      ],
      [
        resumenMes.label,
        desarrolloActual.nombre,
        "Total deducciones",
        String(-totalDeducciones),
      ],
      [
        resumenMes.label,
        desarrolloActual.nombre,
        "Neto distribuible",
        String(resumenMes.totalDistribuible),
      ],
    ];
    const csv = rows
      .map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `resumen-${resumenMes.mes}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Resumen de ${resumenMes.label} exportado (CSV)`);
  }, [desarrolloActual.nombre, resumenMes, showToast]);

  const handleDownloadPreviewPdf = useCallback(() => {
    if (!previewGrupo || !mailModalTarget) return;
    const activeMailType: MailType = mailModalTarget.mailType ?? "liquidacion";
    const { blob, fileName } = buildLiquidacionPdf({
      desarrolloNombre: desarrolloActual.nombre,
      fideicomiso: desarrolloActual.fideicomiso,
      ubicacion: desarrolloActual.ubicacion,
      resumen: resumenMes,
      deducciones,
      inversorNombre: previewGrupo.nombre,
      inversorEmail: previewGrupo.email,
      banco: previewGrupo.banco,
      cbu: previewGrupo.cbu,
      porcentajeTotal: previewGrupo.porcentajeTotal,
      unidadesLabel: previewGrupo.unidades.join(", "),
      montoLiquidarTotal: previewGrupo.montoLiquidarTotal,
      estadoPago: previewGrupo.estadoPago,
      mailType: activeMailType === "liquidacion" ? "liquidacion" : "cobro",
      gastosExtraItems: gastosExtraItemsMes,
      pendienteCobrarMes,
      comentarioAdicional: mailAdditionalComment.trim() || undefined,
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`PDF descargado: ${fileName}`);
  }, [
    deducciones,
    desarrolloActual.fideicomiso,
    desarrolloActual.nombre,
    desarrolloActual.ubicacion,
    gastosExtraItemsMes,
    mailAdditionalComment,
    mailModalTarget,
    pendienteCobrarMes,
    previewGrupo,
    resumenMes,
    showToast,
  ]);

  const handleGenerateAndSaveLiquidacionPdf = useCallback(
    (gruposTarget: InversorAgrupado[]) => {
      if (gruposTarget.length === 0) return;

      const generatedAt = new Date().toISOString();
      const newEntries: Record<string, GeneratedPdfEntry> = {};
      let singlePreview: {
        nombre: string;
        periodo: string;
        fileName: string;
        url: string;
      } | null = null;

      for (const g of gruposTarget) {
        const pdfKey = getPdfPersistKey(g.key);

        const { blob, fileName } = buildLiquidacionPdf({
          desarrolloNombre: desarrolloActual.nombre,
          fideicomiso: desarrolloActual.fideicomiso,
          ubicacion: desarrolloActual.ubicacion,
          resumen: resumenMes,
          deducciones,
          inversorNombre: g.nombre,
          inversorEmail: g.email,
          banco: g.banco,
          cbu: g.cbu,
          porcentajeTotal: g.porcentajeTotal,
          unidadesLabel: g.unidades.join(", "),
          montoLiquidarTotal: g.montoLiquidarTotal,
          estadoPago: g.estadoPago,
          mailType: g.estadoPago === "Pagado" ? "cobro" : "liquidacion",
          gastosExtraItems: gastosExtraItemsMes,
          pendienteCobrarMes,
          comentarioAdicional:
            getEffectiveComentario(g.inversorIds, g.comentarioAdicional) ||
            undefined,
        });

        newEntries[pdfKey] = {
          fileName,
          generatedAt,
        };

        if (gruposTarget.length === 1) {
          singlePreview = {
            nombre: g.nombre,
            periodo: resumenMes.mes,
            fileName,
            url: URL.createObjectURL(blob),
          };
        }
      }

      setGeneratedLiquidacionPdfByKey((prev) => {
        const next = { ...prev, ...newEntries };
        writeGeneratedPdfStore(next);
        return next;
      });

      if (singlePreview) {
        setPreviewPdf({
          ...singlePreview,
          isManagedUrl: false,
        });
      }

      showToast(
        gruposTarget.length === 1
          ? `Comprobante PDF generado para ${gruposTarget[0].nombre}.`
          : `Se generaron ${gruposTarget.length} comprobantes PDF.`,
      );
    },
    [
      deducciones,
      desarrolloActual.fideicomiso,
      desarrolloActual.nombre,
      desarrolloActual.ubicacion,
      gastosExtraItemsMes,
      getEffectiveComentario,
      getPdfPersistKey,
      pendienteCobrarMes,
      resumenMes,
      showToast,
    ],
  );

  const handleConfirmMailModal = async () => {
    if (!mailModalTarget || isSendingMail) return;
    const mailType: MailType = mailModalTarget.mailType ?? "liquidacion";
    const targetGrupos =
      mailModalTarget.type === "single"
        ? [mailModalTarget.grupo]
        : mailModalTarget.grupos;
    const allInversorIds = Array.from(
      new Set(targetGrupos.flatMap((g) => g.inversorIds)),
    );
    const trimmedComment = mailAdditionalComment.trim();
    const normalizedComment = trimmedComment.length > 0 ? trimmedComment : null;
    const emailSubject =
      mailType === "comprobante"
        ? `Comprobante de transferencia · Liquidación Pool ${resumenMes.label}`
        : mailType === "cobro"
          ? `Pago realizado · Liquidación Pool ${resumenMes.label}`
          : `Liquidación Pool ${resumenMes.label}`;
    const pdfSuffix = attachPdf ? " con PDF adjunto" : "";

    setIsSendingMail(true);
    setMailSendError(null);

    try {
      const saveRes = await fetch("/api/pagos", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          desarrolloId: desarrolloActual.id,
          mes: resumenMes.mes,
          inversorIds: allInversorIds,
          comentarioAdicional: normalizedComment,
        }),
      });
      const saveData = (await saveRes.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
      } | null;
      if (!saveRes.ok || !saveData?.ok) {
        throw new Error(
          saveData?.error ||
            "No se pudo guardar el comentario adicional en la liquidación.",
        );
      }

      setSavedComentarios((prev) => {
        const next = { ...prev };
        for (const id of allInversorIds) {
          next[getComentarioKey(id)] = normalizedComment;
        }
        return next;
      });

      const resolvedMailType: "liquidacion" | "cobro" =
        mailType === "liquidacion" ? "liquidacion" : "cobro";

      for (const g of targetGrupos) {
        const unidadesLabel = g.unidades.join(", ");
        const { html, text } = buildLiquidacionEmail({
          desarrolloNombre: desarrolloActual.nombre,
          periodoLabel: resumenMes.label,
          inversorNombre: g.nombre,
          unidadesLabel,
          porcentajeTotal: g.porcentajeTotal,
          mailType: resolvedMailType,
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
          montoLiquidarTotal: g.montoLiquidarTotal,
          pendienteCobrarMes,
          estadoPago: g.estadoPago,
          banco: g.banco,
          cbu: g.cbu,
          comentarioAdicional: trimmedComment || undefined,
        });

        let attachment:
          | { fileName: string; contentBase64: string; contentType: string }
          | undefined;
        if (attachPdf) {
          const { blob, fileName } = buildLiquidacionPdf({
            desarrolloNombre: desarrolloActual.nombre,
            fideicomiso: desarrolloActual.fideicomiso,
            ubicacion: desarrolloActual.ubicacion,
            resumen: resumenMes,
            deducciones,
            inversorNombre: g.nombre,
            inversorEmail: g.email,
            banco: g.banco,
            cbu: g.cbu,
            porcentajeTotal: g.porcentajeTotal,
            unidadesLabel,
            montoLiquidarTotal: g.montoLiquidarTotal,
            estadoPago: g.estadoPago,
            mailType: resolvedMailType,
            gastosExtraItems: gastosExtraItemsMes,
            pendienteCobrarMes,
            comentarioAdicional: trimmedComment || undefined,
          });
          const arrayBuffer = await blob.arrayBuffer();
          const bytes = new Uint8Array(arrayBuffer);
          let binary = "";
          for (let i = 0; i < bytes.byteLength; i++) {
            binary += String.fromCharCode(bytes[i]);
          }
          attachment = {
            fileName,
            contentBase64: btoa(binary),
            contentType: "application/pdf",
          };
        }

        const mailRes = await fetch("/api/mail/send", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            to: g.email,
            subject: emailSubject,
            html,
            text,
            ...(attachment ? { attachment } : {}),
          }),
        });
        const mailData = (await mailRes.json().catch(() => null)) as {
          ok?: boolean;
          error?: string;
        } | null;
        if (!mailRes.ok || !mailData?.ok) {
          throw new Error(
            mailData?.error || `No se pudo enviar el correo a ${g.nombre}.`,
          );
        }

        if (attachPdf && attachment) {
          const pdfKey = getPdfPersistKey(g.key);
          const entry: GeneratedPdfEntry = {
            fileName: attachment.fileName,
            generatedAt: new Date().toISOString(),
          };
          setGeneratedLiquidacionPdfByKey((prev) => {
            const next = { ...prev, [pdfKey]: entry };
            writeGeneratedPdfStore(next);
            return next;
          });
        }
      }

      onMarcarMailEnviado(resumenMes.mes, allInversorIds);
      clearSelection();
      closeMailModal();
      if (mailModalTarget.type === "single") {
        const { grupo } = mailModalTarget;
        showToast(
          mailType === "comprobante"
            ? `Comprobante de transferencia enviado a ${grupo.nombre}${pdfSuffix}`
            : mailType === "cobro"
              ? `Confirmación de pago enviada a ${grupo.nombre}${pdfSuffix}`
              : `Notificación de liquidación enviada a ${grupo.nombre}${pdfSuffix}`,
        );
      } else {
        showToast(
          mailType === "comprobante"
            ? `Comprobante enviado a ${targetGrupos.length} ${targetGrupos.length === 1 ? "inversor" : "inversores"}${pdfSuffix}`
            : mailType === "cobro"
              ? `Confirmación de pago enviada a ${targetGrupos.length} ${targetGrupos.length === 1 ? "inversor" : "inversores"}${pdfSuffix}`
              : `Liquidación enviada a ${targetGrupos.length} ${targetGrupos.length === 1 ? "inversor" : "inversores"}${pdfSuffix}`,
        );
      }
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "No se pudo completar el envío.";
      setMailSendError(message);
      showToast(message);
    } finally {
      setIsSendingMail(false);
    }
  };

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    Boolean(pagoFilter) ||
    Boolean(notificacionFilter) ||
    comprobanteFilter !== "todos" ||
    pdfFilter !== "todos" ||
    unidadesFilter !== "todas";

  return (
    <>
      <section className="overflow-hidden rounded-xl border border-[#e4e7ec] bg-white">
        {/* Header unificado */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e4e7ec] px-5 py-3.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-heading text-base font-semibold text-[#101828]">
              Liquidaciones de {resumenMes.label}
            </h2>
            {pendienteCobrarMes > 0 && (
              <span className="inline-flex items-center rounded-md border border-[#e4e7ec] bg-[#f9fafb] px-2 py-0.5 text-[11px] font-medium text-[#475467]">
                Pendiente a cobrar: {formatARS(pendienteCobrarMes)} (fuera del percibido)
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-48 sm:w-56">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#98a2b3]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar..."
                aria-label="Buscar liquidaciones"
                className="h-8 w-full rounded-lg border border-[#e4e7ec] bg-white pl-8 pr-7 text-xs text-[#101828] placeholder:text-[#98a2b3] focus:border-[#465fff] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Limpiar búsqueda"
                  className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer rounded p-0.5 text-[#98a2b3] hover:text-[#344054]"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>

            <ToolbarFiltrosPopover
              pagoFilter={pagoFilter}
              onPagoFilterChange={setPagoFilter}
              notificacionFilter={notificacionFilter}
              onNotificacionFilterChange={setNotificacionFilter}
              comprobanteFilter={comprobanteFilter}
              onComprobanteFilterChange={setComprobanteFilter}
              pdfFilter={pdfFilter}
              onPdfFilterChange={setPdfFilter}
              unidadesFilter={unidadesFilter}
              onUnidadesFilterChange={setUnidadesFilter}
            />

            <ToolbarAccionesMenu
              selectedCount={selectedGroupKeys.length}
              inversoresCount={inversoresAgrupados.length}
              pagadosCount={pagadosCount}
              hasCustomColumnOrder={hasCustomColumnOrder}
              onEnviarLiquidacion={() => {
                const hasSelection = selectedGrupos.length > 0;
                const targetGrupos = hasSelection
                  ? selectedGrupos
                  : unnotifiedCount > 0
                    ? unnotifiedGrupos
                    : inversoresAgrupados;
                openMailModal({
                  type: "batch",
                  mailType: "liquidacion",
                  grupos: targetGrupos,
                  title: "Enviar mail de liquidación",
                  subtitle: hasSelection
                    ? "seleccionados"
                    : unnotifiedCount > 0
                      ? "sin notificar"
                      : "todos",
                });
              }}
              onEnviarCobroRealizado={() => {
                const hasSelection = selectedGrupos.length > 0;
                const targetGrupos = hasSelection
                  ? selectedGrupos
                  : pagadosGrupos;
                openMailModal({
                  type: "batch",
                  mailType: "cobro",
                  grupos: targetGrupos,
                  title: "Enviar mail de pago realizado",
                  subtitle: hasSelection ? "seleccionados" : "con pago realizado",
                });
              }}
              onGenerarPdf={() => {
                const targetGrupos =
                  selectedGrupos.length > 0 ? selectedGrupos : filteredGrupos;
                handleGenerateAndSaveLiquidacionPdf(targetGrupos);
              }}
              onOpenAutomatizaciones={() => setAutoModalOpen(true)}
              onExportCsv={handleExportCsv}
              onResetColumns={handleResetColumns}
            />
          </div>
        </div>

        {/* Tabla */}
        <div ref={tableContainerRef} className="overflow-x-auto">
          <table
            className={`w-full text-left text-sm ${
              isDragSelecting ? "select-none" : ""
            }`}
          >
            <thead className="border-b border-[#e4e7ec] bg-[#f9fafb] text-xs font-medium text-[#667085]">
              <tr>
                <th className="w-10 px-4 py-3">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    ref={(el) => {
                      if (el) el.indeterminate = someSelected;
                    }}
                    onChange={toggleSelectAll}
                    aria-label="Seleccionar todos los inversores"
                    className="h-4 w-4 cursor-pointer rounded border-[#d0d5dd] accent-[#465fff]"
                  />
                </th>
                {columnOrder.map((colId) => {
                  const meta = COLUMN_META[colId];
                  const isDragOver =
                    dragOverCol === colId && draggedCol !== colId;
                  const isDragging = draggedCol === colId;
                  return (
                    <th
                      key={colId}
                      draggable
                      onDragStart={(e) => {
                        setDraggedCol(colId);
                        e.dataTransfer.effectAllowed = "move";
                        e.dataTransfer.setData("text/plain", colId);
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.dataTransfer.dropEffect = "move";
                        if (
                          draggedCol &&
                          draggedCol !== colId &&
                          dragOverCol !== colId
                        ) {
                          setDragOverCol(colId);
                        }
                      }}
                      onDragLeave={() => {
                        if (dragOverCol === colId) {
                          setDragOverCol(null);
                        }
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        const source =
                          draggedCol ??
                          (e.dataTransfer.getData("text/plain") as ColumnId);
                        if (source && DEFAULT_COLUMN_ORDER.includes(source)) {
                          reorderColumns(source, colId);
                        }
                        setDraggedCol(null);
                        setDragOverCol(null);
                      }}
                      onDragEnd={() => {
                        setDraggedCol(null);
                        setDragOverCol(null);
                      }}
                      aria-sort={
                        sortKey === colId
                          ? sortDir === "asc"
                            ? "ascending"
                            : "descending"
                          : "none"
                      }
                      className={`group/th cursor-grab px-4 py-3 transition-colors active:cursor-grabbing ${
                        meta.alignRight ? "text-right" : "text-left"
                      } ${meta.nowrap ? "whitespace-nowrap" : ""} ${
                        meta.widthClass ?? ""
                      } ${
                        isDragOver
                          ? "bg-[#ecf3ff]/70 ring-1 ring-inset ring-[#465fff]/30"
                          : ""
                      } ${isDragging ? "opacity-50" : ""}`}
                    >
                      <div
                        className={`relative flex items-center gap-1.5 ${
                          meta.alignRight ? "justify-end" : "justify-start"
                        }`}
                      >
                        <GripVertical
                          aria-hidden="true"
                          className={`pointer-events-none h-3 w-3 shrink-0 text-[#98a2b3] opacity-0 transition-opacity group-hover/th:opacity-100 ${
                            meta.alignRight
                              ? "mr-1"
                              : "absolute -left-3.5 top-1/2 -translate-y-1/2"
                          }`}
                        />
                        <button
                          type="button"
                          onClick={() => handleSort(colId)}
                          className={`group inline-flex cursor-pointer items-center gap-1 select-none transition-colors hover:text-[#101828] ${
                            meta.alignRight ? "flex-row-reverse" : ""
                          }`}
                        >
                          <span>{meta.label}</span>
                          {sortKey === colId ? (
                            sortDir === "asc" ? (
                              <ArrowUp className="h-3 w-3 shrink-0 text-[#465fff]" />
                            ) : (
                              <ArrowDown className="h-3 w-3 shrink-0 text-[#465fff]" />
                            )
                          ) : (
                            <ArrowUpDown className="h-3 w-3 shrink-0 text-[#98a2b3] opacity-0 transition-opacity group-hover:opacity-100" />
                          )}
                        </button>
                        {colId === "estadoPago" &&
                          selectedGroupKeys.length > 0 && (
                            <EstadoPagoHeaderAction
                              selectedCount={selectedGroupKeys.length}
                              onSelectEstado={handleBulkEstadoPagoChange}
                            />
                          )}
                        {colId === "notificacion" &&
                          selectedGroupKeys.length > 0 && (
                            <NotificacionHeaderAction
                              selectedCount={selectedGroupKeys.length}
                              onEnviarLiquidacion={handleBulkEnviarLiquidacion}
                            />
                          )}
                      </div>
                    </th>
                  );
                })}
                <th className="sticky right-0 z-10 w-12 border-l border-[#f2f4f7] bg-[#f9fafb] px-3 py-3 text-right">
                  <span className="sr-only">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e4e7ec]">
              {sortedGrupos.length === 0 ? (
                <tr>
                  <td
                    colSpan={columnOrder.length + 2}
                    className="px-5 py-10 text-center text-xs text-[#667085]"
                  >
                    <p>
                      No se encontraron liquidaciones con los filtros aplicados.
                    </p>
                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery("");
                          setPagoFilter("");
                          setNotificacionFilter("");
                          setComprobanteFilter("todos");
                          setPdfFilter("todos");
                          setUnidadesFilter("todas");
                        }}
                        className="mt-2 font-medium text-[#465fff] hover:underline"
                      >
                        Limpiar filtros
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                sortedGrupos.map((g) => {
                  const isSelected = selectedKeySet.has(g.key);
                  const fechaMail = formatFechaEs(g.fechaMailEnviado);
                  const comprobanteKey = `${resumenMes.mes}::${g.key}`;
                  const adjunto = comprobantesByKey[comprobanteKey];

                  return (
                    <tr
                      key={g.key}
                      {...getDragRowProps(g.key)}
                      onClick={() => toggleSelectGrupo(g.key)}
                      className={`group cursor-pointer transition-colors ${
                        isSelected
                          ? "bg-[#ecf3ff]/40 hover:bg-[#ecf3ff]/60"
                          : "hover:bg-[#f9fafb]/80"
                      }`}
                    >
                      <td
                        {...getDragCellProps(g.key)}
                        className="w-10 px-4 py-3"
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => {}}
                          aria-label={`Seleccionar ${g.nombre}`}
                          className="h-4 w-4 cursor-pointer rounded border-[#d0d5dd] accent-[#465fff]"
                        />
                      </td>
                      {columnOrder.map((colId) => {
                        switch (colId) {
                          case "inversor":
                            return (
                              <td key={colId} className="px-4 py-3">
                                <p className="text-xs font-medium text-[#101828]">
                                  {g.nombre}
                                </p>
                                <p className="text-[11px] text-[#667085]">
                                  {g.email}
                                </p>
                              </td>
                            );
                          case "participacion":
                            return (
                              <td
                                key={colId}
                                onClick={(e) => e.stopPropagation()}
                                className="px-4 py-3 whitespace-nowrap"
                              >
                                <ParticipacionCell
                                  nombre={g.nombre}
                                  participaciones={g.participaciones}
                                  porcentajeTotal={g.porcentajeTotal}
                                />
                              </td>
                            );
                          case "banco":
                            return (
                              <td
                                key={colId}
                                className="px-4 py-3 whitespace-nowrap"
                              >
                                <p className="text-xs font-medium text-[#101828]">
                                  {g.banco}
                                </p>
                                <div className="mt-0.5 flex items-center gap-1.5">
                                  <span className="font-mono text-[11px] tabular-nums text-[#667085]">
                                    {g.cbu}
                                  </span>
                                  <button
                                    type="button"
                                    aria-label={`Copiar CBU de ${g.nombre}`}
                                    title={
                                      copiedCbuKey === g.key
                                        ? "Copiado"
                                        : "Copiar CBU"
                                    }
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      navigator.clipboard?.writeText(g.cbu);
                                      setCopiedCbuKey(g.key);
                                    }}
                                    className={`inline-flex cursor-pointer items-center justify-center rounded p-0.5 transition-colors focus:outline-none ${
                                      copiedCbuKey === g.key
                                        ? "bg-emerald-50 text-emerald-600"
                                        : "text-[#98a2b3] hover:bg-[#f2f4f7] hover:text-[#101828]"
                                    }`}
                                  >
                                    {copiedCbuKey === g.key ? (
                                      <Check className="h-3 w-3" />
                                    ) : (
                                      <Copy className="h-3 w-3" />
                                    )}
                                  </button>
                                </div>
                              </td>
                            );
                          case "importe":
                            return (
                              <td
                                key={colId}
                                className="px-4 py-3 text-left whitespace-nowrap"
                              >
                                <span className="font-heading text-xs font-semibold tabular-nums text-[#101828]">
                                  $
                                  {g.montoLiquidarTotal.toLocaleString("es-AR")}
                                </span>
                              </td>
                            );
                          case "estadoPago":
                            return (
                              <td
                                key={colId}
                                onClick={(e) => e.stopPropagation()}
                                className={`px-4 py-3 whitespace-nowrap ${
                                  COLUMN_META.estadoPago.widthClass ?? ""
                                }`}
                              >
                                <EstadoPagoQuickSelect
                                  estado={g.estadoPago}
                                  nombre={g.nombre}
                                  onSelect={(nuevoEstado) => {
                                    if (nuevoEstado === "Pagado") {
                                      handleRegistrarPago(g);
                                    } else {
                                      handleMarcarPendiente(g);
                                    }
                                  }}
                                />
                              </td>
                            );
                          case "liquidacionPdf": {
                            const hasGeneratedPdf = Boolean(
                              generatedLiquidacionPdfByKey[
                                getPdfPersistKey(g.key)
                              ],
                            );
                            return (
                              <td
                                key={colId}
                                onClick={(e) => e.stopPropagation()}
                                className="px-4 py-3 whitespace-nowrap"
                              >
                                <div className="flex items-center justify-start">
                                  {!hasGeneratedPdf ? (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setDocHoverTooltip(null);
                                        const rect =
                                          e.currentTarget.getBoundingClientRect();
                                        setDocConfirmTooltip({
                                          action: "generate_pdf",
                                          key: comprobanteKey,
                                          grupo: g,
                                          title: "¿Generar PDF de liquidación?",
                                          anchorRect: {
                                            top: rect.top,
                                            bottom: rect.bottom,
                                            left: rect.left,
                                            right: rect.right,
                                          },
                                        });
                                      }}
                                      onMouseEnter={(e) =>
                                        showDocHoverTooltip(
                                          e.currentTarget,
                                          "Generar PDF de liquidación",
                                        )
                                      }
                                      onFocus={(e) =>
                                        showDocHoverTooltip(
                                          e.currentTarget,
                                          "Generar PDF de liquidación",
                                        )
                                      }
                                      onMouseLeave={() =>
                                        setDocHoverTooltip(null)
                                      }
                                      onBlur={() => setDocHoverTooltip(null)}
                                      aria-label={`Generar PDF de liquidación para ${g.nombre}`}
                                      className="inline-flex h-7 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-dashed border-gray-300 bg-white px-2.5 text-[11px] font-medium text-[#667085] transition-colors hover:border-blue-300 hover:bg-blue-50/40 hover:text-[#465fff]"
                                    >
                                      <FilePlus2 className="h-3.5 w-3.5 shrink-0" />
                                      <span>Generar</span>
                                    </button>
                                  ) : (
                                    <div className="relative inline-flex group/doc">
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          openLiquidacionPdfPreview(g);
                                        }}
                                        onMouseEnter={(e) =>
                                          showDocHoverTooltip(
                                            e.currentTarget,
                                            "Ver PDF de liquidación",
                                          )
                                        }
                                        onFocus={(e) =>
                                          showDocHoverTooltip(
                                            e.currentTarget,
                                            "Ver PDF de liquidación",
                                          )
                                        }
                                        onMouseLeave={() =>
                                          setDocHoverTooltip(null)
                                        }
                                        onBlur={() => setDocHoverTooltip(null)}
                                        aria-label={`Ver PDF de liquidación de ${g.nombre}`}
                                        className="inline-flex h-7 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-blue-200/80 bg-blue-50/70 px-2.5 text-[11px] font-medium text-[#465fff] transition-colors hover:bg-blue-100/80"
                                      >
                                        <FileSpreadsheet className="h-3.5 w-3.5 shrink-0" />
                                        <span>PDF</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setDocHoverTooltip(null);
                                          const rect =
                                            e.currentTarget.getBoundingClientRect();
                                          setDocConfirmTooltip({
                                            action: "remove_liquidacion",
                                            key: comprobanteKey,
                                            grupo: g,
                                            title: "¿Quitar PDF de liquidación?",
                                            anchorRect: {
                                              top: rect.top,
                                              bottom: rect.bottom,
                                              left: rect.left,
                                              right: rect.right,
                                            },
                                          });
                                        }}
                                        onMouseEnter={(e) =>
                                          showDocHoverTooltip(
                                            e.currentTarget,
                                            "Quitar PDF",
                                          )
                                        }
                                        onFocus={(e) =>
                                          showDocHoverTooltip(
                                            e.currentTarget,
                                            "Quitar PDF",
                                          )
                                        }
                                        onMouseLeave={() =>
                                          setDocHoverTooltip(null)
                                        }
                                        onBlur={() => setDocHoverTooltip(null)}
                                        aria-label={`Quitar documento de liquidación de ${g.nombre}`}
                                        className="absolute -top-1.5 -right-1.5 inline-flex h-4 w-4 cursor-pointer items-center justify-center rounded-full border border-gray-200 bg-white text-gray-400 shadow-xs opacity-0 pointer-events-none transition-all group-hover/doc:opacity-100 group-hover/doc:pointer-events-auto focus-visible:opacity-100 focus-visible:pointer-events-auto hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                                      >
                                        <X className="h-2.5 w-2.5" />
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </td>
                            );
                          }
                          case "comprobante": {
                            const isDragOverComprobante =
                              dragOverComprobanteKey === comprobanteKey;
                            return (
                              <td
                                key={colId}
                                ref={(el) => {
                                  if (el) {
                                    comprobanteCellRefs.current.set(
                                      comprobanteKey,
                                      el,
                                    );
                                  } else {
                                    comprobanteCellRefs.current.delete(
                                      comprobanteKey,
                                    );
                                  }
                                }}
                                onClick={(e) => e.stopPropagation()}
                                onDragEnter={(e) => {
                                  if (!e.dataTransfer.types.includes("Files")) {
                                    return;
                                  }
                                  e.preventDefault();
                                  e.stopPropagation();
                                  setDragOverComprobanteKey(comprobanteKey);
                                }}
                                onDragOver={(e) => {
                                  if (!e.dataTransfer.types.includes("Files")) {
                                    return;
                                  }
                                  e.preventDefault();
                                  e.stopPropagation();
                                  e.dataTransfer.dropEffect = "copy";
                                  if (
                                    dragOverComprobanteKey !== comprobanteKey
                                  ) {
                                    setDragOverComprobanteKey(comprobanteKey);
                                  }
                                }}
                                onDragLeave={(e) => {
                                  if (!e.dataTransfer.types.includes("Files")) {
                                    return;
                                  }
                                  if (
                                    e.currentTarget.contains(
                                      e.relatedTarget as Node | null,
                                    )
                                  ) {
                                    return;
                                  }
                                  setDragOverComprobanteKey((prev) =>
                                    prev === comprobanteKey ? null : prev,
                                  );
                                }}
                                onDrop={(e) => {
                                  if (!e.dataTransfer.types.includes("Files")) {
                                    return;
                                  }
                                  e.preventDefault();
                                  e.stopPropagation();
                                  setDragOverComprobanteKey((prev) =>
                                    prev === comprobanteKey ? null : prev,
                                  );
                                  const file = e.dataTransfer.files?.[0];
                                  if (file) {
                                    attachComprobanteFile(comprobanteKey, file);
                                  }
                                }}
                                className="px-4 py-3 whitespace-nowrap"
                              >
                                <div className="flex items-center justify-start">
                                  {adjunto ? (
                                    <div className="relative inline-flex group/doc">
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setPreviewComprobante({
                                            key: comprobanteKey,
                                            nombre: g.nombre,
                                            adjunto,
                                          });
                                        }}
                                        onMouseEnter={(e) =>
                                          showDocHoverTooltip(
                                            e.currentTarget,
                                            `Ver comprobante (${adjunto.name})`,
                                          )
                                        }
                                        onFocus={(e) =>
                                          showDocHoverTooltip(
                                            e.currentTarget,
                                            `Ver comprobante (${adjunto.name})`,
                                          )
                                        }
                                        onMouseLeave={() =>
                                          setDocHoverTooltip(null)
                                        }
                                        onBlur={() => setDocHoverTooltip(null)}
                                        aria-label={`Ver comprobante de ${g.nombre}`}
                                        className={`inline-flex h-7 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-[11px] font-medium transition-colors ${
                                          isDragOverComprobante
                                            ? "border-emerald-400 bg-emerald-50 text-emerald-700 ring-2 ring-emerald-200/70"
                                            : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100/80"
                                        }`}
                                      >
                                        <Receipt className="h-3.5 w-3.5 shrink-0" />
                                        <span>
                                          {isDragOverComprobante
                                            ? "Soltar"
                                            : "Ver"}
                                        </span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setDocHoverTooltip(null);
                                          const rect =
                                            e.currentTarget.getBoundingClientRect();
                                          setDocConfirmTooltip({
                                            action: "remove_comprobante",
                                            key: comprobanteKey,
                                            grupo: g,
                                            title: "¿Quitar comprobante?",
                                            anchorRect: {
                                              top: rect.top,
                                              bottom: rect.bottom,
                                              left: rect.left,
                                              right: rect.right,
                                            },
                                          });
                                        }}
                                        onMouseEnter={(e) =>
                                          showDocHoverTooltip(
                                            e.currentTarget,
                                            "Quitar comprobante",
                                          )
                                        }
                                        onFocus={(e) =>
                                          showDocHoverTooltip(
                                            e.currentTarget,
                                            "Quitar comprobante",
                                          )
                                        }
                                        onMouseLeave={() =>
                                          setDocHoverTooltip(null)
                                        }
                                        onBlur={() => setDocHoverTooltip(null)}
                                        aria-label={`Quitar comprobante de ${g.nombre}`}
                                        className="absolute -top-1.5 -right-1.5 inline-flex h-4 w-4 cursor-pointer items-center justify-center rounded-full border border-gray-200 bg-white text-gray-400 shadow-xs opacity-0 pointer-events-none transition-all group-hover/doc:opacity-100 group-hover/doc:pointer-events-auto focus-visible:opacity-100 focus-visible:pointer-events-auto hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                                      >
                                        <X className="h-2.5 w-2.5" />
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleOpenComprobantePicker(
                                          comprobanteKey,
                                        );
                                      }}
                                      onMouseEnter={(e) =>
                                        showDocHoverTooltip(
                                          e.currentTarget,
                                          "Adjuntar comprobante",
                                        )
                                      }
                                      onFocus={(e) =>
                                        showDocHoverTooltip(
                                          e.currentTarget,
                                          "Adjuntar comprobante",
                                        )
                                      }
                                      onMouseLeave={() =>
                                        setDocHoverTooltip(null)
                                      }
                                      onBlur={() => setDocHoverTooltip(null)}
                                      aria-label={`Adjuntar comprobante para ${g.nombre}`}
                                      className={`inline-flex h-7 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-dashed px-2.5 text-[11px] font-medium transition-colors ${
                                        isDragOverComprobante
                                          ? "border-emerald-400 bg-emerald-50 text-emerald-700 ring-2 ring-emerald-200/70"
                                          : "border-gray-300 bg-white text-[#667085] hover:border-emerald-300 hover:bg-emerald-50/40 hover:text-emerald-700"
                                      }`}
                                    >
                                      <FileUp className="h-3.5 w-3.5 shrink-0" />
                                      <span>
                                        {isDragOverComprobante
                                          ? "Soltar"
                                          : "Subir"}
                                      </span>
                                    </button>
                                  )}
                                </div>
                              </td>
                            );
                          }
                          case "notificacion": {
                            const whatsappFecha =
                              whatsappSentByKey[comprobanteKey];
                            const mailTooltipText = g.mailEnviado
                              ? `Mail enviado${fechaMail ? ` el ${fechaMail}` : ""}`
                              : "Mail: Sin notificar";
                            const whatsappTooltipText = whatsappFecha
                              ? `WhatsApp enviado el ${whatsappFecha}`
                              : "WhatsApp: Sin notificar";
                            const pref = g.preferenciaNotificacion;
                            const prefLabel =
                              pref === "mail"
                                ? "Canal preferido: Mail"
                                : pref === "whatsapp"
                                  ? "Canal preferido: WhatsApp"
                                  : "Canales preferidos: Mail y WhatsApp";
                            const isMailMuted = pref === "whatsapp";
                            const isWhatsappMuted = pref === "mail";
                            return (
                              <td
                                key={colId}
                                ref={(el) => {
                                  if (el) {
                                    notificacionCellRefs.current.set(
                                      comprobanteKey,
                                      el,
                                    );
                                  } else {
                                    notificacionCellRefs.current.delete(
                                      comprobanteKey,
                                    );
                                  }
                                }}
                                onClick={(e) => e.stopPropagation()}
                                className={`px-4 py-3 whitespace-nowrap ${
                                  COLUMN_META.notificacion.widthClass ?? ""
                                }`}
                              >
                                <div className="flex items-center justify-start gap-1.5">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setDocHoverTooltip(null);
                                      openMailModal({
                                        type: "single",
                                        grupo: g,
                                        mailType: "liquidacion",
                                      });
                                    }}
                                    onMouseEnter={(e) =>
                                      showDocHoverTooltip(
                                        e.currentTarget,
                                        `${mailTooltipText} · ${prefLabel}`,
                                      )
                                    }
                                    onFocus={(e) =>
                                      showDocHoverTooltip(
                                        e.currentTarget,
                                        `${mailTooltipText} · ${prefLabel}`,
                                      )
                                    }
                                    onMouseLeave={() =>
                                      setDocHoverTooltip(null)
                                    }
                                    onBlur={() => setDocHoverTooltip(null)}
                                    title={`${mailTooltipText} · ${prefLabel}`}
                                    aria-label={`${mailTooltipText} - ${g.nombre}`}
                                    className={`inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border transition-colors ${
                                      isMailMuted
                                        ? "opacity-45 hover:opacity-100"
                                        : ""
                                    } ${
                                      g.mailEnviado
                                        ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100/80"
                                        : "border-[#e4e7ec] bg-[#f9fafb] text-[#667085] hover:border-[#d0d5dd] hover:text-[#101828]"
                                    }`}
                                  >
                                    <Mail className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setDocHoverTooltip(null);
                                      const rect =
                                        e.currentTarget.getBoundingClientRect();
                                      setDocConfirmTooltip({
                                        action: "send_whatsapp",
                                        key: comprobanteKey,
                                        grupo: g,
                                        title: `¿Enviar resumen de ${resumenMes.label} por WhatsApp a ${g.nombre}?`,
                                        anchorRect: {
                                          top: rect.top,
                                          bottom: rect.bottom,
                                          left: rect.left,
                                          right: rect.right,
                                        },
                                      });
                                    }}
                                    onMouseEnter={(e) =>
                                      showDocHoverTooltip(
                                        e.currentTarget,
                                        `${whatsappTooltipText} · ${prefLabel}`,
                                      )
                                    }
                                    onFocus={(e) =>
                                      showDocHoverTooltip(
                                        e.currentTarget,
                                        `${whatsappTooltipText} · ${prefLabel}`,
                                      )
                                    }
                                    onMouseLeave={() =>
                                      setDocHoverTooltip(null)
                                    }
                                    onBlur={() => setDocHoverTooltip(null)}
                                    title={`${whatsappTooltipText} · ${prefLabel}`}
                                    aria-label={`${whatsappTooltipText} - ${g.nombre}`}
                                    className={`inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border transition-colors ${
                                      isWhatsappMuted
                                        ? "opacity-45 hover:opacity-100"
                                        : ""
                                    } ${
                                      whatsappFecha
                                        ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100/80"
                                        : "border-[#e4e7ec] bg-[#f9fafb] text-[#667085] hover:border-emerald-200 hover:bg-emerald-50/50 hover:text-emerald-700"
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
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setDocHoverTooltip(null);
                                      const rect =
                                        e.currentTarget.getBoundingClientRect();
                                      setPrefPopover((prev) =>
                                        prev?.key === comprobanteKey
                                          ? null
                                          : {
                                              key: comprobanteKey,
                                              grupo: g,
                                              anchorRect: {
                                                top: rect.top,
                                                bottom: rect.bottom,
                                                left: rect.left,
                                                right: rect.right,
                                              },
                                            },
                                      );
                                    }}
                                    onMouseEnter={(e) =>
                                      showDocHoverTooltip(
                                        e.currentTarget,
                                        prefLabel,
                                      )
                                    }
                                    onFocus={(e) =>
                                      showDocHoverTooltip(
                                        e.currentTarget,
                                        prefLabel,
                                      )
                                    }
                                    onMouseLeave={() =>
                                      setDocHoverTooltip(null)
                                    }
                                    onBlur={() => setDocHoverTooltip(null)}
                                    title={prefLabel}
                                    aria-label={`${prefLabel} - Cambiar preferencia de ${g.nombre}`}
                                    className="inline-flex h-7 w-5 cursor-pointer items-center justify-center rounded-md border border-transparent text-[#667085] transition-colors hover:border-[#e4e7ec] hover:bg-[#f9fafb] hover:text-[#101828]"
                                  >
                                    <ChevronDown className="h-3 w-3" />
                                  </button>
                                </div>
                              </td>
                            );
                          }
                        }
                      })}
                      <td
                        onClick={(e) => e.stopPropagation()}
                        className={`sticky right-0 z-10 border-l border-[#f2f4f7] px-3 py-3 text-right transition-colors ${
                          isSelected
                            ? "bg-[#f5f8ff] group-hover:bg-[#eff4ff]"
                            : "bg-white group-hover:bg-[#f9fafb]"
                        }`}
                      >
                        <RowActionsMenu
                          ariaLabel={`Acciones para ${g.nombre}`}
                          items={[
                            g.estadoPago === "Pendiente"
                              ? {
                                  section: "Pago",
                                  label: "Registrar pago",
                                  icon: <CheckCircle2 className="h-4 w-4" />,
                                  variant: "primary",
                                  onClick: () => handleRegistrarPago(g),
                                }
                              : {
                                  section: "Pago",
                                  label: "Marcar como Pendiente",
                                  icon: <Clock className="h-4 w-4" />,
                                  onClick: () => handleMarcarPendiente(g),
                                },
                            {
                              section: "Notificación",
                              label: "Enviar mail de liquidación",
                              icon: <Mail className="h-4 w-4" />,
                              onClick: () =>
                                openMailModal({
                                  type: "single",
                                  grupo: g,
                                  mailType: "liquidacion",
                                }),
                            },
                            {
                              section: "Notificación",
                              label: "Enviar mail de pago realizado",
                              icon: <Send className="h-4 w-4" />,
                              disabled: g.estadoPago !== "Pagado",
                              onClick: () =>
                                openMailModal({
                                  type: "single",
                                  grupo: g,
                                  mailType: "cobro",
                                }),
                            },
                            {
                              section: "Documentación",
                              label: "Generar comprobante PDF",
                              icon: <FileText className="h-4 w-4" />,
                              onClick: () =>
                                handleGenerateAndSaveLiquidacionPdf([g]),
                            },
                            adjunto
                              ? {
                                  section: "Documentación",
                                  label: "Ver comprobante",
                                  icon: <FileSpreadsheet className="h-4 w-4" />,
                                  onClick: () =>
                                    setPreviewComprobante({
                                      key: comprobanteKey,
                                      nombre: g.nombre,
                                      adjunto,
                                    }),
                                }
                              : {
                                  section: "Documentación",
                                  label: "Adjuntar comprobante",
                                  icon: <FileUp className="h-4 w-4" />,
                                  onClick: () =>
                                    handleOpenComprobantePicker(comprobanteKey),
                                },
                            {
                              section: "Inversor",
                              label: "Ver ficha",
                              icon: <User className="h-4 w-4" />,
                              href: `/inversores/${g.id}`,
                            },
                          ]}
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modal de preview y envio de notificacion */}
      {mailModalTarget && previewGrupo && (() => {
        const activeMailType: MailType = mailModalTarget.mailType ?? "liquidacion";
        const targetGrupos =
          mailModalTarget.type === "single"
            ? [mailModalTarget.grupo]
            : mailModalTarget.grupos;
        const emailSubject =
          activeMailType === "comprobante"
            ? `Comprobante de transferencia · Liquidación Pool ${resumenMes.label}`
            : activeMailType === "cobro"
              ? `Pago realizado · Liquidación Pool ${resumenMes.label}`
              : `Liquidación Pool ${resumenMes.label}`;
        const emailDateLabel = new Date().toLocaleDateString("es-AR", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        });

        if (!showMailFullPreview) {
          return (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-[#101828]/50 p-4"
              onClick={closeMailModal}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="mail-confirm-title"
                className="w-full max-w-md rounded-2xl border border-[#e4e7ec] bg-white p-5 shadow-theme-lg"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between gap-3">
                  <h3
                    id="mail-confirm-title"
                    className="text-sm font-semibold text-[#101828]"
                  >
                    Confirmar envío
                  </h3>
                  <button
                    type="button"
                    aria-label="Cerrar"
                    onClick={closeMailModal}
                    className="rounded-lg p-1 text-[#667085] transition-colors hover:bg-[#f2f4f7] hover:text-[#101828]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <p className="mt-3 text-xs leading-relaxed text-[#344054]">
                  {targetGrupos.length === 1
                    ? `¿Estás seguro que deseas enviar ${activeMailType === "comprobante" ? "el comprobante de pago" : activeMailType === "cobro" ? "la confirmación de pago" : "la liquidación"} de ${resumenMes.label} a ${targetGrupos[0].nombre}?`
                    : `¿Estás seguro que deseas enviar ${activeMailType === "comprobante" ? "el comprobante de pago" : activeMailType === "cobro" ? "la confirmación de pago" : "la liquidación"} de ${resumenMes.label} a ${targetGrupos.length} personas?`}
                </p>

                <label className="mt-3.5 flex cursor-pointer items-center gap-2 text-xs font-medium text-[#344054]">
                  <input
                    type="checkbox"
                    checked={attachPdf}
                    onChange={(e) => handleToggleAttachPdf(e.target.checked)}
                    className="h-3.5 w-3.5 cursor-pointer rounded border-[#d0d5dd] accent-[#465fff]"
                  />
                  <span>Adjuntar PDF de liquidación</span>
                </label>

                <div className="mt-3.5 space-y-1.5">
                  <label
                    htmlFor="mail-confirm-comentario"
                    className="block text-xs font-medium text-[#344054]"
                  >
                    Comentario adicional (opcional)
                  </label>
                  <textarea
                    id="mail-confirm-comentario"
                    rows={3}
                    value={mailAdditionalComment}
                    onChange={(e) => setMailAdditionalComment(e.target.value)}
                    placeholder="Escribí una nota opcional para esta liquidación..."
                    className="w-full resize-y rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-xs leading-relaxed text-[#101828] placeholder:text-[#98a2b3] focus:border-[#465fff] focus:outline-none"
                  />
                  <p className="text-[11px] leading-relaxed text-[#667085]">
                    Se guarda en la liquidación y se incluye en el correo y en
                    el PDF adjunto.
                  </p>
                </div>

                {mailSendError && (
                  <p
                    role="alert"
                    className="mt-3 rounded-lg border border-[#fecdca] bg-[#fef3f2] px-3 py-2 text-xs text-[#b42318]"
                  >
                    {mailSendError}
                  </p>
                )}

                <div className="mt-5 flex items-center justify-between gap-3 border-t border-[#e4e7ec] pt-4">
                  <button
                    type="button"
                    onClick={() => setShowMailFullPreview(true)}
                    disabled={isSendingMail}
                    className="text-xs font-medium text-[#667085] underline-offset-2 transition-colors hover:text-[#101828] hover:underline disabled:opacity-50"
                  >
                    Ver vista previa
                  </button>
                  <div className="flex items-center gap-2">
                    <ActionButton
                      variant="outline"
                      size="sm"
                      disabled={isSendingMail}
                      onClick={closeMailModal}
                    >
                      Cancelar
                    </ActionButton>
                    <ActionButton
                      variant="primary"
                      size="sm"
                      disabled={isSendingMail}
                      icon={<Send className="h-3.5 w-3.5" />}
                      onClick={() => void handleConfirmMailModal()}
                    >
                      {isSendingMail
                        ? "Enviando..."
                        : targetGrupos.length > 1
                          ? `Enviar a ${targetGrupos.length}`
                          : "Enviar"}
                    </ActionButton>
                  </div>
                </div>
              </div>
            </div>
          );
        }

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#101828]/50 p-4"
            onClick={closeMailModal}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="mail-preview-title"
              className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[#e4e7ec] bg-white shadow-theme-lg"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex shrink-0 items-center justify-between border-b border-[#e4e7ec] px-5 py-3.5">
                <div className="flex items-center gap-2">
                  <h3
                    id="mail-preview-title"
                    className="text-sm font-semibold text-[#101828]"
                  >
                    {mailModalTarget.type === "single"
                      ? activeMailType === "comprobante"
                        ? "Comprobante de transferencia"
                        : activeMailType === "cobro"
                          ? "Confirmación de pago realizado"
                          : "Notificación de liquidación"
                      : (mailModalTarget.title ??
                        (activeMailType === "comprobante"
                          ? "Enviar comprobante de transferencia"
                          : activeMailType === "cobro"
                            ? "Enviar mail de pago realizado"
                            : "Enviar mail de liquidación"))}
                  </h3>
                  <span className="rounded-full border border-[#e4e7ec] bg-[#f9fafb] px-2 py-0.5 text-[11px] font-medium text-[#667085]">
                    Modo demo
                  </span>
                </div>
                <button
                  type="button"
                  aria-label="Cerrar"
                  onClick={closeMailModal}
                  className="rounded-lg p-1 text-[#667085] transition-colors hover:bg-[#f2f4f7] hover:text-[#101828]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid flex-1 grid-cols-1 gap-5 overflow-y-auto p-5 text-xs text-[#344054] md:grid-cols-12">
                {/* Columna izquierda: destinatarios */}
                <div className="flex min-h-0 flex-col gap-2.5 md:col-span-4">
                  <div className="flex items-center justify-between gap-2 px-0.5">
                    <span className="text-xs font-medium text-[#344054]">
                      Destinatarios ({targetGrupos.length})
                    </span>
                    <label className="flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-[#667085] transition-colors hover:text-[#344054]">
                      <input
                        type="checkbox"
                        checked={attachPdf}
                        onChange={(e) => handleToggleAttachPdf(e.target.checked)}
                        className="h-3.5 w-3.5 cursor-pointer rounded border-[#d0d5dd] accent-[#465fff]"
                      />
                      <span>Adjuntar PDF</span>
                    </label>
                  </div>

                  <div className="max-h-[260px] space-y-1 overflow-y-auto rounded-xl border border-[#e4e7ec] bg-white p-1.5">
                    {targetGrupos.map((g) => {
                      const isSelected = g.key === previewGrupo.key;
                      return (
                        <button
                          key={g.key}
                          type="button"
                          onClick={() => setMailPreviewKey(g.key)}
                          className={`flex w-full cursor-pointer flex-col rounded-lg border px-3 py-2 text-left transition-colors ${
                            isSelected
                              ? "border-[#465fff]/30 bg-[#f5f8ff]"
                              : "border-transparent hover:bg-[#f9fafb]"
                          }`}
                        >
                          <span className="truncate text-xs font-medium text-[#101828]">
                            {g.nombre}
                          </span>
                          <span className="truncate text-[11px] text-[#667085]">
                            {g.email}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-1 space-y-1.5">
                    <label
                      htmlFor="mail-preview-comentario"
                      className="block text-xs font-medium text-[#344054]"
                    >
                      Comentario adicional (opcional)
                    </label>
                    <textarea
                      id="mail-preview-comentario"
                      rows={3}
                      value={mailAdditionalComment}
                      onChange={(e) => setMailAdditionalComment(e.target.value)}
                      placeholder="Escribí una nota opcional para esta liquidación..."
                      className="w-full resize-y rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-xs leading-relaxed text-[#101828] placeholder:text-[#98a2b3] focus:border-[#465fff] focus:outline-none"
                    />
                    <p className="text-[11px] leading-relaxed text-[#667085]">
                      Se guarda en la liquidación y se incluye en el correo y en
                      el PDF adjunto.
                    </p>
                  </div>
                </div>

                {/* Columna derecha: vista email cliente y vista PDF */}
                <div className="flex flex-col gap-3 md:col-span-8">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex rounded-lg border border-[#e4e7ec] bg-[#f9fafb] p-0.5">
                      <button
                        type="button"
                        onClick={() => setEmailModalTab("email")}
                        className={`cursor-pointer rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                          emailModalTab === "email"
                            ? "bg-white text-[#101828] shadow-xs"
                            : "text-[#667085] hover:text-[#101828]"
                        }`}
                      >
                        Vista email
                      </button>
                      {attachPdf && (
                        <button
                          type="button"
                          onClick={() => setEmailModalTab("pdf")}
                          className={`cursor-pointer rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                            emailModalTab === "pdf"
                              ? "bg-white text-[#101828] shadow-xs"
                              : "text-[#667085] hover:text-[#101828]"
                          }`}
                        >
                          Vista PDF
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="hidden text-[11px] text-[#667085] sm:inline">
                        Previsualizando:{" "}
                        <strong className="font-medium text-[#101828]">
                          {previewGrupo.nombre}
                        </strong>
                      </span>
                      {emailModalTab === "email" && (
                        <ActionButton
                          variant="outline"
                          size="sm"
                          icon={<Download className="h-3.5 w-3.5" />}
                          onClick={handleDownloadPreviewPdf}
                        >
                          Descargar PDF
                        </ActionButton>
                      )}
                    </div>
                  </div>

                  {emailModalTab === "email" || !attachPdf ? (
                    <div className="overflow-hidden rounded-xl border border-[#e4e7ec] bg-white">
                      {/* Cabecera estilo cliente de correo */}
                      <div className="border-b border-[#e4e7ec] bg-[#f9fafb] px-4 py-3.5">
                        <div className="flex items-start gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#101828] text-xs font-semibold tracking-tight text-white">
                            SD
                          </div>
                          <div className="min-w-0 flex-1 space-y-1 text-[11px]">
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                              <div className="min-w-0">
                                <span className="font-semibold text-[#101828]">
                                  Sur Desarrollos
                                </span>{" "}
                                <span className="text-[#667085]">
                                  &lt;liquidaciones@surdesarrollos.com.ar&gt;
                                </span>
                              </div>
                              <span className="shrink-0 text-[#667085]">
                                {emailDateLabel}
                              </span>
                            </div>
                            <div className="flex items-baseline gap-1.5">
                              <span className="text-[#667085]">Para:</span>
                              <span className="truncate font-medium text-[#101828]">
                                {previewGrupo.nombre} &lt;{previewGrupo.email}&gt;
                              </span>
                            </div>
                            <div className="flex items-baseline gap-1.5">
                              <span className="text-[#667085]">Asunto:</span>
                              <span className="truncate font-semibold text-[#101828]">
                                {emailSubject}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Franja de adjunto clickeable */}
                      {attachPdf && pdfFileName && (
                        <div className="flex items-center justify-between gap-2 border-b border-[#e4e7ec] bg-[#f9fafb]/60 px-4 py-2">
                          <button
                            type="button"
                            onClick={() => setEmailModalTab("pdf")}
                            className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#e4e7ec] bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#101828] transition-colors hover:border-[#465fff]/40 hover:bg-[#ecf3ff]/40"
                          >
                            <FileText className="h-3.5 w-3.5 shrink-0 text-[#465fff]" />
                            <span className="max-w-[260px] truncate">
                              {pdfFileName}
                            </span>
                            <span className="tabular-nums text-[#667085]">
                              {pdfSizeKb} KB
                            </span>
                          </button>
                          <span className="text-[11px] text-[#667085]">
                            Click para ver PDF
                          </span>
                        </div>
                      )}

                      {/* Cuerpo del correo */}
                      <div className="max-h-[340px] space-y-4 overflow-y-auto p-5 text-xs leading-relaxed text-[#344054]">
                        {activeMailType === "liquidacion" ? (
                          <>
                            <p className="font-medium text-[#101828]">
                              Hola {previewGrupo.nombre},
                            </p>
                            <p>
                              Te informamos que ya está disponible el resumen de
                              liquidación correspondiente a{" "}
                              <span className="font-medium text-[#101828]">
                                {resumenMes.label}
                              </span>{" "}
                              para{" "}
                              <span className="font-medium text-[#101828]">
                                {desarrolloActual.nombre}
                              </span>
                              .
                            </p>
                            <div className="divide-y divide-[#f2f4f7] border-y border-[#f2f4f7]">
                              <div className="flex flex-col gap-0.5 px-0 py-2.5">
                                <span className="text-[11px] font-medium text-[#667085]">
                                  Participación ({previewGrupo.porcentajeTotal}%)
                                </span>
                                <span className="text-xs font-medium text-[#101828]">
                                  {previewGrupo.unidades.join(", ")}
                                </span>
                              </div>
                              <div className="flex flex-col gap-0.5 px-0 py-2.5">
                                <span className="text-[11px] font-medium text-[#667085]">
                                  Neto distribuible del mes
                                </span>
                                <span className="font-heading text-sm font-semibold tabular-nums text-[#027a48]">
                                  $
                                  {previewGrupo.montoLiquidarTotal.toLocaleString(
                                    "es-AR",
                                  )}
                                </span>
                              </div>
                              <div className="flex flex-col gap-0.5 px-0 py-2.5">
                                <span className="text-[11px] font-medium text-[#667085]">
                                  Datos bancarios
                                </span>
                                <span className="text-xs font-medium text-[#101828]">
                                  {previewGrupo.banco} · CBU terminación{" "}
                                  {previewGrupo.cbu.slice(-4)}
                                </span>
                              </div>
                            </div>
                            <div className="pt-0.5">
                              <span className="inline-flex items-center justify-center rounded-lg bg-[#101828] px-3.5 py-2 text-xs font-medium text-white">
                                Ver detalle en Portal Inversor
                              </span>
                            </div>
                          </>
                        ) : (
                          <>
                            <p className="font-medium text-[#101828]">
                              Hola {previewGrupo.nombre},
                            </p>
                            <p>
                              Te confirmamos que la transferencia correspondiente a{" "}
                              <span className="font-medium text-[#101828]">
                                {resumenMes.label}
                              </span>{" "}
                              en{" "}
                              <span className="font-medium text-[#101828]">
                                {desarrolloActual.nombre}
                              </span>{" "}
                              fue acreditada correctamente.
                            </p>
                            <div className="divide-y divide-[#f2f4f7] border-y border-[#f2f4f7]">
                              <div className="flex flex-col gap-0.5 px-0 py-2.5">
                                <span className="text-[11px] font-medium text-[#667085]">
                                  Importe transferido
                                </span>
                                <span className="font-heading text-sm font-semibold tabular-nums text-[#027a48]">
                                  $
                                  {previewGrupo.montoLiquidarTotal.toLocaleString(
                                    "es-AR",
                                  )}
                                </span>
                              </div>
                              <div className="flex flex-col gap-0.5 px-0 py-2.5">
                                <span className="text-[11px] font-medium text-[#667085]">
                                  Cuenta destino
                                </span>
                                <span className="text-xs font-medium text-[#101828]">
                                  {previewGrupo.banco} · CBU terminación{" "}
                                  {previewGrupo.cbu.slice(-4)}
                                </span>
                              </div>
                              <div className="flex flex-col gap-0.5 px-0 py-2.5">
                                <span className="text-[11px] font-medium text-[#667085]">Estado</span>
                                <span className="text-xs font-medium text-[#027a48]">
                                  Pagado
                                </span>
                              </div>
                            </div>
                            <div className="pt-0.5">
                              <span className="inline-flex items-center justify-center rounded-lg bg-[#101828] px-3.5 py-2 text-xs font-medium text-white">
                                Ver comprobante en Portal Inversor
                              </span>
                            </div>
                          </>
                        )}

                        {mailAdditionalComment.trim() && (
                          <div className="border-t border-[#e4e7ec] pt-3">
                            <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-[#667085]">
                              Comentario adicional
                            </p>
                            <p className="whitespace-pre-line text-xs leading-relaxed text-[#344054]">
                              {mailAdditionalComment.trim()}
                            </p>
                          </div>
                        )}

                        <div className="border-t border-[#e4e7ec] pt-3 text-[11px] text-[#667085]">
                          <p className="font-medium text-[#101828]">
                            Administración · Sur Desarrollos
                          </p>
                          <p>
                            {desarrolloActual.fideicomiso} ·{" "}
                            {desarrolloActual.ubicacion}
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex h-[460px] flex-col items-center justify-center rounded-xl border border-[#e4e7ec] bg-[#f9fafb] p-8 text-center">
                      <div className="relative mb-5">
                        <svg
                          viewBox="0 0 180 144"
                          fill="none"
                          xmlns="http://www.w3.org/2000/svg"
                          className="h-36 w-44"
                          aria-hidden="true"
                        >
                          {/* Página 3 (cierre) */}
                          <rect
                            x="44"
                            y="6"
                            width="96"
                            height="120"
                            rx="8"
                            fill="#f2f4f7"
                            stroke="#d0d5dd"
                            strokeWidth="1"
                          />
                          {/* Página 2 (resumen) */}
                          <rect
                            x="36"
                            y="12"
                            width="96"
                            height="120"
                            rx="8"
                            fill="#fcfcfd"
                            stroke="#d0d5dd"
                            strokeWidth="1"
                          />
                          {/* Página 1 (portada principal) */}
                          <rect
                            x="28"
                            y="18"
                            width="96"
                            height="120"
                            rx="8"
                            fill="#ffffff"
                            stroke="#e4e7ec"
                            strokeWidth="1.25"
                          />

                          {/* Isotipo Sur Desarrollos */}
                          <g transform="translate(38, 28) scale(0.68)">
                            <rect
                              x="1"
                              y="1"
                              width="30"
                              height="30"
                              rx="7"
                              fill="#ffffff"
                              stroke="#e4e7ec"
                              strokeWidth="1"
                            />
                            <path
                              d="M9 23.5V11.5L16 8V23.5"
                              stroke="#101828"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                            <path
                              d="M16 13.5H23V23.5"
                              stroke="#465fff"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                            <path
                              d="M12.5 13.5V19.5"
                              stroke="#465fff"
                              strokeWidth="2"
                              strokeLinecap="round"
                            />
                            <path
                              d="M19.5 17V19.5"
                              stroke="#101828"
                              strokeWidth="2"
                              strokeLinecap="round"
                            />
                            <path
                              d="M7 23.5H25"
                              stroke="#101828"
                              strokeWidth="2"
                              strokeLinecap="round"
                            />
                          </g>

                          {/* Encabezado y título del reporte */}
                          <rect
                            x="66"
                            y="31"
                            width="44"
                            height="4"
                            rx="2"
                            fill="#101828"
                          />
                          <rect
                            x="66"
                            y="39"
                            width="30"
                            height="3"
                            rx="1.5"
                            fill="#98a2b3"
                          />

                          {/* Separador */}
                          <line
                            x1="38"
                            y1="56"
                            x2="114"
                            y2="56"
                            stroke="#e4e7ec"
                            strokeWidth="1"
                          />

                          {/* Tarjetas KPI resumen */}
                          <rect
                            x="38"
                            y="63"
                            width="23"
                            height="16"
                            rx="3"
                            fill="#f9fafb"
                            stroke="#e4e7ec"
                            strokeWidth="1"
                          />
                          <rect
                            x="65"
                            y="63"
                            width="23"
                            height="16"
                            rx="3"
                            fill="#f9fafb"
                            stroke="#e4e7ec"
                            strokeWidth="1"
                          />
                          <rect
                            x="92"
                            y="63"
                            width="22"
                            height="16"
                            rx="3"
                            fill="#ecf3ff"
                            stroke="#c7d7fe"
                            strokeWidth="1"
                          />

                          {/* Líneas de tabla ejecutiva */}
                          <rect
                            x="38"
                            y="88"
                            width="76"
                            height="3.5"
                            rx="1.75"
                            fill="#101828"
                            opacity="0.85"
                          />
                          <rect
                            x="38"
                            y="96"
                            width="60"
                            height="2.5"
                            rx="1.25"
                            fill="#d0d5dd"
                          />
                          <rect
                            x="38"
                            y="103"
                            width="72"
                            height="2.5"
                            rx="1.25"
                            fill="#d0d5dd"
                          />
                          <rect
                            x="38"
                            y="110"
                            width="52"
                            height="2.5"
                            rx="1.25"
                            fill="#d0d5dd"
                          />

                          {/* Pie de página */}
                          <line
                            x1="38"
                            y1="123"
                            x2="114"
                            y2="123"
                            stroke="#f2f4f7"
                            strokeWidth="1"
                          />
                          <rect
                            x="38"
                            y="128"
                            width="28"
                            height="2.5"
                            rx="1.25"
                            fill="#98a2b3"
                          />
                          <rect
                            x="98"
                            y="128"
                            width="16"
                            height="2.5"
                            rx="1.25"
                            fill="#465fff"
                            opacity="0.8"
                          />
                        </svg>
                        <span className="absolute -right-2 bottom-1 rounded-full border border-[#e4e7ec] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#101828] shadow-xs">
                          PDF · 3 páginas
                        </span>
                      </div>

                      <p className="max-w-md truncate text-sm font-semibold text-[#101828]">
                        {pdfFileName || "Reporte_Liquidacion.pdf"}
                      </p>
                      <p className="mt-1 text-xs text-[#667085]">
                        {previewGrupo.nombre} · {resumenMes.mes}
                        {pdfSizeKb > 0 ? ` · ${pdfSizeKb} KB` : ""}
                      </p>

                      <div className="mt-5">
                        <ActionButton
                          variant="primary"
                          size="sm"
                          icon={<Download className="h-3.5 w-3.5" />}
                          onClick={handleDownloadPreviewPdf}
                        >
                          Descargar reporte de prueba
                        </ActionButton>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 items-center justify-between gap-3 border-t border-[#e4e7ec] bg-[#f9fafb] px-5 py-3">
                <div className="min-w-0 flex-1">
                  {mailSendError && (
                    <p role="alert" className="truncate text-xs text-[#b42318]">
                      {mailSendError}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <ActionButton
                    variant="outline"
                    size="sm"
                    disabled={isSendingMail}
                    onClick={closeMailModal}
                  >
                    Cancelar
                  </ActionButton>
                  <ActionButton
                    variant="primary"
                    size="sm"
                    disabled={isSendingMail}
                    icon={<Send className="h-3.5 w-3.5" />}
                    onClick={() => void handleConfirmMailModal()}
                  >
                    {isSendingMail
                      ? "Enviando..."
                      : mailModalTarget.type === "single"
                        ? mailModalTarget.grupo.mailEnviado
                          ? "Reenviar aviso"
                          : "Enviar notificacion"
                        : `Enviar a ${mailModalTarget.grupos.length}`}
                  </ActionButton>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      <AutomatizacionesModal
        open={autoModalOpen}
        desarrolloNombre={desarrolloActual.nombreCorto}
        config={autoConfig}
        onClose={() => setAutoModalOpen(false)}
        onSave={(nextConfig) => {
          setAutoConfig(nextConfig);
          setAutoModalOpen(false);
          void fetch("/api/automatizaciones", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              id: desarrolloActual.id,
              config: nextConfig,
            }),
          }).catch((err) => {
            console.error("[LiquidacionesMesTable] Error guardando automatizaciones:", err);
          });
          if (nextConfig.autoPagoPorComprobante.enabled) {
            let pagosRegistrados = 0;
            for (const g of inversoresAgrupados) {
              const comprobanteKey = `${resumenMes.mes}::${g.key}`;
              if (
                comprobantesByKey[comprobanteKey] &&
                g.estadoPago === "Pendiente"
              ) {
                for (const id of g.inversorIds) {
                  onRegistrarPago(id, undefined, resumenMes.mes);
                }
                pagosRegistrados += 1;
              }
            }
            if (pagosRegistrados > 0) {
              showToast(
                pagosRegistrados === 1
                  ? "Automatizaciones actualizadas y 1 pago pendiente registrado."
                  : `Automatizaciones actualizadas y ${pagosRegistrados} pagos pendientes registrados.`,
              );
              return;
            }
          }
          showToast("Automatizaciones del pool actualizadas.");
        }}
      />

      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/*"
        onChange={handleFileInputChange}
        className="hidden"
      />

      <FloatingToast
        message={toastMessage}
        variant="success"
        onClose={() => setToastMessage(null)}
      />

      {previewPdf && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#101828]/50 p-4"
          onClick={() => setPreviewPdf(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="liquidacion-pdf-preview-title"
            className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#e4e7ec] bg-white shadow-theme-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-[#e4e7ec] px-5 py-3.5">
              <div className="min-w-0">
                <h3
                  id="liquidacion-pdf-preview-title"
                  className="truncate text-sm font-semibold text-[#101828]"
                >
                  Liquidación · {previewPdf.nombre}
                </h3>
                <p className="mt-0.5 truncate text-xs text-[#667085]">
                  {previewPdf.periodo} · {previewPdf.fileName}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <a
                  href={previewPdf.url}
                  download={previewPdf.fileName}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#d0d5dd] bg-white px-3 py-1.5 text-xs font-medium text-[#344054] transition-colors hover:bg-[#f9fafb] hover:text-[#101828]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Descargar PDF
                </a>
                <button
                  type="button"
                  aria-label="Cerrar"
                  onClick={() => setPreviewPdf(null)}
                  className="rounded-lg p-1.5 text-[#667085] transition-colors hover:bg-[#f2f4f7] hover:text-[#101828]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-hidden bg-[#f9fafb] p-4">
              <iframe
                src={previewPdf.url}
                title={previewPdf.fileName}
                className="h-[72vh] w-full rounded-lg border border-gray-200 bg-gray-50"
              />
            </div>
          </div>
        </div>
      )}

      {previewComprobante && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#101828]/50 p-4"
          onClick={() => setPreviewComprobante(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="comprobante-preview-title"
            className="w-full max-w-2xl overflow-hidden rounded-2xl border border-[#e4e7ec] bg-white shadow-theme-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#e4e7ec] px-5 py-3.5">
              <div className="min-w-0">
                <h3
                  id="comprobante-preview-title"
                  className="truncate text-sm font-semibold text-[#101828]"
                >
                  Comprobante · {previewComprobante.nombre}
                </h3>
                <p className="mt-0.5 truncate text-xs text-[#667085]">
                  {previewComprobante.adjunto.name} ·{" "}
                  {previewComprobante.adjunto.sizeLabel}
                </p>
              </div>
              <button
                type="button"
                aria-label="Cerrar"
                onClick={() => setPreviewComprobante(null)}
                className="rounded-lg p-1 text-[#667085] transition-colors hover:bg-[#f2f4f7] hover:text-[#101828]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="bg-[#f9fafb] p-5">
              {previewComprobante.adjunto.type.startsWith("image/") ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewComprobante.adjunto.url}
                  alt={previewComprobante.adjunto.name}
                  className="mx-auto max-h-[65vh] w-auto rounded-lg border border-[#e4e7ec] object-contain"
                />
              ) : previewComprobante.adjunto.type === "application/pdf" ||
                previewComprobante.adjunto.name
                  .toLowerCase()
                  .endsWith(".pdf") ? (
                <iframe
                  src={previewComprobante.adjunto.url}
                  title={previewComprobante.adjunto.name}
                  className="h-[65vh] w-full rounded-lg border border-[#e4e7ec] bg-white"
                />
              ) : (
                <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-[#e4e7ec] bg-white px-6 py-10 text-center">
                  <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#e4e7ec] bg-[#f9fafb] text-[#344054]">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 max-w-full">
                    <p className="truncate text-sm font-medium text-[#101828]">
                      {previewComprobante.adjunto.name}
                    </p>
                    <p className="mt-0.5 text-xs text-[#667085]">
                      {previewComprobante.adjunto.sizeLabel} · Vista previa no
                      disponible para este formato
                    </p>
                  </div>
                  <a
                    href={previewComprobante.adjunto.url}
                    download={previewComprobante.adjunto.name}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#101828] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#1d2939]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Descargar archivo
                  </a>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e4e7ec] bg-[#f9fafb] px-5 py-3">
              <div className="flex items-center gap-2">
                <ActionButton
                  variant="outline"
                  size="sm"
                  icon={<FileUp className="h-3.5 w-3.5" />}
                  onClick={() => {
                    const key = previewComprobante.key;
                    setPreviewComprobante(null);
                    handleOpenComprobantePicker(key);
                  }}
                >
                  Reemplazar archivo
                </ActionButton>
                <ActionButton
                  variant="outline"
                  size="sm"
                  icon={<X className="h-3.5 w-3.5" />}
                  onClick={() => {
                    const key = previewComprobante.key;
                    setPreviewComprobante(null);
                    handleRemoveComprobante(key);
                  }}
                >
                  Quitar
                </ActionButton>
              </div>
              <ActionButton
                variant="primary"
                size="sm"
                onClick={() => setPreviewComprobante(null)}
              >
                Cerrar
              </ActionButton>
            </div>
          </div>
        </div>
      )}

      {docHoverTooltip &&
        !docConfirmTooltip &&
        typeof document !== "undefined" &&
        (() => {
          const zoom = getCssZoom();
          const showBelow = docHoverTooltip.rect.top / zoom < 40;
          const left =
            docHoverTooltip.rect.left / zoom +
            docHoverTooltip.rect.width / zoom / 2;
          const top = showBelow
            ? docHoverTooltip.rect.bottom / zoom + 6
            : docHoverTooltip.rect.top / zoom - 6;
          return createPortal(
            <div
              role="tooltip"
              style={{
                left,
                top,
                transform: showBelow
                  ? "translate(-50%, 0)"
                  : "translate(-50%, -100%)",
              }}
              className="pointer-events-none fixed z-50 rounded-lg bg-[#101828] px-2.5 py-1 text-[11px] font-medium text-white shadow-sm whitespace-nowrap"
            >
              {docHoverTooltip.text}
            </div>,
            document.body,
          );
        })()}

      {docConfirmTooltip &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={docConfirmTooltipRef}
            role="dialog"
            aria-label={docConfirmTooltip.title}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: "fixed",
              top: docConfirmPosition.top,
              left: docConfirmPosition.left,
              transform: docConfirmPosition.openUpward
                ? "translateY(-100%)"
                : undefined,
            }}
            className="z-50 w-60 rounded-xl border border-[#e4e7ec] bg-white p-3 shadow-theme-lg"
          >
            <p className="text-xs font-semibold text-[#101828]">
              {docConfirmTooltip.title}
            </p>
            {docConfirmTooltip.action !== "send_whatsapp" && (
              <p className="mt-0.5 truncate text-[11px] text-[#667085]">
                {docConfirmTooltip.grupo.nombre}
              </p>
            )}
            <div className="mt-2.5 flex items-center justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setDocConfirmTooltip(null)}
                className="cursor-pointer rounded-lg border border-[#e4e7ec] bg-white px-2.5 py-1 text-[11px] font-medium text-[#344054] transition-colors hover:bg-[#f9fafb]"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  if (docConfirmTooltip.action === "generate_pdf") {
                    handleGenerateAndSaveLiquidacionPdf([
                      docConfirmTooltip.grupo,
                    ]);
                  } else if (
                    docConfirmTooltip.action === "remove_liquidacion"
                  ) {
                    handleRemoveLiquidacionDoc(
                      getPdfPersistKey(docConfirmTooltip.grupo.key),
                    );
                  } else if (docConfirmTooltip.action === "send_whatsapp") {
                    const now = new Date();
                    const dd = String(now.getDate()).padStart(2, "0");
                    const mm = String(now.getMonth() + 1).padStart(2, "0");
                    const yyyy = now.getFullYear();
                    const fechaHoy = `${dd}/${mm}/${yyyy}`;
                    setWhatsappSentByKey((prev) => ({
                      ...prev,
                      [docConfirmTooltip.key]: fechaHoy,
                    }));
                    void fetch("/api/pagos", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        desarrolloId: desarrolloActual.id,
                        mes: resumenMes.mes,
                        inversorIds: docConfirmTooltip.grupo.inversorIds,
                        whatsappEnviado: true,
                        fechaWhatsappEnviado: fechaHoy,
                      }),
                    }).catch((err) => {
                      console.error("[LiquidacionesMesTable] Error guardando whatsapp:", err);
                    });
                    showToast(
                      `WhatsApp enviado a ${docConfirmTooltip.grupo.nombre} (modo demo).`,
                    );
                  } else {
                    handleRemoveComprobante(docConfirmTooltip.key);
                  }
                  setDocConfirmTooltip(null);
                }}
                className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-medium text-white transition-colors ${
                  docConfirmTooltip.action === "generate_pdf"
                    ? "bg-[#465fff] hover:bg-[#3641f5]"
                    : docConfirmTooltip.action === "send_whatsapp"
                      ? "bg-[#12b76a] hover:bg-[#039855]"
                      : "bg-[#d92d20] hover:bg-[#b42318]"
                }`}
              >
                {docConfirmTooltip.action === "generate_pdf"
                  ? "Generar"
                  : docConfirmTooltip.action === "send_whatsapp"
                    ? "Enviar WhatsApp"
                    : "Quitar"}
              </button>
            </div>
          </div>,
          document.body,
        )}

      {prefPopover &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={prefPopoverRef}
            data-table-portal="true"
            role="menu"
            aria-label={`Preferencia de notificación para ${prefPopover.grupo.nombre}`}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: "fixed",
              top: prefPopoverPosition.top,
              left: prefPopoverPosition.left,
              transform: prefPopoverPosition.openUpward
                ? "translateY(-100%)"
                : undefined,
            }}
            className="z-50 w-48 rounded-xl border border-[#e4e7ec] bg-white p-1.5 shadow-theme-lg"
          >
            <p className="px-2 py-1 text-[11px] font-semibold text-[#667085]">
              Canal preferido
            </p>
            {(
              [
                { value: "mail", label: "Solo Mail" },
                { value: "whatsapp", label: "Solo WhatsApp" },
                { value: "ambos", label: "Mail y WhatsApp" },
              ] as const
            ).map((opt) => {
              const isSelectedPref =
                prefPopover.grupo.preferenciaNotificacion === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="menuitemradio"
                  aria-checked={isSelectedPref}
                  onClick={() => {
                    const targetGrupo = prefPopover.grupo;
                    setPrefPopover(null);
                    void actualizarPreferenciaInversor(
                      targetGrupo.inversorIds,
                      opt.value,
                    );
                    showToast(
                      `Preferencia de ${targetGrupo.nombre}: ${opt.label}`,
                    );
                  }}
                  className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs transition-colors ${
                    isSelectedPref
                      ? "bg-[#f5f8ff] font-medium text-[#101828]"
                      : "text-[#344054] hover:bg-[#f9fafb]"
                  }`}
                >
                  <span>{opt.label}</span>
                  {isSelectedPref && (
                    <Check className="h-3.5 w-3.5 text-[#465fff]" />
                  )}
                </button>
              );
            })}
          </div>,
          document.body,
        )}

      {postComprobantePrompt &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={postComprobantePromptRef}
            data-table-portal="true"
            role="dialog"
            aria-label={`Enviar notificación a ${postComprobantePrompt.grupo.nombre}`}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: "fixed",
              top: postComprobantePosition.top,
              left: postComprobantePosition.left,
              transform: postComprobantePosition.openUpward
                ? "translateY(-100%)"
                : undefined,
            }}
            className="z-50 w-72 rounded-xl border border-[#e4e7ec] bg-white p-3 shadow-theme-lg"
          >
            <p className="text-xs font-semibold leading-snug text-[#101828]">
              Comprobante adjuntado. ¿Enviar notificación a{" "}
              {postComprobantePrompt.grupo.nombre}?
            </p>
            <div className="mt-2.5 flex flex-wrap items-center justify-end gap-1.5">
              {(() => {
                const pref = postComprobantePrompt.grupo.preferenciaNotificacion;
                const handleOpenMail = () => {
                  const targetGrupo = postComprobantePrompt.grupo;
                  setPostComprobantePrompt(null);
                  openMailModal({
                    type: "single",
                    grupo: targetGrupo,
                    mailType: "comprobante",
                  });
                };
                const handleOpenWhatsapp = () => {
                  const { key, grupo, anchorRect } = postComprobantePrompt;
                  setPostComprobantePrompt(null);
                  setDocConfirmTooltip({
                    action: "send_whatsapp",
                    key,
                    grupo,
                    title: `¿Enviar comprobante de ${resumenMes.label} por WhatsApp a ${grupo.nombre}?`,
                    anchorRect,
                  });
                };

                const mailBtn = (isPrimary: boolean) => (
                  <button
                    key="mail"
                    type="button"
                    onClick={handleOpenMail}
                    className={
                      isPrimary
                        ? "cursor-pointer rounded-lg bg-[#465fff] px-2.5 py-1 text-[11px] font-medium text-white transition-colors hover:bg-[#3641f5]"
                        : "cursor-pointer rounded-lg border border-[#e4e7ec] bg-white px-2.5 py-1 text-[11px] font-medium text-[#344054] transition-colors hover:bg-[#f9fafb]"
                    }
                  >
                    Mail
                  </button>
                );

                const whatsappBtn = (isPrimary: boolean) => (
                  <button
                    key="whatsapp"
                    type="button"
                    onClick={handleOpenWhatsapp}
                    className={
                      isPrimary
                        ? "cursor-pointer rounded-lg bg-[#12b76a] px-2.5 py-1 text-[11px] font-medium text-white transition-colors hover:bg-[#039855]"
                        : "cursor-pointer rounded-lg border border-[#e4e7ec] bg-white px-2.5 py-1 text-[11px] font-medium text-[#344054] transition-colors hover:bg-[#f9fafb]"
                    }
                  >
                    WhatsApp
                  </button>
                );

                const dismissBtn = (
                  <button
                    key="dismiss"
                    type="button"
                    onClick={() => setPostComprobantePrompt(null)}
                    className="cursor-pointer rounded-lg border border-[#e4e7ec] bg-white px-2.5 py-1 text-[11px] font-medium text-[#667085] transition-colors hover:bg-[#f9fafb] hover:text-[#101828]"
                  >
                    Ahora no
                  </button>
                );

                if (pref === "mail") {
                  return (
                    <>
                      {dismissBtn}
                      {whatsappBtn(false)}
                      {mailBtn(true)}
                    </>
                  );
                }
                if (pref === "whatsapp") {
                  return (
                    <>
                      {dismissBtn}
                      {mailBtn(false)}
                      {whatsappBtn(true)}
                    </>
                  );
                }
                return (
                  <>
                    {dismissBtn}
                    {mailBtn(true)}
                    {whatsappBtn(true)}
                  </>
                );
              })()}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
