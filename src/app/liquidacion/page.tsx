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
  Check,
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
  FloatingToast,
  PendingChangesPopup,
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

function getCssZoom(): number {
  if (typeof window === "undefined") return 1;
  return (
    parseFloat(
      window.getComputedStyle(document.documentElement).zoom || "1",
    ) || 1
  );
}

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
  knownUnitCodes: Set<string>;
  deptosDisponibles: string[];
  onAddUnidad: (params: { unidadCode: string; fraccionPct: number }) => void;
}

function UnidadHoverCell({
  row,
  investorEntries,
  knownUnitCodes,
  deptosDisponibles,
  onAddUnidad,
}: UnidadHoverCellProps) {
  const instanceId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [isAddingUnidad, setIsAddingUnidad] = useState(false);
  const [selectedUnidad, setSelectedUnidad] = useState<string>("");
  const [fraccionInput, setFraccionInput] = useState<string>("50");
  const [position, setPosition] = useState<FloatingPosition>({
    top: 0,
    left: 0,
    openUpward: false,
  });

  const orderedDeptos = useMemo(() => {
    const owned = new Set<string>();
    for (const entry of investorEntries) {
      for (const code of extractUnidadCodes(entry.unidad, knownUnitCodes)) {
        owned.add(code);
      }
    }
    const notOwned = deptosDisponibles.filter((d) => !owned.has(d));
    const alreadyOwned = deptosDisponibles.filter((d) => owned.has(d));
    return [...notOwned, ...alreadyOwned];
  }, [deptosDisponibles, investorEntries, knownUnitCodes]);

  const close = useCallback(() => {
    setOpen(false);
    setIsAddingUnidad(false);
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
    const estimatedHeight = 84 + investorEntries.length * 40;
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
  }, [investorEntries.length]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, isAddingUnidad, investorEntries.length, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        tooltipRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
      setIsAddingUnidad(false);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        setIsAddingUnidad(false);
      }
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

  const handleToggle = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (open) {
      setOpen(false);
      setIsAddingUnidad(false);
      return;
    }
    notifyHoverOpen(instanceId);
    updatePosition();
    setOpen(true);
  };

  const handleOpenAddForm = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    setSelectedUnidad(orderedDeptos[0] ?? "");
    setFraccionInput("50");
    setIsAddingUnidad(true);
  };

  const parsedFraccion = Number(fraccionInput.replace(",", "."));
  const validFraccion =
    Number.isFinite(parsedFraccion) && parsedFraccion >= 1 && parsedFraccion <= 100;
  const clampedFraccion = validFraccion ? parsedFraccion : 0;
  const poolImpactStr = (
    (clampedFraccion / 100) *
    (100 / Math.max(1, deptosDisponibles.length))
  ).toFixed(2);

  const handleConfirmAdd = (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!selectedUnidad || !validFraccion) return;
    onAddUnidad({
      unidadCode: selectedUnidad,
      fraccionPct: parsedFraccion,
    });
    setIsAddingUnidad(false);
  };

  const extraCount = Math.max(0, investorEntries.length - 1);
  const totalPorcentaje = investorEntries.reduce(
    (sum, e) => sum + e.porcentaje,
    0,
  );

  return (
    <div className="inline-block">
      <button
        ref={triggerRef}
        type="button"
        onClick={handleToggle}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={`inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors ${
          open
            ? "border-[#c7d7fe] bg-[#ecf3ff] text-[#344054]"
            : "border-[#e4e7ec] bg-[#f9fafb] text-[#344054] hover:border-[#d0d5dd] hover:bg-white"
        }`}
      >
        <span>{row.unidad}</span>
        {extraCount > 0 && (
          <span className="rounded-full bg-[#f2f4f7] px-1.5 py-0.5 text-[10px] font-medium text-[#475467]">
            +{extraCount}
          </span>
        )}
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
              zIndex: 60,
              width: 264,
            }}
            className="rounded-xl border border-[#e4e7ec] bg-white px-3.5 py-3 shadow-theme-lg"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[#e4e7ec] pb-2">
              <p className="truncate text-xs font-medium text-[#101828]">
                {row.nombre}
              </p>
              <span className="shrink-0 text-[11px] text-[#667085]">
                {investorEntries.length}{" "}
                {investorEntries.length === 1 ? "unidad" : "unidades"}
              </span>
            </div>

            <div className="divide-y divide-[#f2f4f7]">
              {investorEntries.map((entry) => {
                const codes = extractUnidadCodes(entry.unidad, knownUnitCodes);
                const fraction = extractFractionPercent(entry.unidad);
                const isCurrent = entry.id === row.id;

                return (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between gap-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {isCurrent && investorEntries.length > 1 && (
                          <span
                            title="Unidad actual"
                            className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#465fff]"
                          />
                        )}
                        {codes.length > 0 ? (
                          codes.map((code) => (
                            <Link
                              key={code}
                              href={`/unidades/${code}`}
                              onClick={() => setOpen(false)}
                              className={`inline-flex items-center gap-0.5 font-medium hover:underline ${
                                isCurrent ? "text-[#465fff]" : "text-[#101828]"
                              }`}
                            >
                              {code}
                              <ExternalLink className="h-2.5 w-2.5 text-[#98a2b3]" />
                            </Link>
                          ))
                        ) : (
                          <span
                            className={`font-medium ${
                              isCurrent ? "text-[#465fff]" : "text-[#101828]"
                            }`}
                          >
                            {entry.unidad}
                          </span>
                        )}
                      </div>
                      {fraction !== null && (
                        <p className="mt-0.5 text-[11px] text-[#667085]">
                          {formatPct(fraction)}% de la unidad
                        </p>
                      )}
                    </div>
                    <span className="shrink-0 tabular-nums font-medium text-[#101828]">
                      {formatPct(entry.porcentaje)}%
                    </span>
                  </div>
                );
              })}
            </div>

            {investorEntries.length > 1 && (
              <div className="flex items-center justify-between border-t border-[#e4e7ec] pt-2 text-[11px]">
                <span className="text-[#667085]">Total en el pool</span>
                <span className="tabular-nums font-medium text-[#101828]">
                  {formatPct(totalPorcentaje)}%
                </span>
              </div>
            )}

            {deptosDisponibles.length > 0 && (
              <div className="mt-2 border-t border-[#e4e7ec] pt-2">
                {!isAddingUnidad ? (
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
                      <select
                        aria-label="Unidad a agregar"
                        value={selectedUnidad}
                        onChange={(e) => setSelectedUnidad(e.target.value)}
                        className="h-7 min-w-0 flex-1 rounded-md border border-[#d0d5dd] bg-white px-2 text-xs text-[#101828] outline-none focus:border-[#465fff]"
                      >
                        {orderedDeptos.map((depto) => (
                          <option key={depto} value={depto}>
                            {depto}
                          </option>
                        ))}
                      </select>
                      <div className="flex h-7 w-20 shrink-0 items-center rounded-md border border-[#d0d5dd] bg-white px-2 focus-within:border-[#465fff]">
                        <input
                          type="number"
                          min={1}
                          max={100}
                          step="any"
                          aria-label="Porcentaje de la unidad"
                          value={fraccionInput}
                          onChange={(e) => setFraccionInput(e.target.value)}
                          className="w-full min-w-0 border-0 bg-transparent p-0 text-right font-mono text-xs text-[#101828] outline-none"
                        />
                        <span className="ml-1 text-[11px] text-[#667085]">%</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="tabular-nums text-[11px] text-[#667085]">
                        {poolImpactStr}% pool
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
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
  const fraction = extractFractionPercent(row.unidad);
  const totalConsolidated = investorEntries.reduce(
    (sum, e) => sum + e.porcentaje,
    0,
  );

  return (
    <div className="inline-flex justify-start">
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
    actualizarInversor,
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

  // Inline Nuevo / Editar Inversor
  const DRAFT_INVERSOR_ID = "__draft_inversor__";
  const [isAddingInline, setIsAddingInline] = useState<boolean>(false);
  const [editingInversorId, setEditingInversorId] = useState<string | null>(null);
  const [invNombre, setInvNombre] = useState<string>("");
  const [invEmail, setInvEmail] = useState<string>("");
  const [invCuit, setInvCuit] = useState<string>("");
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
          inv.email.toLowerCase().includes(q) ||
          inv.unidad.toLowerCase().includes(q) ||
          inv.cbu.toLowerCase().includes(q) ||
          inv.banco.toLowerCase().includes(q) ||
          (inv.codigoTxn ?? "").toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [inversoresLiquidacion, activeTab, bancoFilter, searchValue]);

  const tableData = useMemo<InversorLiquidacion[]>(() => {
    if (!isAddingInline) return filteredInversores;
    const pct = Number(invPorcentaje.replace(",", ".")) || 0;
    const draft: InversorLiquidacion = {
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
    const defaultDepto = desarrolloActual.deptos[0] ?? "";
    setEditingInversorId(null);
    setInvNombre("");
    setInvEmail("");
    setInvCuit("");
    setInvUnidad(defaultDepto ? `50% ${defaultDepto}` : "");
    setInvPorcentaje("");
    setInvBanco("");
    setInvCbu("");
    setInvError(null);
    setIsAddingInline(true);
  };

  const startEditInversor = (row: InversorLiquidacion) => {
    setIsAddingInline(false);
    setEditingInversorId(row.id);
    setInvNombre(row.nombre);
    setInvEmail(row.email);
    setInvCuit(row.cuit);
    setInvUnidad(row.unidad);
    setInvPorcentaje(String(row.porcentaje));
    setInvBanco(row.banco);
    setInvCbu(row.cbu);
    setInvError(null);
  };

  const cancelInlineForm = () => {
    setIsAddingInline(false);
    setEditingInversorId(null);
    setInvError(null);
  };

  const handleSaveInlineInversor = () => {
    const porcentajeNum = Number(invPorcentaje.replace(",", "."));
    if (
      !invNombre.trim() ||
      !invEmail.trim() ||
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

    if (editingInversorId) {
      actualizarInversor(editingInversorId, {
        nombre: invNombre,
        email: invEmail,
        cuit: invCuit,
        unidad: invUnidad,
        porcentaje: porcentajeNum,
        banco: invBanco,
        cbu: invCbu,
      });
      setEditingInversorId(null);
      setInvError(null);
      showToast(`Ficha de ${invNombre.trim()} actualizada.`);
      return;
    }

    const creado = agregarInversor({
      nombre: invNombre,
      email: invEmail,
      cuit: invCuit,
      unidad: invUnidad,
      porcentaje: porcentajeNum,
      banco: invBanco,
      cbu: invCbu,
    });
    setIsAddingInline(false);
    setInvError(null);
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
      onClick: openNuevoInversorInline,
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
        const isInlineEditingRow =
          row.id === DRAFT_INVERSOR_ID || row.id === editingInversorId;
        if (isInlineEditingRow) {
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
        const entries =
          inversoresPorNombre.get(row.nombre.trim().toLowerCase()) ?? [row];
        return (
          <UnidadHoverCell
            row={row}
            investorEntries={entries}
            knownUnitCodes={knownUnitCodes}
            deptosDisponibles={desarrolloActual.deptos}
            onAddUnidad={({ unidadCode, fraccionPct }) => {
              const poolPct = Number(
                (
                  (fraccionPct / 100) *
                  (100 / Math.max(1, desarrolloActual.deptos.length))
                ).toFixed(2),
              );
              agregarInversor({
                nombre: row.nombre,
                email: row.email,
                cuit: row.cuit,
                banco: row.banco,
                cbu: row.cbu,
                unidad: `${fraccionPct}% ${unidadCode}`,
                porcentaje: poolPct,
              });
              showToast(
                `Unidad ${unidadCode} (${fraccionPct}%) agregada a ${row.nombre}.`,
              );
            }}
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
        const isInlineEditingRow =
          row.id === DRAFT_INVERSOR_ID || row.id === editingInversorId;
        if (isInlineEditingRow) {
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
      sortValue: (row) => row.estadoPago,
      render: (row) => {
        if (row.id === DRAFT_INVERSOR_ID) {
          return (
            <span className="inline-flex items-center whitespace-nowrap rounded-full border border-[#e4e7ec] bg-[#f9fafb] px-2.5 py-0.5 text-xs font-medium text-[#344054]">
              Nuevo
            </span>
          );
        }
        return (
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
            label: "Editar ficha",
            icon: <Pencil className="h-3.5 w-3.5" />,
            onClick: () => startEditInversor(row),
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
      <FloatingToast message={toastMsg} onClose={() => setToastMsg(null)} />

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

        <FloatingToast
          message={isAddingInline || editingInversorId !== null ? invError : null}
          variant="error"
          onClose={() => setInvError(null)}
        />

        <DataTable
          columns={columns}
          data={tableData}
          rowKey={(row) => row.id}
          storageKey="liquidacion_inversores"
          selectable={true}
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

      <PendingChangesPopup
        visible={isAddingInline || editingInversorId !== null}
        discardLabel="Cancelar"
        saveLabel={editingInversorId ? "Guardar cambios" : "Guardar inversor"}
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
              }
            : { estadoPago: "Pendiente", codigoTxn: null, fechaPago: null }
        }
        montoLiquidar={comprobanteTarget?.montoLiquidar ?? 0}
      />
    </div>
  );
}
