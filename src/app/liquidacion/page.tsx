"use client";

import React, {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  Download,
  ExternalLink,
  FileText,
  Pencil,
  User,
  UserPlus,
  Wallet,
  X,
} from "lucide-react";
import { useSurData } from "@/context/SurDataContext";
import { EstadoPagoInversor, InversorLiquidacion } from "@/data/sur-mock";
import {
  ActionButton,
  CbuCopyButton,
  DataTable,
  DataTableColumn,
  FilterBar,
  RowActionItem,
  RowActionsMenu,
  ToolbarActionItem,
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

interface EstadoQuickEditCellProps {
  row: InversorLiquidacion;
  onChangeEstado: (inversorId: string, estado: EstadoPagoInversor) => void;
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
      onChangeEstado(row.id, estado);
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

interface UnidadHoverCellProps {
  row: InversorLiquidacion;
  investorEntries: InversorLiquidacion[];
  desarrolloNombre: string;
  knownUnitCodes: Set<string>;
}

function UnidadHoverCell({
  row,
  investorEntries,
  desarrolloNombre,
  knownUnitCodes,
}: UnidadHoverCellProps) {
  const instanceId = useId();
  const triggerRef = useRef<HTMLDivElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [open, setOpen] = useState(false);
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
    setOpen(false);
  }, [clearCloseTimer]);

  useHoverCloseOnOtherOpen(instanceId, closeImmediate);

  useEffect(() => {
    return () => clearCloseTimer();
  }, [clearCloseTimer]);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger || typeof window === "undefined") return;
    const rect = trigger.getBoundingClientRect();
    const tooltipWidth = 280;
    const estimatedHeight = 88 + investorEntries.length * 32;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward =
      spaceBelow < estimatedHeight + POPOVER_GAP && rect.top > estimatedHeight;
    const top = openUpward ? rect.top - POPOVER_GAP : rect.bottom + POPOVER_GAP;
    const maxLeft = Math.max(8, window.innerWidth - tooltipWidth - 8);
    const left = Math.min(Math.max(8, rect.left), maxLeft);
    setPosition({ top, left, openUpward });
  }, [investorEntries.length]);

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

  useEffect(() => {
    if (!open) return;
    const handleReposition = () => updatePosition();
    window.addEventListener("scroll", handleReposition, true);
    window.addEventListener("resize", handleReposition);
    return () => {
      window.removeEventListener("scroll", handleReposition, true);
      window.removeEventListener("resize", handleReposition);
    };
  }, [open, updatePosition]);

  const extraCount = Math.max(0, investorEntries.length - 1);
  const totalPorcentaje = investorEntries.reduce(
    (sum, e) => sum + e.porcentaje,
    0,
  );

  return (
    <div
      ref={triggerRef}
      onMouseEnter={openNow}
      onMouseLeave={closeDelayed}
      className="inline-block"
    >
      <span className="inline-flex cursor-default items-center gap-1.5 rounded-full border border-[#e4e7ec] bg-[#f9fafb] px-2.5 py-0.5 text-xs font-medium text-[#344054] transition-colors hover:border-[#d0d5dd] hover:bg-white">
        <span>{row.unidad}</span>
        {extraCount > 0 && (
          <span className="rounded-full bg-[#ecf3ff] px-1.5 py-0.5 text-[10px] font-medium text-[#465fff]">
            +{extraCount} mas
          </span>
        )}
      </span>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={tooltipRef}
            onMouseEnter={clearCloseTimer}
            onMouseLeave={closeDelayed}
            style={{
              position: "fixed",
              top: position.top,
              left: position.left,
              transform: position.openUpward ? "translateY(-100%)" : undefined,
              zIndex: 60,
              width: 280,
            }}
            className="rounded-xl border border-[#e4e7ec] bg-white p-3 shadow-theme-lg"
          >
            <div className="mb-2 flex items-center justify-between border-b border-[#e4e7ec] pb-2">
              <p className="text-xs font-medium text-[#101828] truncate">
                {row.nombre}
              </p>
              <span className="shrink-0 text-[11px] text-[#667085]">
                {investorEntries.length}{" "}
                {investorEntries.length === 1 ? "unidad" : "unidades"} ·{" "}
                {desarrolloNombre}
              </span>
            </div>

            <div className="space-y-1.5">
              {investorEntries.map((entry) => {
                const codes = extractUnidadCodes(entry.unidad, knownUnitCodes);
                const fraction = extractFractionPercent(entry.unidad);
                const isCurrent = entry.id === row.id;

                return (
                  <div
                    key={entry.id}
                    className={`flex items-center justify-between rounded-lg px-2 py-1.5 text-xs ${
                      isCurrent
                        ? "bg-[#ecf3ff]/70 text-[#101828]"
                        : "bg-[#f9fafb] text-[#344054]"
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      {codes.length > 0 ? (
                        codes.map((code) => (
                          <Link
                            key={code}
                            href={`/unidades/${code}`}
                            className="inline-flex items-center gap-0.5 font-medium text-[#465fff] hover:underline"
                          >
                            {code}
                            <ExternalLink className="h-2.5 w-2.5" />
                          </Link>
                        ))
                      ) : (
                        <span className="font-medium text-[#101828]">
                          {entry.unidad}
                        </span>
                      )}
                      {codes.length > 0 && fraction !== null && (
                        <span className="text-[#667085]">
                          ({formatPct(fraction)}% = {formatPct(entry.porcentaje)}
                          %)
                        </span>
                      )}
                      {codes.length > 0 && fraction === null && (
                        <span className="text-[#667085]">
                          ({formatPct(entry.porcentaje)}%)
                        </span>
                      )}
                    </div>
                    <span className="shrink-0 font-medium text-[#101828]">
                      {formatPct(entry.porcentaje)}%
                    </span>
                  </div>
                );
              })}
            </div>

            {investorEntries.length > 1 && (
              <div className="mt-2 flex items-center justify-between border-t border-[#e4e7ec] pt-2 text-[11px]">
                <span className="text-[#667085]">Total en el pool</span>
                <span className="font-medium text-[#101828]">
                  {formatPct(totalPorcentaje)}%
                </span>
              </div>
            )}
          </div>,
          document.body,
        )}
    </div>
  );
}

interface PorcentajeCellProps {
  row: InversorLiquidacion;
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
    const tooltipWidth = 272;
    const estimatedHeight = investorEntries.length > 1 ? 156 : 124;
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

  const startEditing = () => {
    closeImmediate();
    setDraft(String(row.porcentaje));
    setEditing(true);
  };

  const commitEdit = () => {
    const parsed = Number(draft.replace(",", "."));
    setEditing(false);
    if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 100) {
      if (parsed !== row.porcentaje) {
        onSavePorcentaje(row.id, parsed);
      }
    }
  };

  const cancelEdit = () => {
    setEditing(false);
  };

  if (editing) {
    return (
      <div className="inline-flex items-center justify-end gap-1">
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
          className="w-20 rounded-lg border border-[#465fff] bg-white px-2 py-1 text-right text-xs font-medium text-[#101828] focus:outline-none focus:ring-2 focus:ring-[#465fff]/20"
        />
        <span className="text-xs text-[#667085]">%</span>
      </div>
    );
  }

  const perUnitPct = activeUnitsCount > 0 ? 100 / activeUnitsCount : 0;
  const fraction = extractFractionPercent(row.unidad);
  const totalConsolidated = investorEntries.reduce(
    (sum, e) => sum + e.porcentaje,
    0,
  );

  return (
    <div className="inline-flex justify-end">
      <button
        ref={triggerRef}
        type="button"
        onClick={startEditing}
        onMouseEnter={openNow}
        onMouseLeave={closeDelayed}
        title="Click para editar porcentaje"
        className="group inline-flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 text-sm font-medium text-[#101828] transition-colors hover:bg-[#ecf3ff] hover:text-[#465fff]"
      >
        <span>{formatPct(row.porcentaje)}%</span>
        <Pencil className="h-3 w-3 text-[#98a2b3] opacity-0 transition-opacity group-hover:opacity-100 group-hover:text-[#465fff]" />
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
              width: 272,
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
              <div className="flex items-center justify-between gap-2 text-[#667085]">
                <span>Fraccion en unidad</span>
                <span className="font-medium text-[#344054]">
                  {fraction !== null
                    ? `${formatPct(fraction)}% → ${formatPct(row.porcentaje)}% del pool`
                    : `${formatPct(row.porcentaje)}% del pool`}
                </span>
              </div>
              {investorEntries.length > 1 && (
                <div className="flex items-center justify-between gap-2 border-t border-[#e4e7ec] pt-1.5 text-[#101828]">
                  <span className="text-[#667085]">
                    Consolidado ({investorEntries.length} unid.)
                  </span>
                  <span className="font-medium text-[#465fff]">
                    {formatPct(totalConsolidated)}% total en el pool
                  </span>
                </div>
              )}
            </div>
            <p className="mt-2 border-t border-[#f2f4f7] pt-1.5 text-[11px] text-[#98a2b3]">
              Click en el valor para editar inline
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
    inversoresLiquidacion,
    agregarInversor,
    actualizarPorcentajeInversor,
    registrarPagoInversor,
    cambiarEstadoPagoInversor,
  } = useSurData();

  const [activeTab, setActiveTab] = useState<string>("todos");
  const [searchValue, setSearchValue] = useState<string>("");
  const [bancoFilter, setBancoFilter] = useState<string>("");
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Modal Registrar Pago
  const [pagoTarget, setPagoTarget] = useState<InversorLiquidacion | null>(
    null,
  );
  const [pagoBanco, setPagoBanco] = useState<string>("");
  const [pagoTxn, setPagoTxn] = useState<string>("");
  const [pagoFecha, setPagoFecha] = useState<string>(() =>
    new Date().toISOString().slice(0, 10),
  );

  // Modal Comprobante
  const [comprobanteTarget, setComprobanteTarget] =
    useState<InversorLiquidacion | null>(null);

  // Modal Nuevo Inversor
  const [nuevoInversorOpen, setNuevoInversorOpen] = useState<boolean>(false);
  const [invNombre, setInvNombre] = useState<string>("");
  const [invCuit, setInvCuit] = useState<string>("");
  const [invDeptoSelect, setInvDeptoSelect] = useState<string>("");
  const [invUnidad, setInvUnidad] = useState<string>("");
  const [invPorcentaje, setInvPorcentaje] = useState<string>("");
  const [invBanco, setInvBanco] = useState<string>("");
  const [invCbu, setInvCbu] = useState<string>("");
  const [invError, setInvError] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 4000);
  };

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

  const inversoresPorNombre = useMemo(() => {
    const map = new Map<string, InversorLiquidacion[]>();
    for (const inv of inversoresLiquidacion) {
      const key = inv.nombre.trim().toLowerCase();
      const list = map.get(key) ?? [];
      list.push(inv);
      map.set(key, list);
    }
    return map;
  }, [inversoresLiquidacion]);

  const bancosDisponibles = useMemo(() => {
    const unique = Array.from(
      new Set(inversoresLiquidacion.map((inv) => inv.banco)),
    );
    return unique.map((b) => ({ value: b, label: b }));
  }, [inversoresLiquidacion]);

  const counts = useMemo(() => {
    const transferidos = inversoresLiquidacion.filter(
      (i) => i.estadoPago === "Pagado",
    ).length;
    const pendientes = inversoresLiquidacion.filter(
      (i) => i.estadoPago === "Pendiente",
    ).length;
    return {
      todos: inversoresLiquidacion.length,
      transferidos,
      pendientes,
    };
  }, [inversoresLiquidacion]);

  const filteredInversores = useMemo(() => {
    const q = searchValue.trim().toLowerCase();
    return inversoresLiquidacion.filter((inv) => {
      if (activeTab === "pagado" && inv.estadoPago !== "Pagado") return false;
      if (activeTab === "pendiente" && inv.estadoPago !== "Pendiente")
        return false;
      if (bancoFilter && inv.banco !== bancoFilter) return false;
      if (q) {
        const match =
          inv.nombre.toLowerCase().includes(q) ||
          inv.unidad.toLowerCase().includes(q) ||
          inv.cbu.toLowerCase().includes(q) ||
          inv.banco.toLowerCase().includes(q) ||
          (inv.codigoTxn ?? "").toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [inversoresLiquidacion, activeTab, bancoFilter, searchValue]);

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

  const openNuevoInversorModal = () => {
    const defaultDepto = desarrolloActual.deptos[0] ?? "";
    setInvNombre("");
    setInvCuit("");
    setInvDeptoSelect(defaultDepto);
    setInvUnidad(defaultDepto ? `Depto 50% ${defaultDepto}` : "");
    setInvPorcentaje("");
    setInvBanco("");
    setInvCbu("");
    setInvError(null);
    setNuevoInversorOpen(true);
  };

  const handleAgregarInversor = (e: React.FormEvent) => {
    e.preventDefault();
    const porcentajeNum = Number(invPorcentaje);
    if (
      !invNombre.trim() ||
      !invCuit.trim() ||
      !invUnidad.trim() ||
      !invBanco.trim() ||
      !invCbu.trim()
    ) {
      setInvError("Completa todos los campos obligatorios.");
      return;
    }
    if (!Number.isFinite(porcentajeNum) || porcentajeNum <= 0 || porcentajeNum > 100) {
      setInvError("Ingresa un porcentaje de participacion valido (mayor a 0 y hasta 100).");
      return;
    }

    const creado = agregarInversor({
      nombre: invNombre,
      cuit: invCuit,
      unidad: invUnidad,
      porcentaje: porcentajeNum,
      banco: invBanco,
      cbu: invCbu,
    });
    setNuevoInversorOpen(false);
    showToast(
      `Inversor ${creado.nombre} agregado a ${desarrolloActual.nombreCorto} (${creado.porcentaje}%).`,
    );
  };

  const toolbarActions: ToolbarActionItem[] = [
    {
      label: "Exportar nomina CSV",
      icon: <Download className="h-3.5 w-3.5" />,
      onClick: handleExportCsv,
    },
    {
      label: "Abrir Portal Inversor",
      icon: <ExternalLink className="h-3.5 w-3.5" />,
      href: "/portal",
    },
    {
      label: "Nuevo inversor",
      icon: <UserPlus className="h-3.5 w-3.5" />,
      onClick: openNuevoInversorModal,
      variant: "primary",
    },
  ];

  const openPagoModal = (inv: InversorLiquidacion) => {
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
    registrarPagoInversor(pagoTarget.id, txnFinal, selectedMes);
    showToast(
      `Transferencia registrada para ${pagoTarget.nombre} (${pagoBanco} · ${txnFinal}).`,
    );
    setPagoTarget(null);
  };

  const columns: DataTableColumn<InversorLiquidacion>[] = [
    {
      key: "nombre",
      header: "Inversor",
      render: (row) => (
        <div>
          <Link
            href={`/inversores/${row.id}`}
            className="font-medium text-[#101828] transition-colors hover:text-[#465fff]"
          >
            {row.nombre}
          </Link>
          <p className="text-xs text-[#667085]">CUIT {row.cuit}</p>
        </div>
      ),
    },
    {
      key: "unidad",
      header: "Unidad",
      render: (row) => {
        const entries =
          inversoresPorNombre.get(row.nombre.trim().toLowerCase()) ?? [row];
        return (
          <UnidadHoverCell
            row={row}
            investorEntries={entries}
            desarrolloNombre={desarrolloActual.nombreCorto}
            knownUnitCodes={knownUnitCodes}
          />
        );
      },
    },
    {
      key: "porcentaje",
      header: "% Participacion",
      align: "right",
      render: (row) => {
        const entries =
          inversoresPorNombre.get(row.nombre.trim().toLowerCase()) ?? [row];
        return (
          <PorcentajeCell
            row={row}
            investorEntries={entries}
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
      align: "right",
      render: (row) => (
        <span className="font-heading font-medium text-[#101828]">
          {formatArs(row.montoLiquidar)}
        </span>
      ),
    },
    {
      key: "cbu",
      header: "CBU / Banco",
      render: (row) => (
        <div>
          <CbuCopyButton cbu={row.cbu} textClassName="text-xs text-[#101828]" />
          <p className="text-xs text-[#667085]">{row.banco}</p>
        </div>
      ),
    },
    {
      key: "estado",
      header: "Estado",
      render: (row) => (
        <EstadoQuickEditCell
          row={row}
          onChangeEstado={(inversorId, estadoPago) => {
            cambiarEstadoPagoInversor(inversorId, estadoPago);
            showToast(
              `Estado de pago de ${row.nombre} cambiado a ${
                estadoPago === "Pagado" ? "Transferido" : "Pendiente"
              }.`,
            );
          }}
        />
      ),
    },
    {
      key: "acciones",
      header: "Acciones",
      align: "right",
      render: (row) => {
        const items: RowActionItem[] = [
          ...(row.estadoPago === "Pendiente"
            ? [
                {
                  label: "Registrar pago",
                  icon: <Wallet className="h-3.5 w-3.5" />,
                  variant: "primary" as const,
                  onClick: () => openPagoModal(row),
                },
              ]
            : []),
          {
            label: "Ver comprobante",
            icon: <FileText className="h-3.5 w-3.5" />,
            onClick: () => setComprobanteTarget(row),
          },
          {
            label: "Ver ficha",
            icon: <User className="h-3.5 w-3.5" />,
            href: `/inversores/${row.id}`,
          },
        ];

        return (
          <div className="flex justify-end">
            <RowActionsMenu
              items={items}
              ariaLabel={`Acciones para ${row.nombre}`}
            />
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      {toastMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* FilterBar + DataTable de Inversores */}
      <div className="space-y-3">
        <FilterBar
          tabs={[
            { key: "todos", label: "Todos", count: counts.todos },
            { key: "pagado", label: "Transferido", count: counts.transferidos },
            { key: "pendiente", label: "Pendiente", count: counts.pendientes },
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
          toolbarActions={toolbarActions}
        />

        <DataTable
          columns={columns}
          data={filteredInversores}
          rowKey={(row) => row.id}
          emptyText="No se encontraron inversores con los filtros aplicados."
        />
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

      {/* Modal: Nuevo Inversor */}
      {nuevoInversorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#101828]/50 p-4">
          <div className="w-full max-w-lg rounded-xl border border-[#e4e7ec] bg-[#ffffff] shadow-theme-lg">
            <div className="flex items-center justify-between border-b border-[#e4e7ec] px-5 py-4">
              <div>
                <h2 className="font-heading text-base font-semibold text-[#101828]">
                  Nuevo Inversor
                </h2>
                <p className="text-xs text-[#667085]">
                  {desarrolloActual.nombreCorto} · Alta en Pool de Renta
                </p>
              </div>
              <button
                type="button"
                onClick={() => setNuevoInversorOpen(false)}
                className="rounded-lg p-1.5 text-[#667085] hover:bg-gray-100 hover:text-[#101828]"
                aria-label="Cerrar modal de nuevo inversor"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAgregarInversor} className="space-y-4 p-5">
              {invError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {invError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#344054]">
                    Nombre / Razon Social
                  </label>
                  <input
                    type="text"
                    value={invNombre}
                    onChange={(e) => setInvNombre(e.target.value)}
                    placeholder="Ej. Inversiones del Sur S.A."
                    required
                    className="w-full rounded-lg border border-[#e4e7ec] bg-[#ffffff] px-3 py-2 text-sm text-[#101828] placeholder:text-[#98a2b3] focus:border-[#465fff] focus:outline-none focus:ring-2 focus:ring-[#465fff]/15"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#344054]">
                    CUIT / DNI
                  </label>
                  <input
                    type="text"
                    value={invCuit}
                    onChange={(e) => setInvCuit(e.target.value)}
                    placeholder="Ej. 30-71589234-9"
                    required
                    className="w-full rounded-lg border border-[#e4e7ec] bg-[#ffffff] px-3 py-2 text-sm text-[#101828] placeholder:text-[#98a2b3] focus:border-[#465fff] focus:outline-none focus:ring-2 focus:ring-[#465fff]/15"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#344054]">
                    Unidad del Desarrollo
                  </label>
                  <select
                    value={invDeptoSelect}
                    onChange={(e) => {
                      const depto = e.target.value;
                      setInvDeptoSelect(depto);
                      if (depto) {
                        setInvUnidad(`Depto 50% ${depto}`);
                      }
                    }}
                    className="w-full rounded-lg border border-[#e4e7ec] bg-[#ffffff] px-3 py-2 text-sm text-[#101828] focus:border-[#465fff] focus:outline-none focus:ring-2 focus:ring-[#465fff]/15"
                  >
                    {desarrolloActual.deptos.map((depto) => (
                      <option key={depto} value={depto}>
                        Depto {depto}
                      </option>
                    ))}
                    <option value="">Personalizada</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#344054]">
                    Unidad / Participacion
                  </label>
                  <input
                    type="text"
                    value={invUnidad}
                    onChange={(e) => setInvUnidad(e.target.value)}
                    placeholder="Ej. Depto 50% 1A"
                    required
                    className="w-full rounded-lg border border-[#e4e7ec] bg-[#ffffff] px-3 py-2 text-sm text-[#101828] placeholder:text-[#98a2b3] focus:border-[#465fff] focus:outline-none focus:ring-2 focus:ring-[#465fff]/15"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#344054]">
                    % Participacion en el Pool
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    max="100"
                    value={invPorcentaje}
                    onChange={(e) => setInvPorcentaje(e.target.value)}
                    placeholder="Ej. 4.5"
                    required
                    className="w-full rounded-lg border border-[#e4e7ec] bg-[#ffffff] px-3 py-2 text-sm text-[#101828] placeholder:text-[#98a2b3] focus:border-[#465fff] focus:outline-none focus:ring-2 focus:ring-[#465fff]/15"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#344054]">
                    Banco
                  </label>
                  <input
                    type="text"
                    value={invBanco}
                    onChange={(e) => setInvBanco(e.target.value)}
                    placeholder="Ej. Banco Galicia"
                    required
                    className="w-full rounded-lg border border-[#e4e7ec] bg-[#ffffff] px-3 py-2 text-sm text-[#101828] placeholder:text-[#98a2b3] focus:border-[#465fff] focus:outline-none focus:ring-2 focus:ring-[#465fff]/15"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#344054]">
                  CBU / CVU
                </label>
                <input
                  type="text"
                  value={invCbu}
                  onChange={(e) => setInvCbu(e.target.value)}
                  placeholder="Ej. 0070099320000012345678"
                  required
                  className="w-full rounded-lg border border-[#e4e7ec] bg-[#ffffff] px-3 py-2 font-mono text-sm text-[#101828] placeholder:text-[#98a2b3] focus:border-[#465fff] focus:outline-none focus:ring-2 focus:ring-[#465fff]/15"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-[#e4e7ec] pt-4">
                <ActionButton
                  variant="outline"
                  size="md"
                  onClick={() => setNuevoInversorOpen(false)}
                >
                  Cancelar
                </ActionButton>
                <ActionButton type="submit" variant="primary" size="md">
                  Guardar Inversor
                </ActionButton>
              </div>
            </form>
          </div>
        </div>
      )}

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
              }
            : { estadoPago: "Pendiente", codigoTxn: null, fechaPago: null }
        }
        montoLiquidar={comprobanteTarget?.montoLiquidar ?? 0}
      />
    </div>
  );
}
