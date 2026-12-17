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
  ArrowUpRight,
  Building2,
  Check,
  ChevronDown,
  Mail,
  Plus,
  Receipt,
  Trash2,
  Users,
  X,
} from "lucide-react";
import {
  notifyHoverOpen,
  useHoverCloseOnOtherOpen,
} from "@/components/ui/hover-coordinator";
import {
  NuevoInversorInput,
  useSurData,
} from "@/context/SurDataContext";
import {
  EstadoEtapaUnidad,
  MESES_POOL,
} from "@/data/sur-mock";
import {
  computeEffectivePoolPct,
  computeTotalSubscribedUnits,
  computeUnitShareInPool,
  matchesUnidadCode,
  parseInvestorUnidadParts,
} from "@/lib/pool-calculations";
import {
  DataTable,
  DataTableColumn,
  FilterBar,
  FloatingToast,
  QuickNotifyModal,
  QuickNotifyRecipient,
  RowActionsMenu,
} from "@/components/ui";

const PAGE_SIZE = 20;

interface InversorUnidadDetalle {
  id: string;
  nombre: string;
  email?: string;
  rawUnidad: string;
  fraccionLabel: string;
  porcentajeUnidadEnPool: number;
  porcentajeTotalInversor: number;
}

interface UnidadRow {
  codigo: string;
  piso: string;
  tipologia: string;
  m2: number;
  estadoEtapa: EstadoEtapaUnidad;
  inversoresVinculados: InversorUnidadDetalle[];
  totalPorcentajePool: number;
  porcentajeComprado: number;
  tieneFideicomiso: boolean;
  nochesAlquiladas: number;
  reservasMesCount: number;
  facturadoMesArs: number;
}

function extractPorcentajeUnidad(unidadText: string): number {
  const pctMatch = unidadText.match(/(\d+(?:[.,]\d+)?)\s*%/);
  if (pctMatch) {
    const parsed = Number(pctMatch[1].replace(",", "."));
    return Number.isFinite(parsed) ? parsed : 100;
  }
  return 100;
}

function matchesUnidad(unidadText: string, depto: string): boolean {
  const escaped = depto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(`(^|[^A-Za-z0-9])${escaped}([^A-Za-z0-9]|$)`, "i");
  return regex.test(unidadText);
}

function extractFraccionLabel(unidadText: string): string {
  const pctMatch = unidadText.match(/(\d+(?:[.,]\d+)?%)/);
  if (pctMatch) {
    return `${pctMatch[1]} de la unidad`;
  }
  if (/completo/i.test(unidadText)) {
    return "100% de la unidad";
  }
  return "Titularidad compartida";
}

function parsePiso(depto: string): string {
  const match = depto.match(/^(\d+)/);
  return match ? `Piso ${match[1]}` : "Sin piso";
}

function formatArs(value: number): string {
  return `$${Math.round(value).toLocaleString("es-AR")}`;
}

interface TooltipPosition {
  top: number;
  left: number;
  openUpward: boolean;
}

const TOOLTIP_MIN_WIDTH = 240;
const ESTADO_POPOVER_WIDTH = 196;
const TOOLTIP_GAP = 6;
const VIEWPORT_MARGIN = 12;

function getCssZoom(): number {
  if (typeof window === "undefined") return 1;
  return parseFloat(window.getComputedStyle(document.documentElement).zoom || "1") || 1;
}

const ESTADOS_ETAPA_OPTIONS: {
  value: EstadoEtapaUnidad;
  label: string;
  dotClass: string;
  badgeClass: string;
}[] = [
  {
    value: "Activa en Pool",
    label: "Activa en Pool",
    dotClass: "bg-emerald-500",
    badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-700",
  },
  {
    value: "En construccion",
    label: "En construccion",
    dotClass: "bg-amber-500",
    badgeClass: "border-amber-200 bg-amber-50 text-amber-700",
  },
];

