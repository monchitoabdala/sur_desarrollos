"use client";

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Building2, Check, CheckCircle2, ChevronDown, Plus } from "lucide-react";
import { useSurData } from "@/context/SurDataContext";
import { EstadoReserva, ReservaFactura } from "@/data/sur-mock";
import {
  DataTable,
  DataTableColumn,
  FilterBar,
  FilterBarSelectConfig,
  FilterBarTab,
  FloatingToast,
  RowActionItem,
  RowActionsMenu,
  ToolbarActionItem,
} from "@/components/ui";
import {
  notifyHoverOpen,
  useHoverCloseOnOtherOpen,
} from "@/components/ui/hover-coordinator";
import { NuevaReservaModal } from "@/components/facturacion/NuevaReservaModal";

type EstadoTab = "Todas" | "Cobrado" | "Pendiente";

const PAGE_SIZE = 6;
const IVA_RATE = 0.21;
const TOOLTIP_CLOSE_GRACE_MS = 140;
const ESTADO_OPTIONS: EstadoReserva[] = ["Cobrado", "Pendiente"];

const ESTADO_PILL_CLASSES: Record<EstadoReserva, string> = {
  Cobrado:
    "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100/80",
  Pendiente:
    "border-[#e4e7ec] bg-[#f9fafb] text-[#344054] hover:bg-[#f2f4f7]",
};

interface PopoverPosition {
  top: number;
  left: number;
  openUpward: boolean;
}

function formatArs(value: number): string {
  return `$${Math.round(value).toLocaleString("es-AR")}`;
}

function EstadoQuickEditPill({
  estado,
  onSelect,
}: {
  estado: EstadoReserva;
  onSelect: (next: EstadoReserva) => void;
}) {
  const instanceId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<PopoverPosition>({
    top: 0,
    left: 0,
    openUpward: false,
  });

  const closeImmediate = useCallback(() => {
    setOpen(false);
  }, []);

  useHoverCloseOnOtherOpen(instanceId, closeImmediate);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger || typeof window === "undefined") return;

    const rect = trigger.getBoundingClientRect();
    const menuWidth = 148;
    const estimatedHeight = 84;
    const gap = 6;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward =
      spaceBelow < estimatedHeight + gap && rect.top > estimatedHeight;

    const top = openUpward ? rect.top - gap : rect.bottom + gap;
    const maxLeft = Math.max(8, window.innerWidth - menuWidth - 8);
    const left = Math.min(Math.max(8, rect.left), maxLeft);

    setPosition({ top, left, openUpward });
  }, []);

  const toggleOpen = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (open) {
      closeImmediate();
      return;
    }
    notifyHoverOpen(instanceId);
    updatePosition();
    setOpen(true);
  };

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

  return (
    <div className="inline-flex">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={toggleOpen}
        className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap transition-colors focus:outline-none ${ESTADO_PILL_CLASSES[estado]}`}
      >
        <span>{estado}</span>
        <ChevronDown
          className={`h-3 w-3 shrink-0 opacity-75 transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            data-table-portal="true"
            role="menu"
            onClick={(e) => e.stopPropagation()}
            style={{
              position: "fixed",
              top: position.top,
              left: position.left,
              minWidth: 148,
              transform: position.openUpward ? "translateY(-100%)" : undefined,
            }}
            className="z-50 rounded-xl border border-[#e4e7ec] bg-white p-1 shadow-theme-lg"
          >
            {ESTADO_OPTIONS.map((option) => {
              const isSelected = option === estado;
              return (
                <button
                  key={option}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onSelect(option);
                    closeImmediate();
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-colors ${
                    isSelected
                      ? "bg-[#f9fafb] text-[#101828]"
                      : "text-[#344054] hover:bg-[#f9fafb] hover:text-[#101828]"
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        option === "Cobrado"
                          ? "bg-emerald-500"
                          : "bg-[#98a2b3]"
                      }`}
                    />
                    {option}
                  </span>
                  {isSelected && <Check className="h-3.5 w-3.5 text-[#465fff]" />}
                </button>
              );
            })}
          </div>,
          document.body,
        )}
    </div>
  );
}

function EstadoFacturaHeaderAction({
  selectedCount,
  onSelectEstado,
}: {
  selectedCount: number;
  onSelectEstado: (estado: EstadoReserva) => void;
}) {
  const instanceId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<PopoverPosition>({
    top: 0,
    left: 0,
    openUpward: false,
  });

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger || typeof window === "undefined") return;

    const rect = trigger.getBoundingClientRect();
    const popoverWidth = 172;
    const estimatedHeight = 96;
    const gap = 6;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward =
      spaceBelow < estimatedHeight + gap && rect.top > estimatedHeight;

    const top = openUpward ? rect.top - gap : rect.bottom + gap;
    const maxLeft = Math.max(8, window.innerWidth - popoverWidth - 16);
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
        aria-label={`Cambiar estado para ${selectedCount} ${selectedCount === 1 ? "factura seleccionada" : "facturas seleccionadas"}`}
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
            aria-label={`Cambiar estado para ${selectedCount} facturas`}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: "fixed",
              top: position.top,
              left: position.left,
              transform: position.openUpward ? "translateY(-100%)" : undefined,
            }}
            className="z-50 w-[172px] rounded-xl border border-[#e4e7ec] bg-white p-1.5 shadow-theme-lg"
          >
            <div className="mb-1 border-b border-[#f2f4f7] px-2.5 py-1 text-[11px] font-medium normal-case tracking-normal text-[#667085]">
              Cambiar {selectedCount}{" "}
              {selectedCount === 1 ? "factura" : "facturas"}
            </div>
            <div className="space-y-0.5">
              {ESTADO_OPTIONS.map((option) => (
                <button
                  key={option}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    closeImmediate();
                    onSelectEstado(option);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-normal normal-case tracking-normal text-[#344054] transition-colors hover:bg-[#f9fafb]"
                >
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      option === "Cobrado" ? "bg-emerald-500" : "bg-[#98a2b3]"
                    }`}
                  />
                  <span>{option}</span>
                </button>
              ))}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}

