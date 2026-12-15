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
import {
  Check,
  ChevronDown,
  Download,
  FileText,
  Filter,
  Pencil,
  Plus,
  X,
} from "lucide-react";
import {
  calcularMontoGastoMes,
  useSurData,
} from "@/context/SurDataContext";
import {
  CategoriaGastoExtra,
  FrecuenciaGasto,
  GastoExtraordinario,
  MESES_POOL,
  MesPool,
  ModalidadGasto,
} from "@/data/sur-mock";
import {
  ActionButton,
  DataTable,
  DataTableColumn,
  FilterBar,
  FloatingToast,
  RowActionsMenu,
  StatusVariant,
} from "@/components/ui";
import {
  notifyHoverOpen,
  useHoverCloseOnOtherOpen,
} from "@/components/ui/hover-coordinator";

const FRECUENCIAS_GASTO: FrecuenciaGasto[] = [
  "Mensual",
  "Trimestral",
  "Anual",
  "Unico",
];

const FRECUENCIA_VARIANTS: Record<FrecuenciaGasto, StatusVariant> = {
  Mensual: "brand",
  Trimestral: "info",
  Anual: "warning",
  Unico: "neutral",
};

const FRECUENCIA_PILL_CLASSES: Record<StatusVariant, string> = {
  success: "border-emerald-200 bg-emerald-50 text-emerald-700",
  warning: "border-amber-200 bg-amber-50 text-amber-700",
  error: "border-red-200 bg-red-50 text-red-700",
  info: "border-sky-200 bg-sky-50 text-sky-700",
  brand: "border-[#c2d6ff] bg-[#ecf3ff] text-[#465fff]",
  neutral: "border-[#e4e7ec] bg-[#f9fafb] text-[#344054]",
};

function computePopoverPosition(
  rect: DOMRect,
  width: number,
  estimatedHeight: number,
  alignRight = false,
): { top: number; left: number; openUpward: boolean } {
  const spaceBelow = window.innerHeight - rect.bottom;
  const openUpward =
    spaceBelow < estimatedHeight + POPOVER_GAP && rect.top > estimatedHeight;
  const top = openUpward ? rect.top - POPOVER_GAP : rect.bottom + POPOVER_GAP;
  const rawLeft = alignRight ? rect.right - width : rect.left;
  const maxLeft = Math.max(8, window.innerWidth - width - 8);
  const left = Math.min(Math.max(8, rawLeft), maxLeft);
  return { top, left, openUpward };
}

const DEPTOS_OPCIONES = [
  "Areas Comunes",
  "Edificio Completo",
  "1A",
  "1B",
  "1C",
  "1D",
  "2A",
  "2B",
  "3A",
];

function formatArs(value: number): string {
  return `$${Math.round(value).toLocaleString("es-AR")}`;
}

interface CategoriaGastoCellProps {
  categoria: CategoriaGastoExtra;
  categorias: CategoriaGastoExtra[];
  onSelect: (categoria: string) => void;
  onCreateAndSelect: (nuevaCategoria: string) => void;
}

const POPOVER_WIDTH = 248;
const POPOVER_GAP = 6;