function EstadoEtapaCell({
  codigo,
  estadoEtapa,
  onChangeEstado,
}: {
  codigo: string;
  estadoEtapa: EstadoEtapaUnidad;
  onChangeEstado: (estado: EstadoEtapaUnidad) => void;
}) {
  const instanceId = useId();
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

    const rect = trigger.getBoundingClientRect();
    const estimatedHeight = 112;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward =
      spaceBelow < estimatedHeight + TOOLTIP_GAP && rect.top > estimatedHeight;

    const top = openUpward
      ? rect.top - TOOLTIP_GAP
      : rect.bottom + TOOLTIP_GAP;
    const maxLeft = Math.max(8, window.innerWidth - ESTADO_POPOVER_WIDTH - 16);
    const left = Math.min(Math.max(8, rect.left), maxLeft);

    setPosition({ top, left, openUpward });
  }, []);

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
        popoverRef.current?.contains(target)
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

  const currentOption =
    ESTADOS_ETAPA_OPTIONS.find((opt) => opt.value === estadoEtapa) ??
    ESTADOS_ETAPA_OPTIONS[0];

  return (
    <div
      className="relative inline-flex"
      onClick={(e) => e.stopPropagation()}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Cambiar estado de etapa de unidad ${codigo}`}
        onClick={(e) => {
          e.stopPropagation();
          if (open) {
            closeImmediate();
          } else {
            openNow();
          }
        }}
        className={`group inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap transition-all focus:outline-none ${currentOption.badgeClass} ${
          open ? "ring-2 ring-[#465fff]/25" : "hover:brightness-95"
        }`}
      >
        <span>{estadoEtapa}</span>
        <ChevronDown
          className={`h-3 w-3 shrink-0 transition-transform ${
            open
              ? "rotate-180 text-[#465fff]"
              : "opacity-75 group-hover:opacity-100"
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
            aria-label={`Estado de etapa para unidad ${codigo}`}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: "fixed",
              top: position.top,
              left: position.left,
              transform: position.openUpward ? "translateY(-100%)" : undefined,
            }}
            className="z-50 w-[196px] rounded-xl border border-[#e4e7ec] bg-white p-1.5 shadow-theme-lg"
          >
            <div className="mb-1 border-b border-[#f2f4f7] px-2.5 py-1 text-[11px] font-medium text-[#667085]">
              Estado de etapa
            </div>
            <div className="space-y-0.5">
              {ESTADOS_ETAPA_OPTIONS.map((option) => {
                const isSelected = option.value === estadoEtapa;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="menuitemradio"
                    aria-checked={isSelected}
                    onClick={() => {
                      if (option.value !== estadoEtapa) {
                        onChangeEstado(option.value);
                      }
                      closeImmediate();
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                      isSelected
                        ? "bg-[#f9fafb] font-medium text-[#101828]"
                        : "text-[#344054] hover:bg-[#f9fafb]"
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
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
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}

function EstadoEtapaHeaderAction({
  selectedCount,
  onSelectEstado,
}: {
  selectedCount: number;
  onSelectEstado: (estado: EstadoEtapaUnidad) => void;
}) {
  const instanceId = useId();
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

    const rect = trigger.getBoundingClientRect();
    const estimatedHeight = 112;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward =
      spaceBelow < estimatedHeight + TOOLTIP_GAP && rect.top > estimatedHeight;

    const top = openUpward
      ? rect.top - TOOLTIP_GAP
      : rect.bottom + TOOLTIP_GAP;
    const maxLeft = Math.max(8, window.innerWidth - ESTADO_POPOVER_WIDTH - 16);
    const left = Math.min(Math.max(8, rect.left), maxLeft);

    setPosition({ top, left, openUpward });
  }, []);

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
        popoverRef.current?.contains(target)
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

  return (
    <div
      className="relative inline-flex shrink-0"
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        ref={triggerRef}
        type="button"
        title="Cambiar estado de las seleccionadas"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Cambiar estado de etapa para ${selectedCount} ${selectedCount === 1 ? "unidad seleccionada" : "unidades seleccionadas"}`}
        onClick={(e) => {
          e.stopPropagation();
          if (open) {
            closeImmediate();
          } else {
            openNow();
          }
        }}
        className={`inline-flex cursor-pointer items-center gap-1 rounded-md bg-[#eef2ff] px-1.5 py-0.5 text-[11px] font-medium normal-case tracking-normal text-[#465fff] whitespace-nowrap transition-colors hover:bg-[#e0e7ff] focus:outline-none ${
          open ? "ring-2 ring-[#465fff]/25" : ""
        }`}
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
            aria-label={`Cambiar estado de etapa para ${selectedCount} unidades`}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: "fixed",
              top: position.top,
              left: position.left,
              transform: position.openUpward ? "translateY(-100%)" : undefined,
            }}
            className="z-50 w-[196px] rounded-xl border border-[#e4e7ec] bg-white p-1.5 shadow-theme-lg"
          >
            <div className="mb-1 border-b border-[#f2f4f7] px-2.5 py-1 text-[11px] font-medium normal-case tracking-normal text-[#667085]">
              Cambiar {selectedCount}{" "}
              {selectedCount === 1 ? "unidad" : "unidades"}
            </div>
            <div className="space-y-0.5">
              {ESTADOS_ETAPA_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    closeImmediate();
                    onSelectEstado(option.value);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-normal normal-case tracking-normal text-[#344054] transition-colors hover:bg-[#f9fafb]"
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

const NOTIFY_POPOVER_WIDTH = 208;

function WhatsAppIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M3 21l1.65-3.8a9 9 0 1 1 3.4 2.9L3 21" />
      <path d="M9 10a.5.5 0 0 0 1 0V9a.5.5 0 0 0-1 0v1a5 5 0 0 0 5 5h1a.5.5 0 0 0 0-1h-1a.5.5 0 0 0 0 1" />
    </svg>
  );
}

function NotificacionHeaderAction({
  selectedCount,
  onNotify,
}: {
  selectedCount: number;
  onNotify: (channel: "mail" | "whatsapp") => void;
}) {
  const instanceId = useId();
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

    const rect = trigger.getBoundingClientRect();
    const estimatedHeight = 112;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward =
      spaceBelow < estimatedHeight + TOOLTIP_GAP && rect.top > estimatedHeight;

    const top = openUpward
      ? rect.top - TOOLTIP_GAP
      : rect.bottom + TOOLTIP_GAP;
    const maxLeft = Math.max(8, window.innerWidth - NOTIFY_POPOVER_WIDTH - 16);
    const left = Math.min(Math.max(8, rect.left), maxLeft);

    setPosition({ top, left, openUpward });
  }, []);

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
        popoverRef.current?.contains(target)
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

  return (
    <div
      className="relative inline-flex shrink-0"
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        ref={triggerRef}
        type="button"
        title="Notificar inversores de las unidades seleccionadas"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Notificar inversores de ${selectedCount} ${selectedCount === 1 ? "unidad seleccionada" : "unidades seleccionadas"}`}
        onClick={(e) => {
          e.stopPropagation();
          if (open) {
            closeImmediate();
          } else {
            openNow();
          }
        }}
        className={`inline-flex cursor-pointer items-center gap-1 rounded-md bg-[#eef2ff] px-1.5 py-0.5 text-[11px] font-medium normal-case tracking-normal text-[#465fff] whitespace-nowrap transition-colors hover:bg-[#e0e7ff] focus:outline-none ${
          open ? "ring-2 ring-[#465fff]/25" : ""
        }`}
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
            aria-label={`Notificar inversores de ${selectedCount} unidades`}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: "fixed",
              top: position.top,
              left: position.left,
              transform: position.openUpward ? "translateY(-100%)" : undefined,
            }}
            className="z-50 w-[208px] rounded-xl border border-[#e4e7ec] bg-white p-1.5 shadow-theme-lg"
          >
            <div className="mb-1 border-b border-[#f2f4f7] px-2.5 py-1 text-[11px] font-medium normal-case tracking-normal text-[#667085]">
              Notificar {selectedCount}{" "}
              {selectedCount === 1 ? "unidad" : "unidades"}
            </div>
            <div className="space-y-0.5">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  closeImmediate();
                  onNotify("mail");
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
                  closeImmediate();
                  onNotify("whatsapp");
                }}
                className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-normal normal-case tracking-normal text-[#344054] transition-colors hover:bg-[#f9fafb]"
              >
                <WhatsAppIcon className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                <span>Notificar por WhatsApp</span>
              </button>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}

interface UniqueInvestorOption {
  nombre: string;
  email: string;
  cuit: string;
  banco: string;
  cbu: string;
}