function ImporteBreakdownTooltip({ row }: { row: ReservaFactura }) {
  const instanceId = useId();
  const triggerRef = useRef<HTMLDivElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<PopoverPosition>({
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

    const rect = trigger.getBoundingClientRect();
    const tooltipWidth = 264;
    const estimatedHeight = row.moneda === "USD" ? 186 : 162;
    const gap = 8;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward =
      spaceBelow < estimatedHeight + gap && rect.top > estimatedHeight;

    const top = openUpward ? rect.top - gap : rect.bottom + gap;
    const rawLeft = rect.right - tooltipWidth;
    const maxLeft = Math.max(8, window.innerWidth - tooltipWidth - 8);
    const left = Math.min(Math.max(8, rawLeft), maxLeft);

    setPosition({ top, left, openUpward });
  }, [row.moneda]);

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
    }, TOOLTIP_CLOSE_GRACE_MS);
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

    const handleScrollOrResize = () => {
      updatePosition();
    };

    window.addEventListener("scroll", handleScrollOrResize, true);
    window.addEventListener("resize", handleScrollOrResize);
    return () => {
      window.removeEventListener("scroll", handleScrollOrResize, true);
      window.removeEventListener("resize", handleScrollOrResize);
    };
  }, [open, updatePosition]);

  const iva = Math.round(row.montoNetoArs * IVA_RATE);
  const totalConIva = row.montoNetoArs + iva;
  const tarifaLabel =
    row.moneda === "USD"
      ? `USD ${row.tarifaDiaria.toLocaleString("es-AR")} x ${row.noches}`
      : `$${row.tarifaDiaria.toLocaleString("es-AR")} x ${row.noches}`;
  const subtotalOriginalLabel =
    row.moneda === "USD"
      ? `USD ${row.montoOriginal.toLocaleString("es-AR")}`
      : `$${row.montoOriginal.toLocaleString("es-AR")}`;

  return (
    <div
      ref={triggerRef}
      onMouseEnter={openNow}
      onMouseLeave={closeDelayed}
      className="inline-flex flex-col items-start text-left"
    >
      <p className="font-heading border-b border-dashed border-[#d0d5dd] font-medium text-[#101828]">
        {formatArs(row.montoNetoArs)}
      </p>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={tooltipRef}
            role="tooltip"
            onMouseEnter={openNow}
            onMouseLeave={closeDelayed}
            style={{
              position: "fixed",
              top: position.top,
              left: position.left,
              width: 264,
              transform: position.openUpward ? "translateY(-100%)" : undefined,
            }}
            className="z-50 rounded-xl border border-[#e4e7ec] bg-white p-3 text-left shadow-theme-lg"
          >
            <p className="mb-2 border-b border-[#f2f4f7] pb-1.5 text-[11px] font-medium text-[#667085]">
              Desglose de calculo · {row.facturaNro}
            </p>
            <div className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[#667085]">
                  Tarifa diaria x Noches
                  <span className="block text-[11px] text-[#98a2b3]">
                    {tarifaLabel}
                  </span>
                </span>
                <span className="font-medium text-[#344054]">
                  {subtotalOriginalLabel}
                </span>
              </div>
              {row.moneda === "USD" && (
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[#667085]">TC aplicado</span>
                  <span className="font-medium text-[#344054]">
                    ${row.tipoCambio.toLocaleString("es-AR")}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between gap-3">
                <span className="text-[#667085]">Neto ARS</span>
                <span className="font-medium text-[#344054]">
                  ${row.montoNetoArs.toLocaleString("es-AR")}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-[#667085]">IVA 21%</span>
                <span className="font-medium text-[#344054]">
                  ${iva.toLocaleString("es-AR")}
                </span>
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-3 border-t border-[#e4e7ec] pt-1.5">
                <span className="font-medium text-[#101828]">Total Final</span>
                <span className="font-heading font-semibold text-[#101828]">
                  ${totalConIva.toLocaleString("es-AR")}
                </span>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}

export default function FacturacionPage() {
  const { reservasMes, marcarCobrado, cambiarEstadoReserva } = useSurData();

  const [activeTab, setActiveTab] = useState<EstadoTab>("Todas");
  const [search, setSearch] = useState("");
  const [empresaFilter, setEmpresaFilter] = useState("");
  const [deptoFilter, setDeptoFilter] = useState("");
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const tableContainerRef = useRef<HTMLDivElement>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    if (selectedIds.size === 0 || modalOpen) return;

    const handleMouseDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (tableContainerRef.current?.contains(target)) return;
      const targetElement =
        target instanceof Element ? target : target.parentElement;
      if (targetElement?.closest('[data-table-portal="true"]')) return;
      setSelectedIds(new Set());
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
      setSelectedIds(new Set());
    };

    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [selectedIds.size, modalOpen]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  const tabs: FilterBarTab[] = useMemo(() => {
    const cobradas = reservasMes.filter((r) => r.estado === "Cobrado").length;
    const pendientes = reservasMes.filter(
      (r) => r.estado === "Pendiente",
    ).length;
    return [
      { key: "Todas", label: "Todas", count: reservasMes.length },
      { key: "Cobrado", label: "Cobrado", count: cobradas },
      { key: "Pendiente", label: "Pendiente", count: pendientes },
    ];
  }, [reservasMes]);

  const empresaOptions = useMemo(() => {
    const unique = Array.from(new Set(reservasMes.map((r) => r.empresa))).sort();
    return unique.map((emp) => ({ value: emp, label: emp }));
  }, [reservasMes]);

  const deptoOptions = useMemo(() => {
    const unique = Array.from(new Set(reservasMes.map((r) => r.depto))).sort();
    return unique.map((d) => ({ value: d, label: d }));
  }, [reservasMes]);

  const filters: FilterBarSelectConfig[] = [
    {
      key: "empresa",
      label: "Empresa / Operadora",
      value: empresaFilter,
      onChange: (val) => {
        setEmpresaFilter(val);
        setPage(1);
      },
      options: empresaOptions,
      allLabel: "Todas las operadoras",
    },
    {
      key: "depto",
      label: "Unidad",
      value: deptoFilter,
      onChange: (val) => {
        setDeptoFilter(val);
        setPage(1);
      },
      options: deptoOptions,
      allLabel: "Todas las unidades",
    },
  ];

  const filteredReservas = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reservasMes.filter((row) => {
      if (activeTab !== "Todas" && row.estado !== activeTab) return false;
      if (empresaFilter && row.empresa !== empresaFilter) return false;
      if (deptoFilter && row.depto !== deptoFilter) return false;
      if (q) {
        const haystack = [
          row.codigo,
          row.facturaNro,
          row.empresa,
          row.huesped,
          row.depto,
          row.origen,
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [reservasMes, activeTab, empresaFilter, deptoFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filteredReservas.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  const paginatedReservas = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredReservas.slice(start, start + PAGE_SIZE);
  }, [filteredReservas, safePage]);

  const handleClearFilters = () => {
    setSearch("");
    setEmpresaFilter("");
    setDeptoFilter("");
    setActiveTab("Todas");
    setPage(1);
  };

  const handleMarcarCobrado = (row: ReservaFactura) => {
    marcarCobrado(row.id);
    showToast(
      `Factura ${row.facturaNro} (${row.empresa}) marcada como cobrada.`,
    );
  };

  const handleCambiarEstado = (row: ReservaFactura, next: EstadoReserva) => {
    if (next === row.estado) return;
    cambiarEstadoReserva(row.id, next);
    showToast(
      `Factura ${row.facturaNro} (${row.empresa}) actualizada a ${next}.`,
    );
  };

  const handleBulkEstadoChange = (next: EstadoReserva) => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;

    ids.forEach((id) => {
      const row = reservasMes.find((r) => r.id === id);
      if (row && row.estado !== next) {
        cambiarEstadoReserva(id, next);
      }
    });

    setSelectedIds(new Set());
    showToast(
      `${ids.length} ${ids.length === 1 ? "factura actualizada" : "facturas actualizadas"} a ${next}.`,
    );
  };

  const toolbarActions: ToolbarActionItem[] = [
    {
      label: "Carga Administradora (Neuquen)",
      icon: <Plus className="h-3.5 w-3.5" />,
      variant: "primary",
      onClick: () => setModalOpen(true),
    },
  ];

  const columns: DataTableColumn<ReservaFactura>[] = [
    {
      key: "reserva",
      header: "Reserva / Factura",
      sortValue: (row) => row.codigo,
      render: (row) => (
        <div>
          <div className="flex items-center gap-2">
            <span className="font-medium text-[#101828]">{row.codigo}</span>
            <span className="text-xs text-[#667085]">{row.facturaNro}</span>
          </div>
          <p className="mt-0.5 text-xs text-[#667085]">
            Emision {row.fechaEmision} · {row.origen}
          </p>
        </div>
      ),
    },
    {
      key: "empresa",
      header: "Operadora / Huesped",
      sortValue: (row) => row.empresa,
      render: (row) => (
        <div>
          <p className="font-medium text-[#101828]">{row.empresa}</p>
          <p className="mt-0.5 text-xs text-[#667085]">{row.huesped}</p>
        </div>
      ),
    },
    {
      key: "depto",
      header: "Unidad / Estadia",
      sortValue: (row) => row.depto,
      render: (row) => (
        <div>
          <span className="inline-flex items-center whitespace-nowrap rounded-md border border-[#e4e7ec] bg-[#f9fafb] px-2 py-0.5 text-xs font-medium text-[#344054]">
            {row.depto}
          </span>
          <p className="mt-1 text-xs text-[#667085]">{row.noches} noches</p>
        </div>
      ),
    },
    {
      key: "moneda",
      header: "Moneda / TC",
      sortValue: (row) => row.moneda,
      render: (row) =>
        row.moneda === "USD" ? (
          <div>
            <p className="font-medium text-[#101828]">
              USD {row.montoOriginal.toLocaleString("es-AR")}
            </p>
            <p className="mt-0.5 text-xs text-[#667085]">
              USD {row.tarifaDiaria}/n · TC ${row.tipoCambio.toLocaleString("es-AR")}
            </p>
          </div>
        ) : (
          <div>
            <p className="font-medium text-[#101828]">ARS</p>
            <p className="mt-0.5 text-xs text-[#667085]">
              ${row.tarifaDiaria.toLocaleString("es-AR")}/noche
            </p>
          </div>
        ),
    },
    {
      key: "importe",
      header: "Importe Neto",
      align: "left",
      sortValue: (row) => row.montoNetoArs,
      render: (row) => <ImporteBreakdownTooltip row={row} />,
    },
    {
      key: "estado",
      header: "Estado",
      headerClassName: "w-[175px] min-w-[175px] max-w-[175px]",
      className: "w-[175px] min-w-[175px] max-w-[175px]",
      headerAddon:
        selectedIds.size > 0 ? (
          <EstadoFacturaHeaderAction
            selectedCount={selectedIds.size}
            onSelectEstado={handleBulkEstadoChange}
          />
        ) : undefined,
      sortValue: (row) => row.estado,
      render: (row) => (
        <div>
          <EstadoQuickEditPill
            estado={row.estado}
            onSelect={(next) => handleCambiarEstado(row, next)}
          />
          {row.fechaCobro && (
            <p className="mt-1 text-[11px] text-[#667085]">
              Cobrado {row.fechaCobro}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "acciones",
      header: "Acciones",
      align: "right",
      stickyRight: true,
      draggable: false,
      render: (row) => {
        const items: RowActionItem[] = [
          ...(row.estado === "Pendiente"
            ? [
                {
                  label: "Marcar cobrado",
                  icon: <CheckCircle2 className="h-3.5 w-3.5" />,
                  variant: "primary" as const,
                  onClick: () => handleMarcarCobrado(row),
                },
              ]
            : []),
          {
            label: "Ver unidad",
            icon: <Building2 className="h-3.5 w-3.5" />,
            href: `/unidades/${row.depto}`,
          },
        ];

        return (
          <div className="flex justify-end">
            <RowActionsMenu
              items={items}
              ariaLabel={`Acciones para ${row.codigo}`}
            />
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <FloatingToast message={toastMsg} onClose={() => setToastMsg(null)} />

      {/* FilterBar + DataTable */}
      <div className="space-y-3">
        <FilterBar
          tabs={tabs}
          activeTab={activeTab}
          onTabChange={(key) => {
            setActiveTab(key as EstadoTab);
            setPage(1);
          }}
          searchValue={search}
          onSearchChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          searchPlaceholder="Buscar factura o empresa..."
          searchAutoFocus
          filters={filters}
          onClearFilters={handleClearFilters}
          toolbarActions={toolbarActions}
        />

        <div ref={tableContainerRef}>
          <DataTable
            columns={columns}
            data={paginatedReservas}
            rowKey={(row) => row.id}
            storageKey="facturacion_reservas"
            selectable={true}
            selectedKeys={selectedIds}
            onSelectionChange={setSelectedIds}
            page={safePage}
            pageSize={PAGE_SIZE}
            totalItems={filteredReservas.length}
            onPageChange={setPage}
            emptyText="No se encontraron facturas para el periodo y filtros seleccionados."
          />
        </div>
      </div>

      {modalOpen && (
        <NuevaReservaModal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          onSuccess={showToast}
        />
      )}
    </div>
  );
}