function CategoriaGastoCell({
  categoria,
  categorias,
  onSelect,
  onCreateAndSelect,
}: CategoriaGastoCellProps) {
  const instanceId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [open, setOpen] = useState(false);
  const [nuevaCategoria, setNuevaCategoria] = useState("");
  const [position, setPosition] = useState<{
    top: number;
    left: number;
    openUpward: boolean;
  }>({ top: 0, left: 0, openUpward: false });

  const closePopover = useCallback(() => {
    setOpen(false);
    setNuevaCategoria("");
  }, []);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger || typeof window === "undefined") return;

    const rect = trigger.getBoundingClientRect();
    const estimatedHeight = Math.min(320, categorias.length * 34 + 66);
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward =
      spaceBelow < estimatedHeight + POPOVER_GAP && rect.top > estimatedHeight;

    const top = openUpward ? rect.top - POPOVER_GAP : rect.bottom + POPOVER_GAP;
    const maxLeft = Math.max(8, window.innerWidth - POPOVER_WIDTH - 8);
    const left = Math.min(Math.max(8, rect.left), maxLeft);

    setPosition({ top, left, openUpward });
  }, [categorias.length]);

  useHoverCloseOnOtherOpen(instanceId, closePopover);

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
      closePopover();
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closePopover();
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
  }, [open, closePopover, updatePosition]);

  const handleToggle = () => {
    if (open) {
      closePopover();
      return;
    }
    notifyHoverOpen(instanceId);
    updatePosition();
    setOpen(true);
  };

  const handleSelect = (cat: string) => {
    onSelect(cat);
    closePopover();
  };

  const handleCreate = () => {
    const trimmed = nuevaCategoria.trim();
    if (!trimmed) return;
    onCreateAndSelect(trimmed);
    closePopover();
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={handleToggle}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors ${
          open
            ? "border-[#465fff] bg-[#ecf3ff] text-[#3641f5]"
            : "border-[#e4e7ec] bg-[#f9fafb] text-[#344054] hover:border-[#465fff]/40 hover:bg-[#ecf3ff]/60 hover:text-[#101828]"
        }`}
      >
        <span>{categoria}</span>
        <ChevronDown
          className={`h-3 w-3 text-[#667085] transition-transform ${
            open ? "rotate-180 text-[#465fff]" : ""
          }`}
        />
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={popoverRef}
            role="listbox"
            aria-label="Seleccionar categoria de gasto"
            style={{
              position: "fixed",
              top: position.top,
              left: position.left,
              width: POPOVER_WIDTH,
              transform: position.openUpward ? "translateY(-100%)" : undefined,
            }}
            className="z-[70] overflow-hidden rounded-xl border border-[#e4e7ec] bg-white shadow-theme-lg"
          >
            <div className="max-h-56 overflow-y-auto p-1.5">
              {categorias.map((cat) => {
                const isSelected = cat === categoria;
                return (
                  <button
                    key={cat}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSelect(cat)}
                    className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                      isSelected
                        ? "bg-[#ecf3ff] font-medium text-[#3641f5]"
                        : "text-[#344054] hover:bg-[#f9fafb] hover:text-[#101828]"
                    }`}
                  >
                    <span className="truncate">{cat}</span>
                    {isSelected && (
                      <Check className="h-3.5 w-3.5 shrink-0 text-[#465fff]" />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="border-t border-[#e4e7ec] bg-[#f9fafb]/70 p-2">
              <div className="flex items-center gap-1.5">
                <input
                  ref={inputRef}
                  type="text"
                  value={nuevaCategoria}
                  onChange={(e) => setNuevaCategoria(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleCreate();
                    }
                  }}
                  placeholder="Nueva categoria..."
                  aria-label="Nueva categoria"
                  className="min-w-0 flex-1 rounded-lg border border-[#e4e7ec] bg-white px-2.5 py-1 text-xs text-[#101828] placeholder:text-[#98a2b3] focus:border-[#465fff] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleCreate}
                  disabled={!nuevaCategoria.trim()}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#465fff] px-2 py-1 text-xs font-medium text-white transition-colors hover:bg-[#3641f5] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Plus className="h-3 w-3" />
                  <span>Agregar</span>
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

const FRECUENCIA_POPOVER_WIDTH = 172;

interface FrecuenciaGastoCellProps {
  frecuencia: FrecuenciaGasto;
  modalidad: ModalidadGasto;
  monto: number;
  onSelect: (frecuencia: FrecuenciaGasto) => void;
}

function FrecuenciaGastoCell({
  frecuencia,
  modalidad,
  monto,
  onSelect,
}: FrecuenciaGastoCellProps) {
  const instanceId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<{
    top: number;
    left: number;
    openUpward: boolean;
  }>({ top: 0, left: 0, openUpward: false });

  const closePopover = useCallback(() => {
    setOpen(false);
  }, []);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger || typeof window === "undefined") return;
    setPosition(
      computePopoverPosition(
        trigger.getBoundingClientRect(),
        FRECUENCIA_POPOVER_WIDTH,
        160,
      ),
    );
  }, []);

  useHoverCloseOnOtherOpen(instanceId, closePopover);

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
      closePopover();
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closePopover();
        triggerRef.current?.focus();
      }
    };

    const handleScrollOrResize = () => updatePosition();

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
  }, [open, closePopover, updatePosition]);

  const handleToggle = () => {
    if (open) {
      closePopover();
      return;
    }
    notifyHoverOpen(instanceId);
    updatePosition();
    setOpen(true);
  };

  const pillClasses =
    modalidad === "Porcentual"
      ? FRECUENCIA_PILL_CLASSES.brand
      : FRECUENCIA_PILL_CLASSES[FRECUENCIA_VARIANTS[frecuencia]];

  const displayLabel =
    modalidad === "Porcentual"
      ? `Porcentual (${monto}%)`
      : frecuencia === "Mensual"
        ? "Fijo"
        : frecuencia;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={handleToggle}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap transition-colors ${pillClasses} ${
          open ? "ring-2 ring-[#465fff]/20" : "hover:brightness-95"
        }`}
      >
        <span>{displayLabel}</span>
        <ChevronDown
          className={`h-3 w-3 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={popoverRef}
            role="listbox"
            aria-label="Seleccionar tipo de gasto"
            style={{
              position: "fixed",
              top: position.top,
              left: position.left,
              width: FRECUENCIA_POPOVER_WIDTH,
              transform: position.openUpward ? "translateY(-100%)" : undefined,
            }}
            className="z-[70] overflow-hidden rounded-xl border border-[#e4e7ec] bg-white p-1.5 shadow-theme-lg"
          >
            {FRECUENCIAS_GASTO.map((freq) => {
              const isSelected = freq === frecuencia;
              const optionLabel =
                freq === "Mensual" ? "Fijo (Mensual)" : freq;
              return (
                <button
                  key={freq}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onSelect(freq);
                    closePopover();
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                    isSelected
                      ? "bg-[#ecf3ff] font-medium text-[#3641f5]"
                      : "text-[#344054] hover:bg-[#f9fafb] hover:text-[#101828]"
                  }`}
                >
                  <span>{optionLabel}</span>
                  {isSelected && (
                    <Check className="h-3.5 w-3.5 shrink-0 text-[#465fff]" />
                  )}
                </button>
              );
            })}
          </div>,
          document.body,
        )}
    </>
  );
}

const IMPACTO_POPOVER_WIDTH = 240;
const IMPACTO_TOOLTIP_WIDTH = 256;

interface ImpactoGastoCellProps {
  gasto: GastoExtraordinario;
  cobradoNeto: number;
  impacto: number;
  onSaveMonto: (monto: number) => void;
}

function ImpactoGastoCell({
  gasto,
  cobradoNeto,
  impacto,
  onSaveMonto,
}: ImpactoGastoCellProps) {
  const editInstanceId = useId();
  const tooltipInstanceId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const isPorcentual = (gasto.modalidad ?? "Fijo") === "Porcentual";

  const [editOpen, setEditOpen] = useState(false);
  const [tooltipOpen, setTooltipOpen] = useState(false);
  const [draftMonto, setDraftMonto] = useState<string>(String(gasto.monto));
  const [editPosition, setEditPosition] = useState<{
    top: number;
    left: number;
    openUpward: boolean;
  }>({ top: 0, left: 0, openUpward: false });
  const [tooltipPosition, setTooltipPosition] = useState<{
    top: number;
    left: number;
    openUpward: boolean;
  }>({ top: 0, left: 0, openUpward: false });

  const closeEdit = useCallback(() => {
    setEditOpen(false);
  }, []);

  const closeTooltip = useCallback(() => {
    setTooltipOpen(false);
  }, []);

  const updateEditPosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger || typeof window === "undefined") return;
    setEditPosition(
      computePopoverPosition(
        trigger.getBoundingClientRect(),
        IMPACTO_POPOVER_WIDTH,
        175,
        true,
      ),
    );
  }, []);

  const updateTooltipPosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger || typeof window === "undefined") return;
    setTooltipPosition(
      computePopoverPosition(
        trigger.getBoundingClientRect(),
        IMPACTO_TOOLTIP_WIDTH,
        76,
        true,
      ),
    );
  }, []);

  useHoverCloseOnOtherOpen(editInstanceId, closeEdit);
  useHoverCloseOnOtherOpen(tooltipInstanceId, closeTooltip);

  useEffect(() => {
    if (!editOpen) return;

    const handleMouseDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      closeEdit();
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeEdit();
        triggerRef.current?.focus();
      }
    };

    const handleScrollOrResize = () => updateEditPosition();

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
  }, [editOpen, closeEdit, updateEditPosition]);

  const handleToggleEdit = () => {
    setTooltipOpen(false);
    if (editOpen) {
      closeEdit();
      return;
    }
    notifyHoverOpen(editInstanceId);
    setDraftMonto(String(gasto.monto));
    updateEditPosition();
    setEditOpen(true);
  };

  const handleMouseEnter = () => {
    if (!isPorcentual || editOpen) return;
    notifyHoverOpen(tooltipInstanceId);
    updateTooltipPosition();
    setTooltipOpen(true);
  };

  const handleMouseLeave = () => {
    if (!isPorcentual) return;
    setTooltipOpen(false);
  };

  const parsedDraft = Number(draftMonto);
  const isDraftValid =
    draftMonto.trim() !== "" &&
    Number.isFinite(parsedDraft) &&
    parsedDraft >= 0 &&
    (!isPorcentual || parsedDraft <= 100);

  const previewImpacto = calcularMontoGastoMes(
    {
      ...gasto,
      monto: isDraftValid ? parsedDraft : 0,
    },
    cobradoNeto,
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isDraftValid) return;
    onSaveMonto(parsedDraft);
    closeEdit();
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={handleToggleEdit}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        aria-haspopup="dialog"
        aria-expanded={editOpen}
        className={`group inline-flex cursor-pointer flex-col items-start rounded-lg border px-2 py-1 text-left transition-colors ${
          editOpen
            ? "border-[#465fff] bg-[#ecf3ff]/70"
            : "border-transparent hover:border-[#e4e7ec] hover:bg-[#f9fafb]"
        }`}
      >
        <span className="font-heading font-medium text-[#101828] group-hover:text-[#3641f5]">
          {formatArs(impacto)}
        </span>
        {isPorcentual && (
          <span className="mt-0.5 inline-flex items-center rounded-full border border-[#c2d6ff] bg-[#ecf3ff] px-2 py-0.2 text-[11px] font-normal text-[#465fff]">
            {gasto.monto}% sobre cobrado
          </span>
        )}
      </button>

      {tooltipOpen &&
        isPorcentual &&
        !editOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="tooltip"
            style={{
              position: "fixed",
              top: tooltipPosition.top,
              left: tooltipPosition.left,
              width: IMPACTO_TOOLTIP_WIDTH,
              transform: tooltipPosition.openUpward
                ? "translateY(-100%)"
                : undefined,
            }}
            className="pointer-events-none z-[70] rounded-xl border border-[#e4e7ec] bg-white px-3 py-2 text-left shadow-theme-lg"
          >
            <p className="text-[11px] font-medium text-[#667085]">
              Detalle de calculo
            </p>
            <p className="mt-0.5 text-xs text-[#344054]">
              {gasto.monto}% x {formatArs(cobradoNeto)} cobrados ={" "}
              <span className="font-medium text-[#101828]">
                {formatArs(impacto)}
              </span>
            </p>
          </div>,
          document.body,
        )}

      {editOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label={`Editar ${isPorcentual ? "porcentaje" : "monto"} de ${gasto.concepto}`}
            style={{
              position: "fixed",
              top: editPosition.top,
              left: editPosition.left,
              width: IMPACTO_POPOVER_WIDTH,
              transform: editPosition.openUpward
                ? "translateY(-100%)"
                : undefined,
            }}
            className="z-[70] rounded-xl border border-[#e4e7ec] bg-white p-3 shadow-theme-lg"
          >
            <form onSubmit={handleSubmit} className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor={`quick-monto-${editInstanceId}`}
                  className="text-xs font-medium text-[#344054]"
                >
                  {isPorcentual ? "Porcentaje (%)" : "Monto ($ ARS)"}
                </label>
                <span className="text-[11px] text-[#667085]">
                  {isPorcentual ? "0 a 100%" : "Fijo"}
                </span>
              </div>

              <input
                id={`quick-monto-${editInstanceId}`}
                type="number"
                min={0}
                max={isPorcentual ? 100 : undefined}
                step={isPorcentual ? "0.1" : "1"}
                value={draftMonto}
                onChange={(e) => setDraftMonto(e.target.value)}
                autoFocus
                required
                className="w-full rounded-lg border border-[#e4e7ec] bg-white px-2.5 py-1.5 text-xs font-medium text-[#101828] focus:border-[#465fff] focus:outline-none"
              />

              <div className="flex items-center justify-between rounded-lg border border-[#e4e7ec] bg-[#f9fafb] px-2.5 py-1.5 text-[11px]">
                <span className="text-[#667085]">Impacto Mes</span>
                <span className="font-heading font-medium text-[#101828]">
                  {formatArs(previewImpacto)}
                </span>
              </div>

              <div className="flex items-center justify-end gap-1.5 pt-0.5">
                <button
                  type="button"
                  onClick={closeEdit}
                  className="rounded-lg border border-[#e4e7ec] bg-white px-2.5 py-1 text-xs font-medium text-[#344054] transition-colors hover:bg-[#f9fafb]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!isDraftValid}
                  className="rounded-lg bg-[#465fff] px-2.5 py-1 text-xs font-medium text-white transition-colors hover:bg-[#3641f5] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Guardar
                </button>
              </div>
            </form>
          </div>,
          document.body,
        )}
    </>
  );
}

export default function GastosPage() {
  const {
    selectedMes,
    setSelectedMes,
    gastosExtraMes,
    categoriasGasto,
    resumenMes,
    agregarGastoExtra,
    agregarCategoriaGasto,
    cambiarCategoriaGasto,
    actualizarMontoGasto,
    actualizarFrecuenciaGasto,
  } = useSurData();

  const [activeTab, setActiveTab] = useState<string>("todos");
  const [searchValue, setSearchValue] = useState<string>("");
  const [frecuenciaFilter, setFrecuenciaFilter] = useState<string>("");
  const [categoriaFilter, setCategoriaFilter] = useState<string>("");
  const [deptoFilter, setDeptoFilter] = useState<string>("");
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Modal Nuevo Gasto
  const [modalOpen, setModalOpen] = useState(false);
  // Modal Editar Monto / %
  const [editTarget, setEditTarget] = useState<GastoExtraordinario | null>(
    null,
  );
  const [editInitialMonto, setEditInitialMonto] = useState<number>(0);
  const [editMontoInput, setEditMontoInput] = useState<string>("");
  const [mesGasto, setMesGasto] = useState<MesPool>(selectedMes);
  const [fechaGasto, setFechaGasto] = useState<string>(
    `${selectedMes}-15`,
  );
  const [concepto, setConcepto] = useState<string>("");
  const [categoria, setCategoria] = useState<CategoriaGastoExtra>(
    "Mantenimiento Edilicio",
  );
  const [frecuencia, setFrecuencia] = useState<FrecuenciaGasto>("Unico");
  const [modalidad, setModalidad] = useState<ModalidadGasto>("Fijo");
  const [depto, setDepto] = useState<string>("Areas Comunes");
  const [monto, setMonto] = useState<string>("");
  const [comprobante, setComprobante] = useState<string>("");
  const [responsable, setResponsable] = useState<string>(
    "Administracion Neuquen",
  );

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 4000);
  };

  const counts = useMemo(() => {
    let recurrentes = 0;
    let unicos = 0;
    for (const g of gastosExtraMes) {
      if ((g.frecuencia ?? "Unico") === "Unico") {
        unicos += 1;
      } else {
        recurrentes += 1;
      }
    }
    return {
      todos: gastosExtraMes.length,
      recurrentes,
      unicos,
    };
  }, [gastosExtraMes]);

  const deptosDisponibles = useMemo(() => {
    const unique = Array.from(new Set(gastosExtraMes.map((g) => g.depto)));
    return unique.map((d) => ({ value: d, label: d }));
  }, [gastosExtraMes]);

  const filteredGastos = useMemo(() => {
    const q = searchValue.trim().toLowerCase();
    return gastosExtraMes.filter((g) => {
      const freq = g.frecuencia ?? "Unico";
      if (activeTab === "recurrentes" && freq === "Unico") return false;
      if (activeTab === "unicos" && freq !== "Unico") return false;
      if (frecuenciaFilter && freq !== frecuenciaFilter) return false;
      if (categoriaFilter && g.categoria !== categoriaFilter) return false;
      if (deptoFilter && g.depto !== deptoFilter) return false;
      if (q) {
        const match =
          g.concepto.toLowerCase().includes(q) ||
          g.categoria.toLowerCase().includes(q) ||
          g.comprobante.toLowerCase().includes(q) ||
          g.responsable.toLowerCase().includes(q) ||
          g.depto.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [
    gastosExtraMes,
    activeTab,
    frecuenciaFilter,
    categoriaFilter,
    deptoFilter,
    searchValue,
  ]);

  const handleOpenNuevoGasto = () => {
    setMesGasto(selectedMes);
    setFechaGasto(`${selectedMes}-15`);
    setConcepto("");
    setCategoria(categoriasGasto[0] ?? "Mantenimiento Edilicio");
    setFrecuencia("Unico");
    setModalidad("Fijo");
    setDepto("Areas Comunes");
    setMonto("");
    setComprobante("");
    setResponsable("Administracion Neuquen");
    setModalOpen(true);
  };

  const handleSubmitGasto = (e: React.FormEvent) => {
    e.preventDefault();
    const montoNum = Number(monto);
    if (!concepto.trim() || !Number.isFinite(montoNum) || montoNum <= 0) {
      return;
    }
    if (modalidad === "Porcentual" && montoNum > 100) {
      return;
    }
    agregarGastoExtra({
      mes: mesGasto,
      fecha: fechaGasto,
      concepto: concepto.trim(),
      categoria,
      frecuencia,
      modalidad,
      depto,
      monto: montoNum,
      comprobante: comprobante.trim() || "FC-C S/N",
      responsable: responsable.trim() || "Administracion Neuquen",
    });
    setSelectedMes(mesGasto);
    setModalOpen(false);
    const detalleMonto =
      modalidad === "Porcentual"
        ? `${montoNum}% sobre cobrado`
        : formatArs(montoNum);
    showToast(
      `Gasto "${concepto.trim()}" (${detalleMonto}, ${frecuencia}) incorporado al pool.`,
    );
  };

  const handleExportCsv = () => {
    const headers = [
      "Concepto",
      "Unidad / Area",
      "Categoria",
      "Frecuencia",
      "Modalidad",
      "Monto / %",
      "Impacto Mes (ARS)",
      "Comprobante",
      "Responsable",
      "Fecha",
    ];
    const rows = filteredGastos.map((g) => {
      const mod: ModalidadGasto = g.modalidad ?? "Fijo";
      const impacto = calcularMontoGastoMes(g, resumenMes.cobradoNeto);
      return [
        g.concepto,
        g.depto,
        g.categoria,
        g.frecuencia ?? "Unico",
        mod === "Porcentual" ? `Porcentual ${g.monto}%` : "Fijo $",
        mod === "Porcentual" ? `${g.monto}%` : String(g.monto),
        String(impacto),
        g.comprobante,
        g.responsable,
        g.fecha,
      ];
    });
    const csvContent = [headers, ...rows]
      .map((line) =>
        line.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(","),
      )
      .join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `gastos-pool-${selectedMes}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast(
      `Gastos exportados (${filteredGastos.length} registros · ${resumenMes.label}).`,
    );
  };

  const handleOpenEditMonto = (gasto: GastoExtraordinario) => {
    setEditTarget(gasto);
    setEditInitialMonto(gasto.monto);
    setEditMontoInput(String(gasto.monto));
  };

  const handleCancelEditMonto = () => {
    if (editTarget) {
      actualizarMontoGasto(editTarget.id, editInitialMonto);
    }
    setEditTarget(null);
    setEditMontoInput("");
  };

  const handleEditMontoChange = (value: string) => {
    setEditMontoInput(value);
    if (!editTarget || value.trim() === "") return;
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed < 0) return;
    const isPorcentual = (editTarget.modalidad ?? "Fijo") === "Porcentual";
    const normalized = isPorcentual ? Math.min(100, parsed) : parsed;
    actualizarMontoGasto(editTarget.id, normalized);
  };

  const handleSubmitEditMonto = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    const parsed = Number(editMontoInput);
    const isPorcentual = (editTarget.modalidad ?? "Fijo") === "Porcentual";
    if (
      editMontoInput.trim() === "" ||
      !Number.isFinite(parsed) ||
      parsed < 0 ||
      (isPorcentual && parsed > 100)
    ) {
      return;
    }
    actualizarMontoGasto(editTarget.id, parsed);
    const detalle = isPorcentual ? `${parsed}% sobre cobrado` : formatArs(parsed);
    const conceptoActualizado = editTarget.concepto;
    setEditTarget(null);
    setEditMontoInput("");
    showToast(`Monto de "${conceptoActualizado}" actualizado a ${detalle}.`);
  };

  const columns: DataTableColumn<GastoExtraordinario>[] = [
    {
      key: "concepto",
      header: "Concepto / Unidad",
      sortValue: (row) => row.concepto,
      render: (row) => (
        <div>
          <p className="font-medium text-[#101828]">{row.concepto}</p>
          <p className="text-xs text-[#667085]">{row.depto}</p>
        </div>
      ),
    },
    {
      key: "categoria",
      header: "Categoria",
      sortValue: (row) => row.categoria,
      render: (row) => (
        <CategoriaGastoCell
          categoria={row.categoria}
          categorias={categoriasGasto}
          onSelect={(cat) => {
            cambiarCategoriaGasto(row.id, cat);
            showToast(`Categoria de "${row.concepto}" actualizada a "${cat}".`);
          }}
          onCreateAndSelect={(nuevaCat) => {
            const existing = categoriasGasto.find(
              (c) => c.toLowerCase() === nuevaCat.toLowerCase(),
            );
            const finalCat = existing ?? nuevaCat;
            if (!existing) {
              agregarCategoriaGasto(finalCat);
            }
            cambiarCategoriaGasto(row.id, finalCat);
            showToast(
              existing
                ? `Categoria de "${row.concepto}" actualizada a "${finalCat}".`
                : `Categoria "${finalCat}" creada y asignada a "${row.concepto}".`,
            );
          }}
        />
      ),
    },
    {
      key: "tipo",
      header: "Tipo",
      sortValue: (row) => row.frecuencia ?? "Unico",
      render: (row) => {
        const freq: FrecuenciaGasto = row.frecuencia ?? "Unico";
        const mod: ModalidadGasto = row.modalidad ?? "Fijo";
        return (
          <FrecuenciaGastoCell
            frecuencia={freq}
            modalidad={mod}
            monto={row.monto}
            onSelect={(nuevaFreq) => {
              actualizarFrecuenciaGasto(row.id, nuevaFreq);
              const label =
                mod === "Fijo" && nuevaFreq === "Mensual" ? "Fijo" : nuevaFreq;
              showToast(
                `Frecuencia de "${row.concepto}" actualizada a "${label}".`,
              );
            }}
          />
        );
      },
    },
    {
      key: "impacto",
      header: "Impacto Mes",
      align: "left",
      sortValue: (row) => calcularMontoGastoMes(row, resumenMes.cobradoNeto),
      render: (row) => {
        const mod: ModalidadGasto = row.modalidad ?? "Fijo";
        const impacto = calcularMontoGastoMes(row, resumenMes.cobradoNeto);
        return (
          <ImpactoGastoCell
            gasto={row}
            cobradoNeto={resumenMes.cobradoNeto}
            impacto={impacto}
            onSaveMonto={(nuevoMonto) => {
              actualizarMontoGasto(row.id, nuevoMonto);
              const detalle =
                mod === "Porcentual"
                  ? `${nuevoMonto}% sobre cobrado`
                  : formatArs(nuevoMonto);
              showToast(
                `Monto de "${row.concepto}" actualizado a ${detalle}.`,
              );
            }}
          />
        );
      },
    },
    {
      key: "comprobante",
      header: "Comprobante / Responsable",
      sortValue: (row) => row.fecha,
      render: (row) => (
        <div>
          <p className="text-xs font-medium text-[#344054]">
            {row.comprobante}
          </p>
          <p className="text-xs text-[#667085]">
            {row.responsable} · {row.fecha}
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
      render: (row) => {
        const impacto = calcularMontoGastoMes(row, resumenMes.cobradoNeto);
        return (
          <RowActionsMenu
            ariaLabel={`Acciones para gasto ${row.concepto}`}
            items={[
              {
                label: "Editar monto / %",
                icon: <Pencil className="h-3.5 w-3.5" />,
                onClick: () => handleOpenEditMonto(row),
                variant: "primary",
              },
              {
                label: "Ver comprobante",
                icon: <FileText className="h-3.5 w-3.5" />,
                onClick: () =>
                  showToast(
                    `Comprobante ${row.comprobante} · ${row.concepto} (${formatArs(impacto)})`,
                  ),
              },
              {
                label: "Filtrar por esta area",
                icon: <Filter className="h-3.5 w-3.5" />,
                onClick: () => setDeptoFilter(row.depto),
              },
            ]}
          />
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
          tabs={[
            { key: "todos", label: "Todos", count: counts.todos },
            {
              key: "recurrentes",
              label: "Recurrentes",
              count: counts.recurrentes,
            },
            { key: "unicos", label: "Unicos", count: counts.unicos },
          ]}
          activeTab={activeTab}
          onTabChange={setActiveTab}
          searchValue={searchValue}
          onSearchChange={setSearchValue}
          searchAutoFocus
          searchPlaceholder="Buscar gasto..."
          filters={[
            {
              key: "frecuencia",
              label: "Frecuencia",
              value: frecuenciaFilter,
              onChange: setFrecuenciaFilter,
              options: FRECUENCIAS_GASTO.map((f) => ({ value: f, label: f })),
              allLabel: "Todas las frecuencias",
            },
            {
              key: "categoria",
              label: "Categoria",
              value: categoriaFilter,
              onChange: setCategoriaFilter,
              options: categoriasGasto.map((c) => ({ value: c, label: c })),
              allLabel: "Todas las categorias",
            },
            {
              key: "depto",
              label: "Unidad / Area",
              value: deptoFilter,
              onChange: setDeptoFilter,
              options: deptosDisponibles,
              allLabel: "Todas las areas",
            },
          ]}
          onClearFilters={() => {
            setActiveTab("todos");
            setSearchValue("");
            setFrecuenciaFilter("");
            setCategoriaFilter("");
            setDeptoFilter("");
          }}
          toolbarActions={[
            {
              label: "Exportar CSV",
              icon: <Download className="h-3.5 w-3.5" />,
              onClick: handleExportCsv,
            },
            {
              label: "Nuevo gasto",
              icon: <Plus className="h-3.5 w-3.5" />,
              onClick: handleOpenNuevoGasto,
              variant: "primary",
              separated: true,
            },
          ]}
        />

        <DataTable
          columns={columns}
          data={filteredGastos}
          rowKey={(row) => row.id}
          storageKey="gastos_pool"
          selectable={true}
          emptyText="No hay gastos registrados para este periodo."
        />
      </div>

      {/* Modal: Editar Monto / % */}
      {editTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#101828]/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-[#e4e7ec] bg-white shadow-theme-lg">
            <div className="flex items-center justify-between border-b border-[#e4e7ec] px-5 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#ecf3ff] text-[#465fff]">
                  <Pencil className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="font-heading text-base font-medium text-[#101828]">
                    Editar monto / %
                  </h2>
                  <p className="text-xs text-[#667085]">
                    {editTarget.concepto}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCancelEditMonto}
                className="rounded-lg p-1.5 text-[#667085] hover:bg-gray-100 hover:text-[#101828]"
                aria-label="Cerrar modal de edicion"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitEditMonto} className="space-y-4 p-5">
              <div className="rounded-xl border border-[#e4e7ec] bg-[#f9fafb] px-4 py-3 text-xs text-[#667085]">
                <div className="flex items-center justify-between">
                  <span>Categoria</span>
                  <span className="font-medium text-[#344054]">
                    {editTarget.categoria}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between">
                  <span>Modalidad</span>
                  <span className="font-medium text-[#344054]">
                    {(editTarget.modalidad ?? "Fijo") === "Porcentual"
                      ? "Porcentual (% sobre cobrado)"
                      : "Monto fijo ($ ARS)"}
                  </span>
                </div>
              </div>

              <div>
                <label
                  htmlFor="edit-monto-input"
                  className="mb-1.5 block text-xs font-medium text-[#344054]"
                >
                  {(editTarget.modalidad ?? "Fijo") === "Porcentual"
                    ? "Porcentaje (%)"
                    : "Monto (ARS)"}
                </label>
                <input
                  id="edit-monto-input"
                  type="number"
                  min={0}
                  max={
                    (editTarget.modalidad ?? "Fijo") === "Porcentual"
                      ? 100
                      : undefined
                  }
                  step={
                    (editTarget.modalidad ?? "Fijo") === "Porcentual"
                      ? "0.1"
                      : "1"
                  }
                  value={editMontoInput}
                  onChange={(e) => handleEditMontoChange(e.target.value)}
                  required
                  autoFocus
                  className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm font-medium text-[#101828] focus:border-[#465fff] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between rounded-xl border border-[#e4e7ec] bg-white px-4 py-3 text-xs">
                <span className="text-[#667085]">
                  Impacto en {resumenMes.label}
                </span>
                <strong className="font-heading text-sm text-[#465fff]">
                  {formatArs(
                    calcularMontoGastoMes(
                      {
                        ...editTarget,
                        monto:
                          editMontoInput.trim() !== "" &&
                          Number.isFinite(Number(editMontoInput)) &&
                          Number(editMontoInput) >= 0
                            ? Number(editMontoInput)
                            : 0,
                      },
                      resumenMes.cobradoNeto,
                    ),
                  )}
                </strong>
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-[#e4e7ec] pt-4">
                <ActionButton
                  variant="outline"
                  size="md"
                  onClick={handleCancelEditMonto}
                >
                  Cancelar
                </ActionButton>
                <ActionButton type="submit" variant="primary" size="md">
                  Guardar cambios
                </ActionButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Nuevo Gasto */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#101828]/50 p-4">
          <div className="w-full max-w-lg rounded-xl border border-[#e4e7ec] bg-white shadow-theme-lg">
            <div className="flex items-center justify-between border-b border-[#e4e7ec] px-5 py-4">
              <div>
                <h2 className="font-heading text-base font-medium text-[#101828]">
                  Nuevo Gasto
                </h2>
                <p className="text-xs text-[#667085]">
                  Se descontara del pool distribuible segun frecuencia y modalidad
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-[#667085] hover:bg-gray-100 hover:text-[#101828]"
                aria-label="Cerrar modal de gasto"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitGasto} className="space-y-4 p-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#344054]">
                    Periodo
                  </label>
                  <select
                    value={mesGasto}
                    onChange={(e) => setMesGasto(e.target.value as MesPool)}
                    className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828]"
                  >
                    {MESES_POOL.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#344054]">
                    Fecha del Gasto
                  </label>
                  <input
                    type="date"
                    value={fechaGasto}
                    onChange={(e) => setFechaGasto(e.target.value)}
                    required
                    className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#344054]">
                  Concepto / Descripcion
                </label>
                <input
                  type="text"
                  value={concepto}
                  onChange={(e) => setConcepto(e.target.value)}
                  placeholder="Ej. Reposicion termotanque electrico 1B"
                  required
                  className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828]"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#344054]">
                    Frecuencia
                  </label>
                  <select
                    value={frecuencia}
                    onChange={(e) =>
                      setFrecuencia(e.target.value as FrecuenciaGasto)
                    }
                    className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828]"
                  >
                    <option value="Unico">Unico</option>
                    <option value="Mensual">Mensual</option>
                    <option value="Trimestral">Trimestral</option>
                    <option value="Anual">Anual</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#344054]">
                    Modalidad
                  </label>
                  <select
                    value={modalidad}
                    onChange={(e) =>
                      setModalidad(e.target.value as ModalidadGasto)
                    }
                    className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828]"
                  >
                    <option value="Fijo">Monto fijo ($ ARS)</option>
                    <option value="Porcentual">
                      Porcentual (% sobre cobrado)
                    </option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#344054]">
                    Categoria
                  </label>
                  <select
                    value={categoria}
                    onChange={(e) =>
                      setCategoria(e.target.value as CategoriaGastoExtra)
                    }
                    className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828]"
                  >
                    {categoriasGasto.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#344054]">
                    Unidad / Area
                  </label>
                  <select
                    value={depto}
                    onChange={(e) => setDepto(e.target.value)}
                    className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828]"
                  >
                    {DEPTOS_OPCIONES.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#344054]">
                    {modalidad === "Porcentual"
                      ? "Porcentaje (%)"
                      : "Monto (ARS)"}
                  </label>
                  <input
                    type="number"
                    min={modalidad === "Porcentual" ? 0.1 : 1}
                    max={modalidad === "Porcentual" ? 100 : undefined}
                    step={modalidad === "Porcentual" ? "0.1" : "1"}
                    value={monto}
                    onChange={(e) => setMonto(e.target.value)}
                    placeholder={modalidad === "Porcentual" ? "2.5" : "120000"}
                    required
                    className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#344054]">
                    Comprobante
                  </label>
                  <input
                    type="text"
                    value={comprobante}
                    onChange={(e) => setComprobante(e.target.value)}
                    placeholder="FC-C 0001-00000912"
                    className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#344054]">
                    Responsable
                  </label>
                  <input
                    type="text"
                    value={responsable}
                    onChange={(e) => setResponsable(e.target.value)}
                    className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-[#e4e7ec] pt-4">
                <ActionButton
                  variant="outline"
                  size="md"
                  onClick={() => setModalOpen(false)}
                >
                  Cancelar
                </ActionButton>
                <ActionButton type="submit" variant="primary" size="md">
                  Incorporar al Pool
                </ActionButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