function InversoresCell({
  codigo,
  inversores,
  porcentajeComprado,
  totalDeptos,
  uniqueInvestors,
  onAddInversor,
  onRemoveInversor,
}: {
  codigo: string;
  inversores: InversorUnidadDetalle[];
  porcentajeComprado: number;
  totalDeptos: number;
  uniqueInvestors: UniqueInvestorOption[];
  onAddInversor: (input: NuevoInversorInput) => void;
  onRemoveInversor: (inv: InversorUnidadDetalle) => Promise<void> | void;
}) {
  const instanceId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const investorTriggerRef = useRef<HTMLButtonElement>(null);
  const investorMenuRef = useRef<HTMLDivElement>(null);

  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [investorDropdownOpen, setInvestorDropdownOpen] = useState(false);
  const [investorDropdownPos, setInvestorDropdownPos] = useState<{
    top: number;
    left: number;
    width: number;
    openUpward: boolean;
  }>({
    top: 0,
    left: 0,
    width: 240,
    openUpward: false,
  });
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [selectedInvestorKey, setSelectedInvestorKey] = useState<string>(
    () => uniqueInvestors[0]?.nombre ?? "__nuevo__",
  );
  const [nuevoNombre, setNuevoNombre] = useState("");
  const [fraccionInput, setFraccionInput] = useState("50");
  const [inlineError, setInlineError] = useState<string | null>(null);
  const [position, setPosition] = useState<TooltipPosition>({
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
    const margin = VIEWPORT_MARGIN / zoom;

    const popoverWidth = tooltipRef.current?.offsetWidth ?? TOOLTIP_MIN_WIDTH;
    const estimatedHeight = Math.max(
      84,
      inversores.length * 44 + (adding ? 210 : 72),
    );
    const popoverHeight = tooltipRef.current?.offsetHeight ?? estimatedHeight;

    const spaceBelow = viewportHeight - triggerBottom - margin;
    const spaceAbove = triggerTop - margin;
    const openUpward =
      spaceBelow < popoverHeight + TOOLTIP_GAP && spaceAbove > spaceBelow;

    const rawTop = openUpward
      ? triggerTop - TOOLTIP_GAP
      : triggerBottom + TOOLTIP_GAP;
    const top = openUpward
      ? Math.min(viewportHeight - margin, Math.max(margin + popoverHeight, rawTop))
      : Math.max(margin, Math.min(viewportHeight - margin - popoverHeight, rawTop));

    const maxLeft = Math.max(margin, viewportWidth - popoverWidth - margin);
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
  }, [inversores.length, adding]);

  useLayoutEffect(() => {
    if (!open || typeof window === "undefined") return;
    if (!tooltipRef.current) return;
    updatePosition();
  }, [open, adding, confirmRemoveId, inversores.length, updatePosition]);

  const updateInvestorDropdownPos = useCallback(() => {
    const trigger = investorTriggerRef.current;
    if (!trigger || typeof window === "undefined") return;

    const zoom = getCssZoom();
    const rect = trigger.getBoundingClientRect();
    const triggerTop = rect.top / zoom;
    const triggerBottom = rect.bottom / zoom;
    const triggerLeft = rect.left / zoom;
    const triggerWidth = rect.width / zoom;
    const viewportHeight = window.innerHeight / zoom;
    const margin = VIEWPORT_MARGIN / zoom;
    const dropdownGap = 4;
    const maxListHeight = 208;

    const spaceBelow = viewportHeight - triggerBottom - margin;
    const spaceAbove = triggerTop - margin;
    const openUpward =
      spaceBelow < maxListHeight + dropdownGap && spaceAbove > spaceBelow;

    const top = openUpward
      ? triggerTop - dropdownGap
      : triggerBottom + dropdownGap;

    setInvestorDropdownPos({
      top,
      left: triggerLeft,
      width: triggerWidth,
      openUpward,
    });
  }, []);

  useLayoutEffect(() => {
    if (!investorDropdownOpen || typeof window === "undefined") return;
    updateInvestorDropdownPos();
  }, [investorDropdownOpen, updateInvestorDropdownPos]);

  const openNow = useCallback(() => {
    notifyHoverOpen(instanceId);
    updatePosition();
    setOpen(true);
  }, [instanceId, updatePosition]);

  const closeImmediate = useCallback(() => {
    setOpen(false);
    setAdding(false);
    setInvestorDropdownOpen(false);
    setConfirmRemoveId(null);
    setRemovingId(null);
    setInlineError(null);
  }, []);

  useHoverCloseOnOtherOpen(instanceId, closeImmediate);

  useEffect(() => {
    if (!open) return;

    const handleMouseDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        investorDropdownOpen &&
        !investorTriggerRef.current?.contains(target) &&
        !investorMenuRef.current?.contains(target)
      ) {
        setInvestorDropdownOpen(false);
      }
      if (
        triggerRef.current?.contains(target) ||
        tooltipRef.current?.contains(target) ||
        investorMenuRef.current?.contains(target)
      ) {
        return;
      }
      closeImmediate();
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (investorDropdownOpen) {
          setInvestorDropdownOpen(false);
          investorTriggerRef.current?.focus();
          return;
        }
        if (confirmRemoveId !== null) {
          setConfirmRemoveId(null);
          return;
        }
        if (adding) {
          setAdding(false);
          setInvestorDropdownOpen(false);
          setInlineError(null);
          return;
        }
        closeImmediate();
        triggerRef.current?.focus();
      }
    };

    const handleScrollOrResize = () => {
      updatePosition();
      if (investorDropdownOpen) {
        updateInvestorDropdownPos();
      }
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
  }, [
    open,
    adding,
    investorDropdownOpen,
    confirmRemoveId,
    closeImmediate,
    updatePosition,
    updateInvestorDropdownPos,
  ]);

  const disponible = Math.max(
    0,
    Number((100 - porcentajeComprado).toFixed(2)),
  );

  const startAdding = () => {
    const suggested = disponible > 0 ? Math.min(50, disponible) : 0;
    setSelectedInvestorKey(uniqueInvestors[0]?.nombre ?? "__nuevo__");
    setInvestorDropdownOpen(false);
    setNuevoNombre("");
    setFraccionInput(String(suggested));
    setInlineError(null);
    setConfirmRemoveId(null);
    setAdding(true);
  };

  const handleConfirmRemove = async (inv: InversorUnidadDetalle) => {
    setRemovingId(inv.id);
    try {
      await onRemoveInversor(inv);
    } finally {
      setRemovingId(null);
      setConfirmRemoveId(null);
    }
  };

  const parsedFraccion = Number(fraccionInput);
  const exceedsDisponible =
    Number.isFinite(parsedFraccion) && parsedFraccion > disponible;
  const validFraccion =
    disponible > 0 &&
    Number.isFinite(parsedFraccion) &&
    parsedFraccion > 0 &&
    parsedFraccion <= disponible
      ? parsedFraccion
      : 0;
  const poolPct = computeUnitShareInPool(
    validFraccion,
    true,
    totalDeptos + validFraccion / 100,
  );

  const handleConfirmAdd = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setInlineError(null);

    if (disponible <= 0) {
      setInlineError("Esta unidad ya está cubierta al 100%.");
      return;
    }

    if (!Number.isFinite(parsedFraccion) || parsedFraccion <= 0) {
      setInlineError("Ingresá un porcentaje mayor a 0.");
      return;
    }

    if (parsedFraccion > disponible) {
      setInlineError(`Máximo disponible: ${disponible}%`);
      return;
    }

    const isNew = selectedInvestorKey === "__nuevo__";
    const existing = isNew
      ? undefined
      : uniqueInvestors.find((u) => u.nombre === selectedInvestorKey);

    const nombre = isNew ? nuevoNombre.trim() : (existing?.nombre ?? "");
    if (!nombre) {
      setInlineError("Ingresá el nombre del inversor.");
      return;
    }

    const fraccionClean = Number(parsedFraccion.toFixed(2));
    const poolClean = Number(poolPct.toFixed(2));

    onAddInversor({
      nombre,
      email: existing?.email,
      cuit: existing?.cuit ?? "",
      unidad: `${fraccionClean}% ${codigo}`,
      porcentaje: poolClean,
      banco: existing?.banco ?? "",
      cbu: existing?.cbu ?? "",
    });

    setAdding(false);
    setInlineError(null);
  };

  return (
    <div
      className="relative inline-flex"
      onClick={(e) => e.stopPropagation()}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-label={`Ver inversores de unidad ${codigo}`}
        onClick={(e) => {
          e.stopPropagation();
          if (open) {
            closeImmediate();
          } else {
            openNow();
          }
        }}
        className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 py-1 text-xs font-medium transition-colors focus:outline-none ${
          open
            ? "border-[#465fff] bg-[#ecf3ff] text-[#465fff]"
            : inversores.length === 0
              ? "border-[#e4e7ec] bg-[#f9fafb] font-normal text-[#667085] hover:border-[#d0d5dd] hover:bg-[#f2f4f7]"
              : "border-[#e4e7ec] bg-[#f9fafb] text-[#344054] hover:border-[#d0d5dd] hover:bg-[#f2f4f7]"
        }`}
      >
        <Users
          className={`h-3.5 w-3.5 shrink-0 ${
            open
              ? "text-[#465fff]"
              : inversores.length === 0
                ? "text-[#98a2b3]"
                : "text-[#667085]"
          }`}
        />
        <span>
          {inversores.length === 0
            ? "Sin asignar"
            : inversores.length === 1
              ? "1 inversor"
              : `${inversores.length} inversores`}
        </span>
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={tooltipRef}
            data-table-portal="true"
            role="dialog"
            aria-label={`Inversores de ${codigo}`}
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            style={{
              position: "fixed",
              top: position.top,
              left: position.left,
              transform: position.openUpward ? "translateY(-100%)" : undefined,
            }}
            className="z-50 min-w-[260px] max-w-[320px] rounded-xl border border-[#e4e7ec] bg-white p-3 shadow-theme-lg"
          >
            <div className="mb-2 flex items-center justify-between border-b border-[#f2f4f7] pb-1.5 text-[11px] font-medium text-[#667085]">
              <span>{codigo}</span>
              <span>
                {inversores.length === 0
                  ? "Sin titulares"
                  : inversores.length === 1
                    ? "1 titular"
                    : `${inversores.length} titulares`}
              </span>
            </div>

            {inversores.length > 0 ? (
              <div className="space-y-1">
                {inversores.map((inv) =>
                  confirmRemoveId === inv.id ? (
                    <div
                      key={inv.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[#fecdca] bg-[#fef3f2]/70 px-2 py-1.5 text-xs"
                    >
                      <span className="min-w-0 truncate font-medium text-[#b42318]">
                        ¿Quitar?
                      </span>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          disabled={removingId === inv.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleConfirmRemove(inv);
                          }}
                          className="cursor-pointer rounded-md bg-[#d92d20] px-2 py-0.5 text-[11px] font-medium text-white transition-colors hover:bg-[#b42318] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {removingId === inv.id ? "..." : "Quitar"}
                        </button>
                        <button
                          type="button"
                          disabled={removingId === inv.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmRemoveId(null);
                          }}
                          className="cursor-pointer rounded-md border border-[#e4e7ec] bg-white px-2 py-0.5 text-[11px] font-medium text-[#344054] transition-colors hover:bg-[#f9fafb] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          Cancelar
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div
                      key={inv.id}
                      className="group flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs transition-colors hover:bg-[#f9fafb]"
                    >
                      <Link
                        href={`/inversores/${inv.id}`}
                        onClick={() => closeImmediate()}
                        className="min-w-0 flex-1"
                      >
                        <p className="truncate font-medium text-[#101828] transition-colors group-hover:text-[#465fff]">
                          {inv.nombre}
                        </p>
                        <p className="text-[11px] text-[#667085]">
                          {inv.fraccionLabel}
                        </p>
                      </Link>
                      <span className="shrink-0 rounded-md border border-[#e4e7ec] bg-[#f9fafb] px-1.5 py-0.5 text-[11px] font-medium text-[#344054] tabular-nums">
                        {inv.porcentajeUnidadEnPool}% pool
                      </span>
                      <button
                        type="button"
                        aria-label={`Quitar a ${inv.nombre} de ${codigo}`}
                        title="Quitar de la unidad"
                        onClick={(e) => {
                          e.stopPropagation();
                          setAdding(false);
                          setInlineError(null);
                          setConfirmRemoveId(inv.id);
                        }}
                        className="shrink-0 cursor-pointer rounded-md p-1 text-[#98a2b3] transition-colors hover:bg-[#fef3f2] hover:text-[#b42318]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ),
                )}
              </div>
            ) : (
              !adding && (
                <p className="px-1 py-1 text-xs text-[#667085]">
                  Sin inversores asignados.
                </p>
              )
            )}

            {!adding ? (
              <div className="mt-2 border-t border-[#f2f4f7] pt-2">
                {disponible <= 0 ? (
                  <p className="py-1 text-center text-xs font-medium text-[#667085]">
                    Unidad completa (100%)
                  </p>
                ) : (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      startAdding();
                    }}
                    className="inline-flex w-full cursor-pointer items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-[#465fff] transition-colors hover:bg-[#ecf3ff]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Agregar inversor</span>
                  </button>
                )}
              </div>
            ) : (
              <form
                onSubmit={handleConfirmAdd}
                className="mt-2 space-y-2 border-t border-[#f2f4f7] pt-2.5"
              >
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-[#344054]">
                    Inversor
                  </label>
                  <button
                    ref={investorTriggerRef}
                    type="button"
                    aria-haspopup="listbox"
                    aria-expanded={investorDropdownOpen}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (investorDropdownOpen) {
                        setInvestorDropdownOpen(false);
                      } else {
                        updateInvestorDropdownPos();
                        setInvestorDropdownOpen(true);
                      }
                    }}
                    className="w-full flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-[#e4e7ec] bg-white px-2.5 py-1.5 text-left text-[12px] font-medium text-[#101828] hover:border-[#cfd5e2] focus:outline-none"
                  >
                    <span className="min-w-0 truncate">
                      {selectedInvestorKey === "__nuevo__"
                        ? "Nuevo inversor..."
                        : (uniqueInvestors.find(
                            (u) => u.nombre === selectedInvestorKey,
                          )?.nombre ?? "Nuevo inversor...")}
                    </span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 shrink-0 text-[#667085] transition-transform ${
                        investorDropdownOpen ? "rotate-180 text-[#465fff]" : ""
                      }`}
                    />
                  </button>

                  {investorDropdownOpen &&
                    typeof document !== "undefined" &&
                    createPortal(
                      <div
                        ref={investorMenuRef}
                        data-table-portal="true"
                        role="listbox"
                        aria-label={`Seleccionar inversor para ${codigo}`}
                        onClick={(e) => e.stopPropagation()}
                        onMouseDown={(e) => e.stopPropagation()}
                        style={{
                          position: "fixed",
                          top: investorDropdownPos.top,
                          left: investorDropdownPos.left,
                          width: investorDropdownPos.width,
                          transform: investorDropdownPos.openUpward
                            ? "translateY(-100%)"
                            : undefined,
                        }}
                        className="z-[9999] max-h-52 overflow-y-auto rounded-lg border border-[#e4e7ec] bg-white p-1 shadow-lg"
                      >
                        {uniqueInvestors.map((inv) => {
                          const isSelected = selectedInvestorKey === inv.nombre;
                          return (
                            <button
                              key={inv.nombre}
                              type="button"
                              role="option"
                              aria-selected={isSelected}
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedInvestorKey(inv.nombre);
                                setInvestorDropdownOpen(false);
                              }}
                              className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-[12px] transition-colors ${
                                isSelected
                                  ? "bg-[#eef2ff] font-medium text-[#465fff]"
                                  : "text-[#344054] hover:bg-[#f9fafb]"
                              }`}
                            >
                              <span className="min-w-0 truncate">{inv.nombre}</span>
                              {isSelected && (
                                <Check className="h-3.5 w-3.5 shrink-0 text-[#465fff]" />
                              )}
                            </button>
                          );
                        })}
                        {uniqueInvestors.length > 0 && (
                          <div className="my-1 border-t border-[#f2f4f7]" />
                        )}
                        <button
                          type="button"
                          role="option"
                          aria-selected={selectedInvestorKey === "__nuevo__"}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedInvestorKey("__nuevo__");
                            setInvestorDropdownOpen(false);
                          }}
                          className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-[12px] transition-colors ${
                            selectedInvestorKey === "__nuevo__"
                              ? "bg-[#eef2ff] font-medium text-[#465fff]"
                              : "text-[#344054] hover:bg-[#f9fafb]"
                          }`}
                        >
                          <span className="min-w-0 truncate">Nuevo inversor...</span>
                          {selectedInvestorKey === "__nuevo__" && (
                            <Check className="h-3.5 w-3.5 shrink-0 text-[#465fff]" />
                          )}
                        </button>
                      </div>,
                      document.body,
                    )}
                </div>

                {selectedInvestorKey === "__nuevo__" && (
                  <div>
                    <input
                      type="text"
                      placeholder="Nombre completo"
                      value={nuevoNombre}
                      onChange={(e) => setNuevoNombre(e.target.value)}
                      autoFocus
                      className="w-full rounded-lg border border-[#e4e7ec] bg-white px-2 py-1.5 text-xs text-[#101828] placeholder:text-[#98a2b3] focus:border-[#465fff] focus:outline-none"
                    />
                  </div>
                )}

                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="text-[11px] font-medium text-[#344054]">
                      % de la unidad
                    </label>
                    <span className="text-[11px] font-medium tabular-nums text-[#465fff]">
                      {poolPct.toFixed(2)}% pool
                    </span>
                  </div>
                  <input
                    type="number"
                    min={0.1}
                    max={disponible > 0 ? disponible : 0}
                    step="0.1"
                    disabled={disponible <= 0}
                    value={fraccionInput}
                    onChange={(e) => setFraccionInput(e.target.value)}
                    className="w-full rounded-lg border border-[#e4e7ec] bg-white px-2 py-1.5 text-xs text-[#101828] tabular-nums focus:border-[#465fff] focus:outline-none disabled:bg-[#f9fafb] disabled:text-[#98a2b3]"
                  />
                  {disponible <= 0 ? (
                    <p className="mt-1 text-[11px] text-[#d92d20]">
                      Esta unidad ya está cubierta al 100%
                    </p>
                  ) : (
                    <p
                      className={`mt-1 text-[11px] ${
                        exceedsDisponible ? "text-[#d92d20]" : "text-[#667085]"
                      }`}
                    >
                      Máximo disponible: {disponible}%
                    </p>
                  )}
                </div>

                {inlineError && (
                  <p className="text-[11px] text-[#d92d20]">{inlineError}</p>
                )}

                <div className="flex items-center justify-end gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setAdding(false);
                      setInlineError(null);
                    }}
                    className="cursor-pointer rounded-lg border border-[#e4e7ec] bg-white px-2.5 py-1 text-xs font-medium text-[#344054] transition-colors hover:bg-[#f9fafb]"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={
                      disponible <= 0 ||
                      exceedsDisponible ||
                      !Number.isFinite(parsedFraccion) ||
                      parsedFraccion <= 0
                    }
                    className="cursor-pointer rounded-lg bg-[#465fff] px-2.5 py-1 text-xs font-medium text-white transition-colors hover:bg-[#3641f5] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Agregar
                  </button>
                </div>
              </form>
            )}
          </div>,
          document.body,
        )}
    </div>
  );
}

export default function UnidadesPage() {
  const {
    desarrolloActual,
    selectedMes,
    inversores,
    reservas,
    reservasMes,
    getUnidadDetalle,
    agregarUnidad,
    agregarInversor,
    actualizarInversor,
    eliminarInversores,
    cambiarEstadoUnidad,
    cambiarEstadoUnidades,
  } = useSurData();

  const tableContainerRef = useRef<HTMLDivElement>(null);
  const [selectedCodigos, setSelectedCodigos] = useState<Set<string>>(
    () => new Set(),
  );

  const [activeTab, setActiveTab] = useState<string>("todas");
  const [searchValue, setSearchValue] = useState<string>("");
  const [pisoFilter, setPisoFilter] = useState<string>("");
  const [etapaFilter, setEtapaFilter] = useState<string>("");
  const [page, setPage] = useState<number>(1);

  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [codigoInput, setCodigoInput] = useState<string>("");
  const [pisoInput, setPisoInput] = useState<string>("");
  const [tipologiaInput, setTipologiaInput] = useState<string>("2 Ambientes");
  const [m2Input, setM2Input] = useState<string>("");
  const [estadoInput, setEstadoInput] =
    useState<EstadoEtapaUnidad>("Activa en Pool");
  const [formError, setFormError] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [toastVariant, setToastVariant] = useState<"success" | "error">(
    "success",
  );
  const [notifyModalState, setNotifyModalState] = useState<{
    open: boolean;
    channel: "mail" | "whatsapp";
    recipients: QuickNotifyRecipient[];
    contextLabel?: string;
    defaultSubject: string;
    defaultMessage: string;
  } | null>(null);

  const openNuevaUnidadModal = () => {
    setCodigoInput("");
    setPisoInput("");
    setTipologiaInput("2 Ambientes");
    setM2Input("");
    setEstadoInput(
      desarrolloActual.estado === "Activo"
        ? "Activa en Pool"
        : "En construccion",
    );
    setFormError(null);
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setFormError(null);
  };

  useEffect(() => {
    if (!modalOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeModal();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [modalOpen]);

  useEffect(() => {
    if (selectedCodigos.size === 0 || modalOpen) return;

    const handleMouseDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (tableContainerRef.current?.contains(target)) return;
      const targetElement =
        target instanceof Element ? target : target.parentElement;
      if (targetElement?.closest('[data-table-portal="true"]')) return;
      setSelectedCodigos(new Set());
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
      setSelectedCodigos(new Set());
    };

    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [selectedCodigos.size, modalOpen]);

  const handleCreateUnidad = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const parsedPiso = Number(pisoInput);
    if (
      pisoInput.trim() === "" ||
      Number.isNaN(parsedPiso) ||
      parsedPiso < 0
    ) {
      setFormError("Ingresa un numero de piso valido (0 o mayor).");
      return;
    }

    const parsedM2 = Number(m2Input);
    if (m2Input.trim() === "" || Number.isNaN(parsedM2) || parsedM2 <= 0) {
      setFormError("Ingresa una superficie en m2 mayor a 0.");
      return;
    }

    const result = agregarUnidad({
      codigo: codigoInput,
      piso: parsedPiso,
      tipologia: tipologiaInput,
      m2: parsedM2,
      estadoEtapa: estadoInput,
    });

    if (!result.ok) {
      setFormError(result.error);
      return;
    }

    setModalOpen(false);
    setToastVariant("success");
    setToastMsg(
      `Unidad ${result.unidad.codigo} agregada a ${desarrolloActual.nombreCorto}.`,
    );
    setTimeout(() => setToastMsg(null), 3500);
  };

  const mesLabel =
    MESES_POOL.find((m) => m.id === selectedMes)?.label ?? selectedMes;

  const uniqueInvestors = useMemo<UniqueInvestorOption[]>(() => {
    const map = new Map<string, UniqueInvestorOption>();
    for (const inv of inversores) {
      const key = inv.nombre.trim().toLowerCase();
      if (!key || map.has(key)) continue;
      map.set(key, {
        nombre: inv.nombre.trim(),
        email: inv.email,
        cuit: inv.cuit,
        banco: inv.banco,
        cbu: inv.cbu,
      });
    }
    return Array.from(map.values()).sort((a, b) =>
      a.nombre.localeCompare(b.nombre, "es"),
    );
  }, [inversores]);

  const handleAddInversorToUnidad = useCallback(
    async (codigo: string, input: NuevoInversorInput) => {
      const res = await agregarInversor(input);
      if (!res.ok) {
        setToastVariant("error");
        setToastMsg(res.error);
        setTimeout(() => setToastMsg(null), 3500);
        return;
      }
      setToastVariant("success");
      setToastMsg(`Inversor agregado a la unidad ${codigo}.`);
      setTimeout(() => setToastMsg(null), 3500);
    },
    [agregarInversor],
  );

  const totalSubscribedUnits = useMemo(() => {
    const subscribed = computeTotalSubscribedUnits(
      inversores,
      desarrolloActual.unidadesDetalle,
    );
    return subscribed > 0 ? subscribed : desarrolloActual.deptos.length;
  }, [
    inversores,
    desarrolloActual.unidadesDetalle,
    desarrolloActual.deptos.length,
  ]);

  const handleRemoveInversorFromUnidad = useCallback(
    async (codigo: string, inv: InversorUnidadDetalle) => {
      const segments = inv.rawUnidad
        .split(/[+,;]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      const remainingSegments = segments.filter(
        (seg) => !matchesUnidadCode(seg, codigo),
      );

      if (remainingSegments.length === 0) {
        const res = await eliminarInversores([inv.id]);
        if (!res.ok) {
          setToastVariant("error");
          setToastMsg(
            res.error ?? `No se pudo quitar a ${inv.nombre} de ${codigo}.`,
          );
          setTimeout(() => setToastMsg(null), 3500);
          return;
        }
        setToastVariant("success");
        setToastMsg(`Inversor ${inv.nombre} quitado de la unidad ${codigo}.`);
        setTimeout(() => setToastMsg(null), 3500);
        return;
      }

      const nextUnidad = remainingSegments.join(" + ");
      const { displayPct } = computeEffectivePoolPct(
        { unidad: nextUnidad, porcentaje: inv.porcentajeTotalInversor },
        desarrolloActual.deptos.map((d) => ({ codigo: d })),
        totalSubscribedUnits,
      );

      actualizarInversor(inv.id, {
        unidad: nextUnidad,
        porcentaje: displayPct,
      });
      setToastVariant("success");
      setToastMsg(`Inversor ${inv.nombre} quitado de la unidad ${codigo}.`);
      setTimeout(() => setToastMsg(null), 3500);
    },
    [
      actualizarInversor,
      desarrolloActual.deptos,
      eliminarInversores,
      totalSubscribedUnits,
    ],
  );

  const totalUnitsCount = totalSubscribedUnits;

  const unidades = useMemo<UnidadRow[]>(() => {
    return desarrolloActual.deptos.map((depto) => {
      const detalle = getUnidadDetalle(depto);
      const tieneReservasHistoricas = reservas.some((r) => r.depto === depto);
      const estadoEtapa: EstadoEtapaUnidad = detalle
        ? detalle.estadoEtapa
        : desarrolloActual.estado === "Activo" || tieneReservasHistoricas
          ? "Activa en Pool"
          : "En construccion";

      const inversoresVinculados: InversorUnidadDetalle[] = [];
      let sumComprado = 0;
      let tieneFideicomiso = false;

      for (const inv of inversores) {
        if (!matchesUnidad(inv.unidad, depto)) continue;

        if (inv.nombre.trim().toLowerCase().startsWith("fideicomiso")) {
          tieneFideicomiso = true;
        }
        const parts = parseInvestorUnidadParts(inv.unidad, [{ codigo: depto }]);
        const fraccionUnidad =
          parts.length > 0
            ? parts[0].fractionPct
            : extractPorcentajeUnidad(inv.unidad);
        sumComprado += fraccionUnidad;

        const porcentajeUnidadEnPool = computeUnitShareInPool(
          fraccionUnidad,
          true,
          totalUnitsCount,
        );

        inversoresVinculados.push({
          id: inv.id,
          nombre: inv.nombre,
          email: inv.email,
          rawUnidad: inv.unidad,
          fraccionLabel: extractFraccionLabel(inv.unidad),
          porcentajeUnidadEnPool,
          porcentajeTotalInversor: inv.porcentaje,
        });
      }

      const porcentajeComprado = Math.min(
        100,
        Math.max(0, Number(sumComprado.toFixed(1))),
      );

      const totalPorcentajePool = Number(
        inversoresVinculados
          .reduce((acc, item) => acc + item.porcentajeUnidadEnPool, 0)
          .toFixed(2),
      );

      const reservasDeptoMes = reservasMes.filter((r) => r.depto === depto);
      const nochesAlquiladas = reservasDeptoMes.reduce(
        (acc, r) => acc + r.noches,
        0,
      );
      const facturadoMesArs = reservasDeptoMes.reduce(
        (acc, r) => acc + r.montoNetoArs,
        0,
      );

      return {
        codigo: depto,
        piso: detalle ? `Piso ${detalle.piso}` : parsePiso(depto),
        tipologia: detalle?.tipologia ?? "Departamento",
        m2: detalle?.m2 ?? 42,
        estadoEtapa,
        inversoresVinculados,
        totalPorcentajePool,
        porcentajeComprado,
        tieneFideicomiso,
        nochesAlquiladas,
        reservasMesCount: reservasDeptoMes.length,
        facturadoMesArs,
      };
    });
  }, [
    desarrolloActual,
    getUnidadDetalle,
    inversores,
    reservas,
    reservasMes,
    totalUnitsCount,
  ]);

  const pisosDisponibles = useMemo(() => {
    const unique = Array.from(new Set(unidades.map((u) => u.piso)));
    return unique.map((p) => ({ value: p, label: p }));
  }, [unidades]);

  const counts = useMemo(() => {
    const activas = unidades.filter(
      (u) => u.estadoEtapa === "Activa en Pool",
    ).length;
    const enConstruccion = unidades.filter(
      (u) => u.estadoEtapa === "En construccion",
    ).length;
    return {
      todas: unidades.length,
      activas,
      enConstruccion,
    };
  }, [unidades]);

  const filteredUnidades = useMemo(() => {
    const q = searchValue.trim().toLowerCase();
    return unidades.filter((u) => {
      if (activeTab === "activas" && u.estadoEtapa !== "Activa en Pool") {
        return false;
      }
      if (
        activeTab === "construccion" &&
        u.estadoEtapa !== "En construccion"
      ) {
        return false;
      }
      if (pisoFilter && u.piso !== pisoFilter) {
        return false;
      }
      if (etapaFilter && u.estadoEtapa !== etapaFilter) {
        return false;
      }
      if (q) {
        const matchDepto =
          u.codigo.toLowerCase().includes(q) ||
          u.piso.toLowerCase().includes(q) ||
          u.tipologia.toLowerCase().includes(q) ||
          u.estadoEtapa.toLowerCase().includes(q);
        const matchInversor = u.inversoresVinculados.some(
          (inv) =>
            inv.nombre.toLowerCase().includes(q) ||
            inv.fraccionLabel.toLowerCase().includes(q),
        );
        if (!matchDepto && !matchInversor) return false;
      }
      return true;
    });
  }, [unidades, activeTab, pisoFilter, etapaFilter, searchValue]);

  const totalPages = Math.max(1, Math.ceil(filteredUnidades.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginatedUnidades = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredUnidades.slice(start, start + PAGE_SIZE);
  }, [filteredUnidades, currentPage]);

  const handleBulkEstadoChange = async (nuevoEstado: EstadoEtapaUnidad) => {
    const codigos = Array.from(selectedCodigos);
    if (codigos.length === 0) return;

    const result = await cambiarEstadoUnidades(codigos, nuevoEstado);
    if (result.ok) {
      setSelectedCodigos(new Set());
      setToastVariant("success");
      setToastMsg(
        `Estado actualizado a "${nuevoEstado}" para ${codigos.length} ${
          codigos.length === 1 ? "unidad" : "unidades"
        }.`,
      );
      setTimeout(() => setToastMsg(null), 3500);
    } else {
      if (result.failed.length > 0) {
        setSelectedCodigos(new Set(result.failed));
      }
      setToastVariant("error");
      setToastMsg(
        result.error ?? "No se pudo actualizar el estado de las unidades.",
      );
      setTimeout(() => setToastMsg(null), 4500);
    }
  };

  const handleBulkNotify = (channel: "mail" | "whatsapp") => {
    const selectedUnits = unidades.filter((u) => selectedCodigos.has(u.codigo));
    const uniqueByInvestorId = new Map<string, QuickNotifyRecipient>();
    for (const unit of selectedUnits) {
      for (const inv of unit.inversoresVinculados) {
        if (!uniqueByInvestorId.has(inv.id)) {
          uniqueByInvestorId.set(inv.id, {
            id: inv.id,
            nombre: inv.nombre,
            email: inv.email,
          });
        }
      }
    }

    const recipients = Array.from(uniqueByInvestorId.values());
    if (recipients.length === 0) {
      setToastVariant("error");
      setToastMsg("Las unidades seleccionadas no tienen inversores asignados.");
      setTimeout(() => setToastMsg(null), 4000);
      return;
    }

    const countLabel =
      selectedCodigos.size === 1
        ? "1 unidad"
        : `${selectedCodigos.size} unidades`;

    setNotifyModalState({
      open: true,
      channel,
      recipients,
      contextLabel: countLabel,
      defaultSubject: `Novedades unidades seleccionadas · ${desarrolloActual.nombreCorto}`,
      defaultMessage: `Hola,\n\nTe compartimos novedades sobre tus unidades en ${desarrolloActual.nombreCorto}.\n\nSaludos,`,
    });
  };

  const columns: DataTableColumn<UnidadRow>[] = [
    {
      key: "codigo",
      header: "Unidad",
      sortValue: (row) => row.codigo,
      render: (row) => (
        <Link
          href={`/unidades/${row.codigo}`}
          className="inline-flex h-8 min-w-[36px] shrink-0 items-center justify-center whitespace-nowrap rounded-lg border border-[#e4e7ec] bg-[#f9fafb] px-2.5 text-xs font-semibold text-[#101828] transition-colors hover:border-[#465fff] hover:bg-[#ecf3ff] hover:text-[#465fff]"
        >
          {row.codigo}
        </Link>
      ),
    },
    {
      key: "estadoEtapa",
      header: "Estado de Etapa",
      headerClassName: "w-[210px] min-w-[210px] max-w-[210px]",
      className: "w-[210px] min-w-[210px] max-w-[210px]",
      headerAddon:
        selectedCodigos.size > 0 ? (
          <EstadoEtapaHeaderAction
            selectedCount={selectedCodigos.size}
            onSelectEstado={handleBulkEstadoChange}
          />
        ) : undefined,
      sortValue: (row) => row.estadoEtapa,
      render: (row) => (
        <EstadoEtapaCell
          codigo={row.codigo}
          estadoEtapa={row.estadoEtapa}
          onChangeEstado={async (nuevoEstado) => {
            const result = await cambiarEstadoUnidad(row.codigo, nuevoEstado);
            if (!result.ok) {
              setToastVariant("error");
              setToastMsg(
                result.error ??
                  `No se pudo guardar el estado de ${row.codigo}.`,
              );
              setTimeout(() => setToastMsg(null), 4500);
            }
          }}
        />
      ),
    },
    {
      key: "inversores",
      header: "Inversores",
      className: "whitespace-nowrap",
      sortValue: (row) => row.inversoresVinculados.length,
      render: (row) => (
        <InversoresCell
          codigo={row.codigo}
          inversores={row.inversoresVinculados}
          porcentajeComprado={row.porcentajeComprado}
          totalDeptos={totalSubscribedUnits}
          uniqueInvestors={uniqueInvestors}
          onAddInversor={(input) =>
            handleAddInversorToUnidad(row.codigo, input)
          }
          onRemoveInversor={(inv) =>
            handleRemoveInversorFromUnidad(row.codigo, inv)
          }
        />
      ),
    },
    {
      key: "porcentajeComprado",
      header: "Inversion / Suscripcion",
      sortValue: (row) => row.porcentajeComprado,
      render: (row) => {
        const pct = row.porcentajeComprado;
        const falta = Number((100 - pct).toFixed(1));
        const barColor =
          pct >= 100
            ? "bg-[#10b981]"
            : pct > 0
              ? "bg-[#465fff]"
              : "bg-[#d0d5dd]";
        const label =
          pct >= 100
            ? "100% · Completa"
            : pct > 0
              ? `${pct}% · Falta ${falta}%`
              : "0% · Falta 100%";

        return (
          <div className="min-w-[148px] max-w-[176px]">
            <div className="mb-1 flex items-center justify-between gap-2">
              <span
                className={`text-xs font-medium tabular-nums ${
                  pct >= 100
                    ? "text-[#067647]"
                    : pct > 0
                      ? "text-[#344054]"
                      : "text-[#667085]"
                }`}
              >
                {label}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#f2f4f7]">
              <div
                className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      },
    },
    {
      key: "totalPorcentajePool",
      header: "% Total en Pool",
      align: "left",
      sortValue: (row) => row.totalPorcentajePool,
      render: (row) => (
        <span className="inline-flex items-center whitespace-nowrap rounded-md border border-[#e4e7ec] bg-[#f9fafb] px-2.5 py-1 text-xs font-medium text-[#101828] tabular-nums">
          {Number(row.totalPorcentajePool.toFixed(2))}%
        </span>
      ),
    },
    {
      key: "nochesAlquiladas",
      header: `Noches (${mesLabel})`,
      align: "left",
      sortValue: (row) => row.nochesAlquiladas,
      render: (row) => (
        <div className="text-left">
          <p className="font-medium text-[#101828] tabular-nums">
            {row.nochesAlquiladas} noches
          </p>
          <p className="text-xs text-[#667085] tabular-nums">
            {row.reservasMesCount > 0
              ? `${row.reservasMesCount} ${
                  row.reservasMesCount === 1 ? "reserva" : "reservas"
                } · ${formatArs(row.facturadoMesArs)}`
              : "Sin ocupacion registrada"}
          </p>
        </div>
      ),
    },
    {
      key: "acciones",
      header: "Acciones",
      align: "right",
      stickyRight: true,
      draggable: false,
      render: (row) => (
        <RowActionsMenu
          ariaLabel={`Acciones para unidad ${row.codigo}`}
          items={[
            {
              label: "Ver unidad",
              icon: <ArrowUpRight className="h-3.5 w-3.5" />,
              href: `/unidades/${row.codigo}`,
              variant: "primary",
            },
            {
              label: "Ver cobros",
              icon: <Receipt className="h-3.5 w-3.5" />,
              href: "/facturacion",
            },
          ]}
        />
      ),
    },
    {
      key: "notificacion",
      header: "Notificación",
      headerClassName: "w-[132px] min-w-[132px] max-w-[132px]",
      className: "w-[132px] min-w-[132px] max-w-[132px]",
      headerAddon:
        selectedCodigos.size > 0 ? (
          <NotificacionHeaderAction
            selectedCount={selectedCodigos.size}
            onNotify={handleBulkNotify}
          />
        ) : undefined,
      render: (row) => {
        const hasInversores = row.inversoresVinculados.length > 0;
        const recipients: QuickNotifyRecipient[] = row.inversoresVinculados.map(
          (inv) => ({
            id: inv.id,
            nombre: inv.nombre,
            email: inv.email,
          }),
        );
        const openRowNotify = (channel: "mail" | "whatsapp") => {
          if (!hasInversores) return;
          setNotifyModalState({
            open: true,
            channel,
            recipients,
            contextLabel: `Unidad ${row.codigo}`,
            defaultSubject: `Novedades Unidad ${row.codigo} · ${desarrolloActual.nombreCorto}`,
            defaultMessage: `Hola,\n\nTe compartimos novedades sobre la Unidad ${row.codigo} en ${desarrolloActual.nombreCorto}.\n\nSaludos,`,
          });
        };

        return (
          <div
            className="flex items-center gap-1.5"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              disabled={!hasInversores}
              onClick={() => openRowNotify("mail")}
              title={
                hasInversores
                  ? `Enviar mail a inversores de Unidad ${row.codigo}`
                  : "Sin inversores asignados"
              }
              aria-label={
                hasInversores
                  ? `Enviar mail a inversores de Unidad ${row.codigo}`
                  : `Sin inversores asignados en Unidad ${row.codigo}`
              }
              className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border transition-colors ${
                hasInversores
                  ? "cursor-pointer border-[#e4e7ec] bg-[#f9fafb] text-[#667085] hover:border-[#d0d5dd] hover:text-[#101828]"
                  : "cursor-not-allowed border-[#e4e7ec] bg-[#f9fafb] text-[#667085] opacity-35"
              }`}
            >
              <Mail className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={!hasInversores}
              onClick={() => openRowNotify("whatsapp")}
              title={
                hasInversores
                  ? `Enviar WhatsApp a inversores de Unidad ${row.codigo}`
                  : "Sin inversores asignados"
              }
              aria-label={
                hasInversores
                  ? `Enviar WhatsApp a inversores de Unidad ${row.codigo}`
                  : `Sin inversores asignados en Unidad ${row.codigo}`
              }
              className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border transition-colors ${
                hasInversores
                  ? "cursor-pointer border-[#e4e7ec] bg-[#f9fafb] text-[#667085] hover:border-emerald-200 hover:bg-emerald-50/50 hover:text-emerald-700"
                  : "cursor-not-allowed border-[#e4e7ec] bg-[#f9fafb] text-[#667085] opacity-35"
              }`}
            >
              <WhatsAppIcon className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      {/* FilterBar + DataTable */}
      <div className="space-y-3">
        <FilterBar
          tabs={[
            { key: "todas", label: "Todas", count: counts.todas },
            { key: "activas", label: "Activa en Pool", count: counts.activas },
            {
              key: "construccion",
              label: "En construccion",
              count: counts.enConstruccion,
            },
          ]}
          activeTab={activeTab}
          onTabChange={(tab) => {
            setActiveTab(tab);
            setPage(1);
          }}
          searchValue={searchValue}
          onSearchChange={(val) => {
            setSearchValue(val);
            setPage(1);
          }}
          searchAutoFocus
          searchPlaceholder="Buscar unidad..."
          filters={[
            {
              key: "piso",
              label: "Piso",
              value: pisoFilter,
              onChange: (val) => {
                setPisoFilter(val);
                setPage(1);
              },
              options: pisosDisponibles,
              allLabel: "Todos los pisos",
            },
            {
              key: "etapa",
              label: "Etapa",
              value: etapaFilter,
              onChange: (val) => {
                setEtapaFilter(val);
                setPage(1);
              },
              options: [
                { value: "Activa en Pool", label: "Activa en Pool" },
                { value: "En construccion", label: "En construccion" },
              ],
              allLabel: "Todas las etapas",
            },
          ]}
          onClearFilters={() => {
            setActiveTab("todas");
            setSearchValue("");
            setPisoFilter("");
            setEtapaFilter("");
            setPage(1);
          }}
          toolbarActions={[
            {
              label: "Ver cobros y facturacion",
              icon: <Receipt className="h-3.5 w-3.5" />,
              href: "/facturacion",
            },
            {
              label: "Ver inversores",
              icon: <Users className="h-3.5 w-3.5" />,
              href: "/inversores",
            },
            {
              label: "Nueva unidad",
              icon: <Plus className="h-3.5 w-3.5" />,
              onClick: openNuevaUnidadModal,
              variant: "primary",
            },
          ]}
        />

        <div ref={tableContainerRef}>
          <DataTable
            columns={columns}
            data={paginatedUnidades}
            rowKey={(row) => row.codigo}
            storageKey="unidades_list"
            selectable={true}
            selectedKeys={selectedCodigos}
            onSelectionChange={setSelectedCodigos}
            page={currentPage}
            pageSize={PAGE_SIZE}
            totalItems={filteredUnidades.length}
            onPageChange={setPage}
            emptyText="No se encontraron unidades con los filtros aplicados."
          />
        </div>
      </div>

      <FloatingToast
        message={toastMsg}
        variant={toastVariant}
        onClose={() => setToastMsg(null)}
      />

      {notifyModalState && (
        <QuickNotifyModal
          open={notifyModalState.open}
          channel={notifyModalState.channel}
          recipients={notifyModalState.recipients}
          contextLabel={notifyModalState.contextLabel}
          defaultSubject={notifyModalState.defaultSubject}
          defaultMessage={notifyModalState.defaultMessage}
          onClose={() => setNotifyModalState(null)}
          onSent={(summary) => {
            setToastVariant("success");
            setToastMsg(summary);
            setTimeout(() => setToastMsg(null), 4000);
          }}
        />
      )}

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#101828]/50 p-4"
          onClick={closeModal}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="nueva-unidad-title"
            className="w-full max-w-lg rounded-xl border border-[#e4e7ec] bg-white shadow-theme-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#e4e7ec] px-5 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#ecf3ff] text-[#465fff]">
                  <Building2 className="h-4 w-4" />
                </div>
                <div>
                  <h2
                    id="nueva-unidad-title"
                    className="font-heading text-base font-semibold text-[#101828]"
                  >
                    Nueva unidad
                  </h2>
                  <p className="text-xs text-[#667085]">
                    Alta de departamento en {desarrolloActual.nombreCorto}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="rounded-lg p-1.5 text-[#667085] transition-colors hover:bg-[#f2f4f7] hover:text-[#101828]"
                aria-label="Cerrar modal de nueva unidad"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateUnidad} className="space-y-4 p-5">
              {formError && (
                <div
                  role="alert"
                  className="rounded-lg border border-[#fecdca] bg-[#fef3f2] px-3.5 py-2.5 text-xs font-medium text-[#b42318]"
                >
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="unidad-codigo"
                    className="mb-1.5 block text-xs font-medium text-[#344054]"
                  >
                    Codigo
                  </label>
                  <input
                    id="unidad-codigo"
                    type="text"
                    required
                    autoFocus
                    placeholder="Ej: 6A"
                    value={codigoInput}
                    onChange={(e) => setCodigoInput(e.target.value)}
                    className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828] placeholder:text-[#98a2b3] focus:border-[#465fff] focus:outline-none focus:ring-2 focus:ring-[#465fff]/15"
                  />
                </div>

                <div>
                  <label
                    htmlFor="unidad-piso"
                    className="mb-1.5 block text-xs font-medium text-[#344054]"
                  >
                    Piso
                  </label>
                  <input
                    id="unidad-piso"
                    type="number"
                    required
                    min={0}
                    step={1}
                    placeholder="Ej: 6"
                    value={pisoInput}
                    onChange={(e) => setPisoInput(e.target.value)}
                    className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828] placeholder:text-[#98a2b3] focus:border-[#465fff] focus:outline-none focus:ring-2 focus:ring-[#465fff]/15"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="unidad-tipologia"
                    className="mb-1.5 block text-xs font-medium text-[#344054]"
                  >
                    Tipologia
                  </label>
                  <select
                    id="unidad-tipologia"
                    value={tipologiaInput}
                    onChange={(e) => setTipologiaInput(e.target.value)}
                    className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828] focus:border-[#465fff] focus:outline-none focus:ring-2 focus:ring-[#465fff]/15"
                  >
                    <option value="1 Ambiente">1 Ambiente</option>
                    <option value="2 Ambientes">2 Ambientes</option>
                    <option value="3 Ambientes">3 Ambientes</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="unidad-m2"
                    className="mb-1.5 block text-xs font-medium text-[#344054]"
                  >
                    Superficie (m2)
                  </label>
                  <input
                    id="unidad-m2"
                    type="number"
                    required
                    min={1}
                    step={1}
                    placeholder="Ej: 48"
                    value={m2Input}
                    onChange={(e) => setM2Input(e.target.value)}
                    className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828] placeholder:text-[#98a2b3] focus:border-[#465fff] focus:outline-none focus:ring-2 focus:ring-[#465fff]/15"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="unidad-estado"
                  className="mb-1.5 block text-xs font-medium text-[#344054]"
                >
                  Estado
                </label>
                <select
                  id="unidad-estado"
                  value={estadoInput}
                  onChange={(e) =>
                    setEstadoInput(e.target.value as EstadoEtapaUnidad)
                  }
                  className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828] focus:border-[#465fff] focus:outline-none focus:ring-2 focus:ring-[#465fff]/15"
                >
                  <option value="Activa en Pool">Activa en Pool</option>
                  <option value="En construccion">En construccion</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-[#e4e7ec] pt-4">
                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-lg border border-[#e4e7ec] bg-white px-4 py-2 text-sm font-medium text-[#344054] transition-colors hover:bg-[#f9fafb]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#465fff] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#3641f5]"
                >
                  Guardar unidad
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
