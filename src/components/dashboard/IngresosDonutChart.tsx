"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Pencil, Plus, X } from "lucide-react";
import {
  GuardarResumenInlineInput,
  ResumenPoolMes,
  getAlicuotaKey,
  useSurData,
} from "@/context/SurDataContext";
import { ConfiguracionDeducciones, MesPool } from "@/data/sur-mock";

interface IngresosDonutChartProps {
  resumen: ResumenPoolMes;
  deducciones: ConfiguracionDeducciones;
  onGuardarInline?: (input: GuardarResumenInlineInput) => void;
  embedded?: boolean;
}

type EditingField =
  | "facturado"
  | "cobrado"
  | "totalDeducciones"
  | "comPct"
  | "comAmt"
  | "fidPct"
  | "fidAmt"
  | "servPct"
  | "servAmt"
  | "gastos";

type EgresoPctKey = "comercializadora" | "fiduciario" | "servicios";

interface InlineDraft {
  mes: MesPool;
  facturadoTotal: number;
  cobradoNeto: number;
  comercializadoraPct: number;
  fiduciarioPct: number;
  serviciosPct: number;
  gastosExtraordinarios: number;
}

interface EgresoPctItem {
  key: EgresoPctKey;
  label: string;
  amount: number;
  percent: number;
  pctField: EditingField;
  amtField: EditingField;
}

function sanitizeDigits(raw: string): string {
  return raw.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
}

function sanitizeDecimal(raw: string): string {
  return raw
    .replace(/[^\d.,]/g, "")
    .replace(/,/g, ".")
    .replace(/(\..*)\./g, "$1")
    .replace(/^0+(?=\d)/, "");
}

function parsePctInput(raw: string): number | null {
  const cleaned = raw.trim().replace(",", ".");
  if (cleaned === "") return 0;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

interface EgresoPctRowsProps {
  items: EgresoPctItem[];
  canEditAmount: boolean;
  baseLabel: string;
  editingField: EditingField | null;
  editingInput: string;
  onStartEditing: (field: EditingField) => void;
  onInputChange: (field: EditingField, raw: string) => void;
  onInputKeyDown: (
    field: EditingField,
    e: React.KeyboardEvent<HTMLInputElement>,
  ) => void;
  onInputBlur: (field: EditingField) => void;
  onInputFocus?: (e: React.FocusEvent<HTMLInputElement>) => void;
  onResetItem: (key: EgresoPctKey) => void;
}

function EgresoPctRows({
  items,
  canEditAmount,
  baseLabel,
  editingField,
  editingInput,
  onStartEditing,
  onInputChange,
  onInputKeyDown,
  onInputBlur,
  onInputFocus,
  onResetItem,
}: EgresoPctRowsProps) {
  return (
    <>
      {items.map((item) => {
        const isEditingPct = editingField === item.pctField;
        const isEditingAmt = editingField === item.amtField;

        return (
          <tr
            key={item.key}
            className="group bg-white transition-colors hover:bg-[#f9fafb]"
          >
            <td className="py-2 pr-1.5 pl-7">
              <p className="break-words whitespace-normal text-xs font-normal text-[#667085]">
                {item.label}
              </p>
            </td>
            <td className="px-1.5 py-2 text-right text-[11px] tabular-nums whitespace-nowrap text-[#667085]">
              {isEditingPct ? (
                <span
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex items-baseline justify-end"
                >
                  <input
                    type="text"
                    inputMode="decimal"
                    autoFocus
                    value={editingInput}
                    onFocus={(e) => {
                      if (e.currentTarget.value === "0") {
                        e.currentTarget.select();
                      }
                    }}
                    onChange={(e) =>
                      onInputChange(item.pctField, e.target.value)
                    }
                    onKeyDown={(e) => onInputKeyDown(item.pctField, e)}
                    onBlur={() => onInputBlur(item.pctField)}
                    aria-label={`Editar porcentaje de ${item.label}`}
                    className="[field-sizing:content] min-w-[1ch] leading-4 align-baseline border-0 bg-transparent p-0 m-0 text-right text-[11px] text-[#667085] outline-none ring-0 focus:border-0 focus:outline-none focus:ring-0 tabular-nums"
                  />
                  <span>%</span>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onStartEditing(item.pctField);
                  }}
                  className="inline cursor-text border-0 bg-transparent p-0 m-0 leading-4 align-baseline text-right text-[11px] text-[#667085] tabular-nums transition-opacity hover:opacity-80 focus:outline-none"
                >
                  {item.percent.toFixed(1)}%
                </button>
              )}
            </td>
            <td className="relative py-2 pl-1.5 pr-4 text-right text-xs font-medium tabular-nums whitespace-nowrap text-[#667085]">
              {!canEditAmount ? (
                <span
                  title={`Primero cargá un monto en ${baseLabel} o editá el %`}
                  className="inline leading-4 align-baseline text-right text-xs font-medium text-[#667085] tabular-nums"
                >
                  - $0
                </span>
              ) : isEditingAmt ? (
                <span
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex items-baseline justify-end text-[#344054]"
                >
                  <span>- $</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoFocus
                    value={editingInput}
                    onFocus={(e) => {
                      if (onInputFocus) {
                        onInputFocus(e);
                      } else if (e.currentTarget.value === "0") {
                        e.currentTarget.select();
                      }
                    }}
                    onChange={(e) =>
                      onInputChange(item.amtField, e.target.value)
                    }
                    onKeyDown={(e) => onInputKeyDown(item.amtField, e)}
                    onBlur={() => onInputBlur(item.amtField)}
                    aria-label={`Editar importe de ${item.label}`}
                    className="[field-sizing:content] min-w-[1ch] leading-4 align-baseline border-0 bg-transparent p-0 m-0 text-right text-xs font-medium text-[#344054] outline-none ring-0 focus:border-0 focus:outline-none focus:ring-0 tabular-nums"
                  />
                </span>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onStartEditing(item.amtField);
                    }}
                    className="inline cursor-text border-0 bg-transparent p-0 m-0 leading-4 align-baseline text-right text-xs font-medium text-[#667085] tabular-nums transition-opacity hover:opacity-80 focus:outline-none"
                  >
                    - ${item.amount.toLocaleString("es-AR")}
                  </button>
                  {item.amount > 0 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onResetItem(item.key);
                      }}
                      title="Resetear a 0"
                      aria-label="Resetear valor a 0"
                      className="absolute right-0.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-[#98a2b3] opacity-0 transition-opacity hover:text-[#344054] focus:opacity-100 group-hover:opacity-100"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </>
              )}
            </td>
          </tr>
        );
      })}
    </>
  );
}

type ExtraFocusField = "concepto" | "pct" | "monto";

interface GastoExtraInlineRowProps {
  concepto: string;
  pct: string;
  monto: string;
  focusField: ExtraFocusField;
  focusKey?: number;
  canSave: boolean;
  onConceptoChange: (value: string) => void;
  onPctChange: (value: string) => void;
  onMontoChange: (value: string) => void;
  onSave: () => void;
  onCancel: () => void;
  onTabNavigate?: (direction: "next" | "prev") => void;
}

function GastoExtraInlineRow({
  concepto,
  pct,
  monto,
  focusField,
  focusKey = 0,
  canSave,
  onConceptoChange,
  onPctChange,
  onMontoChange,
  onSave,
  onCancel,
  onTabNavigate,
}: GastoExtraInlineRowProps) {
  const conceptoRef = useRef<HTMLInputElement>(null);
  const pctRef = useRef<HTMLInputElement>(null);
  const montoRef = useRef<HTMLInputElement>(null);
  const isTabNavigatingRef = useRef(false);

  useEffect(() => {
    if (focusField === "pct") {
      pctRef.current?.focus();
      pctRef.current?.select();
    } else if (focusField === "monto") {
      montoRef.current?.focus();
      montoRef.current?.select();
    } else {
      conceptoRef.current?.focus();
    }
  }, [focusField, focusKey]);

  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    isMonto = false,
  ) => {
    if (e.key === "Tab" && isMonto && onTabNavigate) {
      e.preventDefault();
      isTabNavigatingRef.current = true;
      onTabNavigate(e.shiftKey ? "prev" : "next");
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      if (canSave) onSave();
    } else if (e.key === "Escape") {
      e.preventDefault();
      onCancel();
    }
  };

  const inputClassName =
    "[field-sizing:content] min-w-[2ch] leading-4 align-baseline border-0 bg-transparent p-0 m-0 text-xs font-medium text-[#344054] placeholder:text-[#98a2b3] outline-none ring-0 focus:border-0 focus:outline-none focus:ring-0";

  return (
    <tr
      onClick={(e) => e.stopPropagation()}
      onBlur={(e) => {
        if (isTabNavigatingRef.current) {
          isTabNavigatingRef.current = false;
          return;
        }
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          if (canSave) {
            onSave();
          } else {
            onCancel();
          }
        }
      }}
      className="bg-white transition-colors"
    >
      <td className="py-2 pr-1.5 pl-7">
        <span className="flex w-full items-baseline">
          <input
            ref={conceptoRef}
            type="text"
            placeholder="Concepto..."
            value={concepto}
            onChange={(e) => onConceptoChange(e.target.value)}
            onKeyDown={handleKeyDown}
            aria-label="Concepto del gasto"
            className={`${inputClassName} w-full text-left`}
          />
        </span>
      </td>
      <td className="px-1.5 py-2 text-right text-[11px] tabular-nums whitespace-nowrap text-[#667085]">
        <span className="inline-flex items-baseline justify-end">
          <input
            ref={pctRef}
            type="text"
            inputMode="decimal"
            placeholder="0.0"
            value={pct}
            onChange={(e) => onPctChange(e.target.value)}
            onKeyDown={handleKeyDown}
            aria-label="Porcentaje del gasto"
            className={`${inputClassName} text-right tabular-nums`}
          />
          <span>%</span>
        </span>
      </td>
      <td className="relative py-2 pl-1.5 pr-4 text-right text-xs font-medium tabular-nums whitespace-nowrap text-[#667085]">
        <span className="inline-flex items-baseline justify-end text-[#344054]">
          <span>- $</span>
          <input
            ref={montoRef}
            type="text"
            inputMode="numeric"
            placeholder="0"
            value={monto}
            onChange={(e) => onMontoChange(e.target.value)}
            onKeyDown={(e) => handleKeyDown(e, true)}
            aria-label="Importe del gasto"
            className={`${inputClassName} text-right tabular-nums`}
          />
        </span>
      </td>
    </tr>
  );
}

export function IngresosDonutChart({
  resumen,
  deducciones,
  onGuardarInline,
  embedded = false,
}: IngresosDonutChartProps) {
  const {
    gastosExtraMes,
    agregarGastoExtra,
    editarGastoExtra,
    eliminarGastoExtra,
    categoriasGasto,
    selectedMes,
  } = useSurData();
  const [showAddExtraForm, setShowAddExtraForm] = useState(false);
  const [newExtraConcepto, setNewExtraConcepto] = useState("");
  const [newExtraPct, setNewExtraPct] = useState("");
  const [newExtraMonto, setNewExtraMonto] = useState("");
  const [editingExtraId, setEditingExtraId] = useState<string | null>(null);
  const [editExtraConcepto, setEditExtraConcepto] = useState("");
  const [editExtraPct, setEditExtraPct] = useState("");
  const [editExtraMonto, setEditExtraMonto] = useState("");
  const [extraFocusField, setExtraFocusField] =
    useState<ExtraFocusField>("concepto");
  const [extraFocusKey, setExtraFocusKey] = useState(0);
  const [draftState, setDraftState] = useState<InlineDraft | null>(null);
  const [editingState, setEditingState] = useState<{
    mes: MesPool;
    field: EditingField;
  } | null>(null);
  const [editingInput, setEditingInput] = useState("");
  const snapshotRef = useRef<InlineDraft | null>(null);
  const committedViaKeyRef = useRef(false);
  const [selectAllOnFocus, setSelectAllOnFocus] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const resetTriggerRef = useRef<HTMLButtonElement>(null);
  const resetPopoverRef = useRef<HTMLDivElement>(null);
  const [resetPos, setResetPos] = useState({
    top: 0,
    left: 0,
    openUpward: false,
  });

  const getCssZoom = () => {
    if (typeof window === "undefined") return 1;
    return (
      parseFloat(window.getComputedStyle(document.documentElement).zoom || "1") ||
      1
    );
  };

  useLayoutEffect(() => {
    if (!confirmResetOpen || typeof window === "undefined") return;
    const popover = resetPopoverRef.current;
    if (!popover) return;

    const zoom = getCssZoom();
    const popRect = popover.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const pad = 12;

    let deltaLeft = 0;
    if (popRect.right > vw - pad) {
      deltaLeft = (vw - pad - popRect.right) / zoom;
    } else if (popRect.left < pad) {
      deltaLeft = (pad - popRect.left) / zoom;
    }
    if (popRect.left + deltaLeft * zoom < pad) {
      deltaLeft = (pad - popRect.left) / zoom;
    }

    let deltaTop = 0;
    if (popRect.bottom > vh - pad) {
      deltaTop = (vh - pad - popRect.bottom) / zoom;
    } else if (popRect.top < pad) {
      deltaTop = (pad - popRect.top) / zoom;
    }
    if (popRect.top + deltaTop * zoom < pad) {
      deltaTop = (pad - popRect.top) / zoom;
    }

    if (Math.abs(deltaLeft) > 0.5 || Math.abs(deltaTop) > 0.5) {
      setResetPos((prev) => ({
        ...prev,
        left: prev.left + deltaLeft,
        top: prev.top + deltaTop,
      }));
    }
  }, [confirmResetOpen]);

  useEffect(() => {
    if (!confirmResetOpen) return;

    const handleMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        resetPopoverRef.current?.contains(target) ||
        resetTriggerRef.current?.contains(target)
      ) {
        return;
      }
      setConfirmResetOpen(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setConfirmResetOpen(false);
      }
    };

    const handleScrollOrResize = () => {
      setConfirmResetOpen(false);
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
  }, [confirmResetOpen]);

  const activeDraft =
    draftState && draftState.mes === resumen.mes ? draftState : null;
  const editingField =
    editingState && editingState.mes === resumen.mes
      ? editingState.field
      : null;

  const effectiveFacturado = activeDraft
    ? activeDraft.facturadoTotal
    : resumen.facturadoTotal;
  const effectiveCobrado = activeDraft
    ? activeDraft.cobradoNeto
    : resumen.cobradoNeto;
  const effectiveComPct = activeDraft
    ? activeDraft.comercializadoraPct
    : deducciones.comercializadoraMantenimiento;
  const effectiveFidPct = activeDraft
    ? activeDraft.fiduciarioPct
    : deducciones.fiduciario;
  const effectiveServPct = activeDraft
    ? activeDraft.serviciosPct
    : deducciones.prestadoraServiciosSeguros;
  const effectiveGastosExtra = activeDraft
    ? activeDraft.gastosExtraordinarios
    : resumen.gastosExtraordinarios;

  const activeBaseAmount = effectiveCobrado;
  const comAmount = Math.round(activeBaseAmount * (effectiveComPct / 100));
  const fidAmount = Math.round(activeBaseAmount * (effectiveFidPct / 100));
  const servAmount = Math.round(activeBaseAmount * (effectiveServPct / 100));
  const gastosFijos = resumen.gastosFijos;
  const extraordinariosDisplay = Math.max(0, effectiveGastosExtra - gastosFijos);
  const deduccionesSubtotalLive = comAmount + fidAmount + servAmount;
  const netoLive =
    activeBaseAmount - (deduccionesSubtotalLive + extraordinariosDisplay);
  const isNetoPositivo = netoLive >= 0;
  const pendienteACobrar = Math.max(0, effectiveFacturado - effectiveCobrado);
  const hasAnyValue =
    effectiveFacturado > 0 ||
    effectiveCobrado > 0 ||
    effectiveComPct > 0 ||
    effectiveFidPct > 0 ||
    effectiveServPct > 0 ||
    effectiveGastosExtra > 0;

  const deduccionesSubtotalPct =
    activeBaseAmount > 0
      ? (deduccionesSubtotalLive / activeBaseAmount) * 100
      : effectiveComPct + effectiveFidPct + effectiveServPct;

  const rawPctEgresos: Array<Omit<EgresoPctItem, "percent">> = [
    {
      key: "comercializadora",
      label: "Comercializadora y Mant.",
      amount: comAmount,
      pctField: "comPct",
      amtField: "comAmt",
    },
    {
      key: "fiduciario",
      label: "Fiduciario",
      amount: fidAmount,
      pctField: "fidPct",
      amtField: "fidAmt",
    },
    {
      key: "servicios",
      label: "Servicios y Seguros",
      amount: servAmount,
      pctField: "servPct",
      amtField: "servAmt",
    },
  ];

  const pctEgresos: EgresoPctItem[] = rawPctEgresos.map((item) => {
    const fallbackPct =
      item.key === "comercializadora"
        ? effectiveComPct
        : item.key === "fiduciario"
          ? effectiveFidPct
          : effectiveServPct;
    return {
      ...item,
      percent:
        activeBaseAmount > 0
          ? (item.amount / activeBaseAmount) * 100
          : fallbackPct,
    };
  });

  const extraordinariosPercent =
    activeBaseAmount > 0 ? (extraordinariosDisplay / activeBaseAmount) * 100 : 0;

  const categoriasDisponibles = categoriasGasto.filter(
    (c) => c !== "Alicuotas del Pool",
  );
  const extraordinariosItems = gastosExtraMes.filter(
    (g) => getAlicuotaKey(g) === null && (g.frecuencia ?? "Unico") === "Unico",
  );

  const netoPctExact =
    activeBaseAmount > 0 ? (netoLive / activeBaseAmount) * 100 : 0;

  const startEditing = (field: EditingField) => {
    snapshotRef.current = {
      mes: resumen.mes,
      facturadoTotal: effectiveFacturado,
      cobradoNeto: effectiveCobrado,
      comercializadoraPct: effectiveComPct,
      fiduciarioPct: effectiveFidPct,
      serviciosPct: effectiveServPct,
      gastosExtraordinarios: effectiveGastosExtra,
    };

    let initialText = "";
    switch (field) {
      case "facturado":
        initialText = String(Math.max(0, Math.round(effectiveFacturado)));
        break;
      case "cobrado":
        initialText = String(Math.max(0, Math.round(effectiveCobrado)));
        break;
      case "totalDeducciones":
        initialText = String(Math.max(0, Math.round(deduccionesSubtotalLive)));
        break;
      case "comPct":
        initialText = effectiveComPct.toFixed(1);
        break;
      case "comAmt":
        initialText = String(Math.max(0, Math.round(comAmount)));
        break;
      case "fidPct":
        initialText = effectiveFidPct.toFixed(1);
        break;
      case "fidAmt":
        initialText = String(Math.max(0, Math.round(fidAmount)));
        break;
      case "servPct":
        initialText = effectiveServPct.toFixed(1);
        break;
      case "servAmt":
        initialText = String(Math.max(0, Math.round(servAmount)));
        break;
      case "gastos":
        initialText = String(Math.max(0, Math.round(extraordinariosDisplay)));
        break;
    }

    setEditingInput(initialText);
    setEditingState({ mes: resumen.mes, field });
  };

  const handleInputChange = (field: EditingField, raw: string) => {
    const isPctField =
      field === "comPct" || field === "fidPct" || field === "servPct";

    const base: InlineDraft = activeDraft ?? {
      mes: resumen.mes,
      facturadoTotal: resumen.facturadoTotal,
      cobradoNeto: resumen.cobradoNeto,
      comercializadoraPct: deducciones.comercializadoraMantenimiento,
      fiduciarioPct: deducciones.fiduciario,
      serviciosPct: deducciones.prestadoraServiciosSeguros,
      gastosExtraordinarios: resumen.gastosExtraordinarios,
    };

    const next: InlineDraft = { ...base };

    if (isPctField) {
      const cleaned = sanitizeDecimal(raw);
      const parsed = parsePctInput(cleaned);
      if (parsed === null) {
        setEditingInput(cleaned);
        return;
      }
      const clamped = Math.max(0, Math.min(100, parsed));
      setEditingInput(parsed > 100 ? "100" : cleaned);

      if (field === "comPct") next.comercializadoraPct = clamped;
      if (field === "fidPct") next.fiduciarioPct = clamped;
      if (field === "servPct") next.serviciosPct = clamped;
      setDraftState(next);
      return;
    }

    const cleaned = sanitizeDigits(raw);
    setEditingInput(cleaned);
    const parsed = cleaned === "" ? 0 : Number(cleaned);
    if (!Number.isFinite(parsed)) return;

    switch (field) {
      case "facturado":
        next.facturadoTotal = Math.max(0, Math.round(parsed));
        break;
      case "cobrado":
        next.cobradoNeto = Math.max(0, Math.round(parsed));
        break;
      case "totalDeducciones": {
        const targetPctTotal = Math.max(0, Math.round(parsed));
        if (targetPctTotal <= 0) {
          next.comercializadoraPct = 0;
          next.fiduciarioPct = 0;
          next.serviciosPct = 0;
          break;
        }

        const refDraft =
          snapshotRef.current && snapshotRef.current.mes === resumen.mes
            ? snapshotRef.current
            : base;
        const refBase = refDraft.cobradoNeto;
        const refComAmt = Math.round(
          refBase * (refDraft.comercializadoraPct / 100),
        );
        const refFidAmt = Math.round(refBase * (refDraft.fiduciarioPct / 100));
        const refServAmt = Math.round(refBase * (refDraft.serviciosPct / 100));
        const pctSum = refComAmt + refFidAmt + refServAmt;

        if (refBase > 0 && pctSum > 0) {
          const ratio = targetPctTotal / pctSum;
          const amounts = [
            Math.round(refComAmt * ratio),
            Math.round(refFidAmt * ratio),
            Math.round(refServAmt * ratio),
          ];
          const diff = targetPctTotal - (amounts[0] + amounts[1] + amounts[2]);
          if (diff !== 0) {
            const refAmts = [refComAmt, refFidAmt, refServAmt];
            let largestIdx = 0;
            for (let i = 1; i < refAmts.length; i += 1) {
              if (refAmts[i] > refAmts[largestIdx]) {
                largestIdx = i;
              }
            }
            amounts[largestIdx] = Math.max(0, amounts[largestIdx] + diff);
          }
          next.comercializadoraPct = Math.max(
            0,
            Math.min(100, (amounts[0] / refBase) * 100),
          );
          next.fiduciarioPct = Math.max(
            0,
            Math.min(100, (amounts[1] / refBase) * 100),
          );
          next.serviciosPct = Math.max(
            0,
            Math.min(100, (amounts[2] / refBase) * 100),
          );
        }
        break;
      }
      case "comAmt": {
        const currentBase = base.cobradoNeto;
        if (currentBase <= 0) return;
        const clampedAmt = Math.max(0, Math.round(parsed));
        next.comercializadoraPct = Math.max(
          0,
          Math.min(100, (clampedAmt / currentBase) * 100),
        );
        break;
      }
      case "fidAmt": {
        const currentBase = base.cobradoNeto;
        if (currentBase <= 0) return;
        const clampedAmt = Math.max(0, Math.round(parsed));
        next.fiduciarioPct = Math.max(
          0,
          Math.min(100, (clampedAmt / currentBase) * 100),
        );
        break;
      }
      case "servAmt": {
        const currentBase = base.cobradoNeto;
        if (currentBase <= 0) return;
        const clampedAmt = Math.max(0, Math.round(parsed));
        next.serviciosPct = Math.max(
          0,
          Math.min(100, (clampedAmt / currentBase) * 100),
        );
        break;
      }
      case "gastos":
        next.gastosExtraordinarios =
          gastosFijos + Math.max(0, Math.round(parsed));
        break;
    }

    setDraftState(next);
  };

  const handleAmountInputFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    if (selectAllOnFocus || e.currentTarget.value === "0") {
      e.currentTarget.select();
    }
    if (selectAllOnFocus) {
      setSelectAllOnFocus(false);
    }
  };

  type ImporteTarget =
    | {
        kind: "field";
        field: "facturado" | "cobrado" | "comAmt" | "fidAmt" | "servAmt";
      }
    | { kind: "extra"; id: string }
    | { kind: "extra-new" };

  const importeTargets: ImporteTarget[] = [
    { kind: "field", field: "facturado" },
    { kind: "field", field: "cobrado" },
    ...(activeBaseAmount > 0
      ? ([
          { kind: "field", field: "comAmt" },
          { kind: "field", field: "fidAmt" },
          { kind: "field", field: "servAmt" },
        ] as ImporteTarget[])
      : []),
    ...extraordinariosItems.map(
      (item): ImporteTarget => ({ kind: "extra", id: item.id }),
    ),
    ...(showAddExtraForm ? ([{ kind: "extra-new" }] as ImporteTarget[]) : []),
  ];

  const activateImporteTarget = (target: ImporteTarget) => {
    if (target.kind === "field") {
      setSelectAllOnFocus(true);
      startEditing(target.field);
      return;
    }
    if (target.kind === "extra") {
      const item = extraordinariosItems.find((g) => g.id === target.id);
      if (item) {
        setEditingState(null);
        startEditingExtraInline(item, "monto");
      }
      return;
    }
    setEditingState(null);
    setEditingExtraId(null);
    setExtraFocusField("monto");
    setExtraFocusKey((k) => k + 1);
  };

  const navigateImporteTarget = (
    currentIdx: number,
    direction: "next" | "prev",
  ) => {
    const nextIdx = direction === "next" ? currentIdx + 1 : currentIdx - 1;
    if (nextIdx < 0 || nextIdx >= importeTargets.length) {
      setEditingState(null);
      return;
    }
    activateImporteTarget(importeTargets[nextIdx]);
  };

  const handleExtraTabNavigate = (
    current: { kind: "extra"; id: string } | { kind: "extra-new" },
    canSave: boolean,
    onCommit: () => void,
    onDiscard: () => void,
    direction: "next" | "prev",
  ) => {
    const currentIdx = importeTargets.findIndex((t) =>
      current.kind === "extra"
        ? t.kind === "extra" && t.id === current.id
        : t.kind === "extra-new",
    );
    if (canSave) {
      onCommit();
    } else {
      onDiscard();
    }
    if (currentIdx === -1) return;
    const nextIdx = direction === "next" ? currentIdx + 1 : currentIdx - 1;
    if (nextIdx < 0 || nextIdx >= importeTargets.length) {
      return;
    }
    activateImporteTarget(importeTargets[nextIdx]);
  };

  useEffect(() => {
    committedViaKeyRef.current = false;
  }, [editingField]);

  const commitInlineDraft = (draftToSave?: InlineDraft | null) => {
    const target = draftToSave ?? activeDraft;
    if (!target || target.mes !== resumen.mes) return;
    const changed =
      Math.round(target.facturadoTotal) !== resumen.facturadoTotal ||
      Math.round(target.cobradoNeto) !== resumen.cobradoNeto ||
      Math.abs(
        target.comercializadoraPct - deducciones.comercializadoraMantenimiento,
      ) > 0.001 ||
      Math.abs(target.fiduciarioPct - deducciones.fiduciario) > 0.001 ||
      Math.abs(
        target.serviciosPct - deducciones.prestadoraServiciosSeguros,
      ) > 0.001 ||
      Math.round(target.gastosExtraordinarios) !==
        resumen.gastosExtraordinarios;
    if (changed) {
      onGuardarInline?.({
        mes: resumen.mes,
        facturadoTotal: Math.max(0, Math.round(target.facturadoTotal)),
        cobradoNeto: Math.max(0, Math.round(target.cobradoNeto)),
        comercializadoraMantenimiento: target.comercializadoraPct,
        fiduciario: target.fiduciarioPct,
        prestadoraServiciosSeguros: target.serviciosPct,
        gastosExtraordinarios: Math.max(
          0,
          Math.round(target.gastosExtraordinarios),
        ),
      });
    }
    setDraftState(null);
  };

  const handleFieldBlur = (field: EditingField) => {
    if (committedViaKeyRef.current) {
      committedViaKeyRef.current = false;
      return;
    }
    commitInlineDraft();
    setEditingState((prev) => (prev?.field === field ? null : prev));
  };

  const handleInputKeyDown = (
    field: EditingField,
    e: React.KeyboardEvent<HTMLInputElement>,
  ) => {
    if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key.length === 1) {
      const isPctField =
        field === "comPct" || field === "fidPct" || field === "servPct";
      if (isPctField) {
        if (!/[\d.,]/.test(e.key)) {
          e.preventDefault();
          return;
        }
      } else if (!/\d/.test(e.key)) {
        e.preventDefault();
        return;
      }
    }

    if (e.key === "Tab") {
      const currentIdx = importeTargets.findIndex(
        (t) => t.kind === "field" && t.field === field,
      );
      if (currentIdx !== -1) {
        e.preventDefault();
        committedViaKeyRef.current = true;
        commitInlineDraft();
        navigateImporteTarget(currentIdx, e.shiftKey ? "prev" : "next");
        return;
      }
    }

    if (e.key === "Enter") {
      e.preventDefault();
      committedViaKeyRef.current = true;
      commitInlineDraft();
      setEditingState(null);
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      committedViaKeyRef.current = true;
      const snap = snapshotRef.current;
      if (snap && snap.mes === resumen.mes) {
        setDraftState((prev) => {
          const current = prev && prev.mes === resumen.mes ? prev : snap;
          const restored: InlineDraft = { ...current };
          if (field === "facturado") {
            restored.facturadoTotal = snap.facturadoTotal;
          }
          if (field === "cobrado") restored.cobradoNeto = snap.cobradoNeto;
          if (field === "totalDeducciones") {
            restored.comercializadoraPct = snap.comercializadoraPct;
            restored.fiduciarioPct = snap.fiduciarioPct;
            restored.serviciosPct = snap.serviciosPct;
            restored.gastosExtraordinarios = snap.gastosExtraordinarios;
          }
          if (field === "comPct" || field === "comAmt") {
            restored.comercializadoraPct = snap.comercializadoraPct;
          }
          if (field === "fidPct" || field === "fidAmt") {
            restored.fiduciarioPct = snap.fiduciarioPct;
          }
          if (field === "servPct" || field === "servAmt") {
            restored.serviciosPct = snap.serviciosPct;
          }
          if (field === "gastos") {
            restored.gastosExtraordinarios = snap.gastosExtraordinarios;
          }
          return restored;
        });
      }
      setEditingState(null);
    }
  };

  const buildBaseDraft = (): InlineDraft =>
    activeDraft ?? {
      mes: resumen.mes,
      facturadoTotal: resumen.facturadoTotal,
      cobradoNeto: resumen.cobradoNeto,
      comercializadoraPct: deducciones.comercializadoraMantenimiento,
      fiduciarioPct: deducciones.fiduciario,
      serviciosPct: deducciones.prestadoraServiciosSeguros,
      gastosExtraordinarios: resumen.gastosExtraordinarios,
    };

  const handleResetAll = () => {
    setEditingState(null);
    commitInlineDraft({
      mes: resumen.mes,
      facturadoTotal: 0,
      cobradoNeto: 0,
      comercializadoraPct: deducciones.comercializadoraMantenimiento,
      fiduciarioPct: deducciones.fiduciario,
      serviciosPct: deducciones.prestadoraServiciosSeguros,
      gastosExtraordinarios: 0,
    });
  };

  const handleResetFacturado = () => {
    setEditingState(null);
    commitInlineDraft({
      ...buildBaseDraft(),
      facturadoTotal: 0,
    });
  };

  const handleResetCobrado = () => {
    setEditingState(null);
    commitInlineDraft({
      ...buildBaseDraft(),
      cobradoNeto: 0,
    });
  };

  const handleResetTotalDeducciones = () => {
    setEditingState(null);
    commitInlineDraft({
      ...buildBaseDraft(),
      comercializadoraPct: 0,
      fiduciarioPct: 0,
      serviciosPct: 0,
    });
  };

  const handleResetPctItem = (key: EgresoPctKey) => {
    setEditingState(null);
    const next = { ...buildBaseDraft() };
    if (key === "comercializadora") next.comercializadoraPct = 0;
    if (key === "fiduciario") next.fiduciarioPct = 0;
    if (key === "servicios") next.serviciosPct = 0;
    commitInlineDraft(next);
  };

  const handleResetGastosExtra = () => {
    setEditingState(null);
    commitInlineDraft({
      ...buildBaseDraft(),
      gastosExtraordinarios: gastosFijos,
    });
  };

  const handleExtraPctChange = (
    raw: string,
    setPct: (v: string) => void,
    setMonto: (v: string) => void,
  ) => {
    const cleaned = sanitizeDecimal(raw);
    setPct(cleaned);
    if (cleaned === "") {
      setMonto("");
      return;
    }
    const parsedPct = parsePctInput(cleaned);
    if (parsedPct === null) return;
    const computedMonto = Math.max(
      0,
      Math.round((parsedPct / 100) * activeBaseAmount),
    );
    setMonto(String(computedMonto));
  };

  const handleExtraMontoChange = (
    raw: string,
    setMonto: (v: string) => void,
    setPct: (v: string) => void,
  ) => {
    const cleaned = sanitizeDigits(raw);
    setMonto(cleaned);
    if (cleaned === "") {
      setPct("");
      return;
    }
    const parsedMonto = Number(cleaned);
    if (!Number.isFinite(parsedMonto)) return;
    const computedPct =
      activeBaseAmount > 0 ? (parsedMonto / activeBaseAmount) * 100 : 0;
    setPct(computedPct.toFixed(1));
  };

  const handleAgregarExtraInline = (keepOpen = false) => {
    const concepto = newExtraConcepto.trim();
    const parsedMonto = Number(sanitizeDigits(newExtraMonto));
    if (!concepto || !Number.isFinite(parsedMonto) || parsedMonto <= 0) return;

    agregarGastoExtra({
      mes: selectedMes,
      fecha: new Date().toISOString().slice(0, 10),
      concepto,
      categoria: categoriasDisponibles[0] || "Mantenimiento Edilicio",
      depto: "Pool Completo",
      monto: Math.round(parsedMonto),
      comprobante: "Carga inline Resumen",
      responsable: "Administración",
      frecuencia: "Unico",
      modalidad: "Fijo",
    });

    setNewExtraConcepto("");
    setNewExtraPct("");
    setNewExtraMonto("");
    setShowAddExtraForm(keepOpen);
    setDraftState(null);
  };

  const startEditingExtraInline = (
    item: {
      id: string;
      concepto: string;
      monto: number;
    },
    field: ExtraFocusField = "concepto",
  ) => {
    setShowAddExtraForm(false);
    setEditingExtraId(item.id);
    setExtraFocusField(field);
    setExtraFocusKey((k) => k + 1);
    setEditExtraConcepto(item.concepto);
    const roundedMonto = Math.max(0, Math.round(item.monto));
    setEditExtraMonto(String(roundedMonto));
    const initialPct =
      activeBaseAmount > 0 ? (roundedMonto / activeBaseAmount) * 100 : 0;
    setEditExtraPct(initialPct.toFixed(1));
  };

  const handleEditarExtraInline = () => {
    if (!editingExtraId) return;
    const concepto = editExtraConcepto.trim();
    const parsedMonto = Number(sanitizeDigits(editExtraMonto));
    if (!concepto || !Number.isFinite(parsedMonto) || parsedMonto <= 0) return;

    editarGastoExtra(editingExtraId, {
      concepto,
      monto: Math.round(parsedMonto),
    });

    setEditingExtraId(null);
    setEditExtraConcepto("");
    setEditExtraPct("");
    setEditExtraMonto("");
    setDraftState(null);
  };

  const canSaveNewExtra =
    Boolean(newExtraConcepto.trim()) &&
    Number(sanitizeDigits(newExtraMonto)) > 0;
  const cancelNewExtra = () => {
    setShowAddExtraForm(false);
    setNewExtraConcepto("");
    setNewExtraPct("");
    setNewExtraMonto("");
  };

  return (
    <div className={embedded ? "relative h-full" : "relative"}>
      <section
        className={
          embedded
            ? "flex h-full flex-col justify-between overflow-hidden bg-white"
            : "flex h-full flex-col justify-between overflow-hidden rounded-xl border border-[#e4e7ec] bg-white"
        }
      >
        <div className="border-b border-[#e4e7ec] px-4 pt-5 pb-3">
          <div className="flex min-h-9 items-center justify-between gap-2">
            <h2 className="font-heading text-base font-semibold tracking-tight text-[#101828]">
              Resumen
            </h2>
            <div className="flex items-center gap-1.5">
              {hasAnyValue && (
                <button
                  ref={resetTriggerRef}
                  type="button"
                  onClick={() => {
                    const rect =
                      resetTriggerRef.current?.getBoundingClientRect();
                    if (rect && typeof window !== "undefined") {
                      const zoom = getCssZoom();
                      const popoverWidth = 236;
                      const estimatedHeight = 96;
                      const gap = 6;
                      const margin = 12 / zoom;
                      const vw = window.innerWidth / zoom;
                      const vh = window.innerHeight / zoom;

                      const triggerTop = rect.top / zoom;
                      const triggerBottom = rect.bottom / zoom;
                      const triggerRight = rect.right / zoom;

                      const spaceBelow = vh - triggerBottom - margin;
                      const spaceAbove = triggerTop - margin;
                      const openUpward =
                        spaceBelow < estimatedHeight + gap &&
                        spaceAbove > spaceBelow;

                      const rawTop = openUpward
                        ? triggerTop - gap
                        : triggerBottom + gap;
                      const top = openUpward
                        ? Math.min(
                            vh - margin,
                            Math.max(margin + estimatedHeight, rawTop)
                          )
                        : Math.max(
                            margin,
                            Math.min(vh - margin - estimatedHeight, rawTop)
                          );

                      const rawLeft = triggerRight - popoverWidth;
                      const maxLeft = Math.max(
                        margin,
                        vw - popoverWidth - margin
                      );
                      const left = Math.min(Math.max(margin, rawLeft), maxLeft);

                      setResetPos({ top, left, openUpward });
                    }
                    setConfirmResetOpen((prev) => !prev);
                  }}
                  title="Resetear valores del mes a 0"
                  aria-label="Resetear valores del mes a 0"
                  className="rounded-md p-1 text-[#98a2b3] transition-colors hover:bg-[#f2f4f7] hover:text-[#475467]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="min-w-0 flex-1 overflow-x-auto">
          <table className="w-full table-fixed text-left text-sm">
            <colgroup>
              <col className="w-auto" />
              <col className="w-[58px]" />
              <col className="w-[116px] sm:w-[124px]" />
            </colgroup>
          <thead className="border-b border-[#eaecf0] bg-transparent text-xs font-medium text-[#667085]">
            <tr>
              <th className="pl-4 pr-1.5 py-2.5 text-left">Concepto</th>
              <th className="px-1.5 py-2.5 text-right whitespace-nowrap">%</th>
              <th className="py-2.5 pl-1.5 pr-4 text-right whitespace-nowrap">
                Importe
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-[#eaecf0]">
            <tr className="group bg-white transition-colors hover:bg-[#f9fafb]">
              <td className="pl-4 pr-1.5 py-2.5">
                <p className="break-words whitespace-normal font-medium text-[#475467]">
                  Ingreso facturado
                </p>
              </td>
              <td className="px-1.5 py-2.5 text-right text-xs tabular-nums whitespace-nowrap text-[#98a2b3]">
                —
              </td>
              <td className="relative py-2.5 pl-1.5 pr-4 text-right font-medium tabular-nums whitespace-nowrap text-[#465fff]">
                {editingField === "facturado" ? (
                  <span className="inline-flex items-baseline justify-end">
                    <span>+ $</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      autoFocus
                      value={editingInput}
                      onFocus={handleAmountInputFocus}
                      onChange={(e) =>
                        handleInputChange("facturado", e.target.value)
                      }
                      onKeyDown={(e) => handleInputKeyDown("facturado", e)}
                      onBlur={() => handleFieldBlur("facturado")}
                      aria-label="Editar ingreso facturado"
                      className="[field-sizing:content] min-w-[1ch] leading-5 align-baseline border-0 bg-transparent p-0 m-0 text-right font-medium text-[#465fff] outline-none ring-0 focus:border-0 focus:outline-none focus:ring-0 tabular-nums"
                    />
                  </span>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => startEditing("facturado")}
                      className="inline cursor-text border-0 bg-transparent p-0 m-0 leading-5 align-baseline text-right font-medium text-[#465fff] tabular-nums transition-opacity hover:opacity-80 focus:outline-none"
                    >
                      + ${effectiveFacturado.toLocaleString("es-AR")}
                    </button>
                    {effectiveFacturado > 0 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleResetFacturado();
                        }}
                        title="Resetear a 0"
                        aria-label="Resetear ingreso facturado a 0"
                        className="absolute right-0.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-[#98a2b3] opacity-0 transition-opacity hover:text-[#344054] focus:opacity-100 group-hover:opacity-100"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </>
                )}
              </td>
            </tr>

            <tr className="group bg-white transition-colors hover:bg-[#f9fafb]">
              <td className="pl-4 pr-1.5 py-2.5">
                <p className="break-words whitespace-normal font-medium text-[#101828]">
                  Ingreso percibido
                </p>
              </td>
              <td className="px-1.5 py-2.5 text-right text-xs tabular-nums whitespace-nowrap text-[#667085]">
                100.0%
              </td>
              <td className="relative py-2.5 pl-1.5 pr-4 text-right font-medium tabular-nums whitespace-nowrap text-[#465fff]">
                {editingField === "cobrado" ? (
                  <span className="inline-flex items-baseline justify-end">
                    <span>+ $</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      autoFocus
                      value={editingInput}
                      onFocus={handleAmountInputFocus}
                      onChange={(e) =>
                        handleInputChange("cobrado", e.target.value)
                      }
                      onKeyDown={(e) => handleInputKeyDown("cobrado", e)}
                      onBlur={() => handleFieldBlur("cobrado")}
                      aria-label="Editar ingreso percibido"
                      className="[field-sizing:content] min-w-[1ch] leading-5 align-baseline border-0 bg-transparent p-0 m-0 text-right font-medium text-[#465fff] outline-none ring-0 focus:border-0 focus:outline-none focus:ring-0 tabular-nums"
                    />
                  </span>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => startEditing("cobrado")}
                      className="inline cursor-text border-0 bg-transparent p-0 m-0 leading-5 align-baseline text-right font-medium text-[#465fff] tabular-nums transition-opacity hover:opacity-80 focus:outline-none"
                    >
                      + ${effectiveCobrado.toLocaleString("es-AR")}
                    </button>
                    {effectiveCobrado > 0 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleResetCobrado();
                        }}
                        title="Resetear a 0"
                        aria-label="Resetear ingreso percibido a 0"
                        className="absolute right-0.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-[#98a2b3] opacity-0 transition-opacity hover:text-[#344054] focus:opacity-100 group-hover:opacity-100"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </>
                )}
              </td>
            </tr>

            <tr className="group bg-white transition-colors hover:bg-[#f9fafb]">
              <td className="pl-4 pr-1.5 py-2.5">
                <p className="break-words whitespace-normal font-medium text-[#101828]">
                  Gastos y deducciones
                </p>
              </td>
              <td className="px-1.5 py-2.5 text-right text-xs font-medium tabular-nums whitespace-nowrap text-[#667085]">
                {deduccionesSubtotalPct.toFixed(1)}%
              </td>
              <td className="relative py-2.5 pl-1.5 pr-4 text-right font-medium tabular-nums whitespace-nowrap text-[#475467]">
                {editingField === "totalDeducciones" ? (
                  <span className="inline-flex items-baseline justify-end">
                    <span>- $</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      autoFocus
                      value={editingInput}
                      onFocus={(e) => {
                        if (e.currentTarget.value === "0") {
                          e.currentTarget.select();
                        }
                      }}
                      onChange={(e) =>
                        handleInputChange("totalDeducciones", e.target.value)
                      }
                      onKeyDown={(e) =>
                        handleInputKeyDown("totalDeducciones", e)
                      }
                      onBlur={() => handleFieldBlur("totalDeducciones")}
                      aria-label="Editar total de gastos y deducciones"
                      className="[field-sizing:content] min-w-[1ch] leading-5 align-baseline border-0 bg-transparent p-0 m-0 text-right font-medium text-[#475467] outline-none ring-0 focus:border-0 focus:outline-none focus:ring-0 tabular-nums"
                    />
                  </span>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => startEditing("totalDeducciones")}
                      className="inline cursor-text border-0 bg-transparent p-0 m-0 leading-5 align-baseline text-right font-medium text-[#475467] tabular-nums transition-opacity hover:opacity-80 focus:outline-none"
                    >
                      - ${deduccionesSubtotalLive.toLocaleString("es-AR")}
                    </button>
                    {comAmount + fidAmount + servAmount > 0 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleResetTotalDeducciones();
                        }}
                        title="Resetear a 0"
                        aria-label="Resetear valor a 0"
                        className="absolute right-0.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-[#98a2b3] opacity-0 transition-opacity hover:text-[#344054] focus:opacity-100 group-hover:opacity-100"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </>
                )}
              </td>
            </tr>

            <EgresoPctRows
              items={pctEgresos}
              canEditAmount={activeBaseAmount > 0}
              baseLabel="Ingreso percibido"
              editingField={editingField}
              editingInput={editingInput}
              onStartEditing={startEditing}
              onInputChange={handleInputChange}
              onInputKeyDown={handleInputKeyDown}
              onInputBlur={handleFieldBlur}
              onInputFocus={handleAmountInputFocus}
              onResetItem={handleResetPctItem}
            />

            <tr className="group bg-white transition-colors hover:bg-[#f9fafb]">
              <td className="pl-4 pr-1.5 py-2.5">
                <p className="break-words whitespace-normal font-medium text-[#101828]">
                  Gastos extraordinarios
                </p>
              </td>
              <td className="px-1.5 py-2.5 text-right text-xs font-medium tabular-nums whitespace-nowrap text-[#667085]">
                {extraordinariosPercent.toFixed(1)}%
              </td>
              <td className="relative py-2.5 pl-1.5 pr-4 text-right font-medium tabular-nums whitespace-nowrap text-[#475467]">
                {editingField === "gastos" ? (
                  <span
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-baseline justify-end"
                  >
                    <span>- $</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      autoFocus
                      value={editingInput}
                      onFocus={(e) => {
                        if (e.currentTarget.value === "0") {
                          e.currentTarget.select();
                        }
                      }}
                      onChange={(e) =>
                        handleInputChange("gastos", e.target.value)
                      }
                      onKeyDown={(e) => handleInputKeyDown("gastos", e)}
                      onBlur={() => handleFieldBlur("gastos")}
                      aria-label="Editar importe de Gastos extraordinarios"
                      className="[field-sizing:content] min-w-[1ch] leading-5 align-baseline border-0 bg-transparent p-0 m-0 text-right font-medium text-[#475467] outline-none ring-0 focus:border-0 focus:outline-none focus:ring-0 tabular-nums"
                    />
                  </span>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        startEditing("gastos");
                      }}
                      className="inline cursor-text border-0 bg-transparent p-0 m-0 leading-5 align-baseline text-right font-medium text-[#475467] tabular-nums transition-opacity hover:opacity-80 focus:outline-none"
                    >
                      - ${extraordinariosDisplay.toLocaleString("es-AR")}
                    </button>
                    {extraordinariosDisplay > 0 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleResetGastosExtra();
                        }}
                        title="Resetear a 0"
                        aria-label="Resetear valor a 0"
                        className="absolute right-0.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-[#98a2b3] opacity-0 transition-opacity hover:text-[#344054] focus:opacity-100 group-hover:opacity-100"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </>
                )}
              </td>
            </tr>

            {extraordinariosItems.map((item) => {
              const itemPercent =
                activeBaseAmount > 0
                  ? (item.monto / activeBaseAmount) * 100
                  : 0;

              if (editingExtraId === item.id) {
                const canSaveEdit =
                  Boolean(editExtraConcepto.trim()) &&
                  Number(sanitizeDigits(editExtraMonto)) > 0;
                const cancelEdit = () => {
                  setEditingExtraId(null);
                  setEditExtraConcepto("");
                  setEditExtraPct("");
                  setEditExtraMonto("");
                };
                return (
                  <GastoExtraInlineRow
                    key={item.id}
                    concepto={editExtraConcepto}
                    pct={editExtraPct}
                    monto={editExtraMonto}
                    focusField={extraFocusField}
                    focusKey={extraFocusKey}
                    canSave={canSaveEdit}
                    onConceptoChange={setEditExtraConcepto}
                    onPctChange={(raw) =>
                      handleExtraPctChange(
                        raw,
                        setEditExtraPct,
                        setEditExtraMonto,
                      )
                    }
                    onMontoChange={(raw) =>
                      handleExtraMontoChange(
                        raw,
                        setEditExtraMonto,
                        setEditExtraPct,
                      )
                    }
                    onSave={handleEditarExtraInline}
                    onCancel={cancelEdit}
                    onTabNavigate={(dir) =>
                      handleExtraTabNavigate(
                        { kind: "extra", id: item.id },
                        canSaveEdit,
                        handleEditarExtraInline,
                        cancelEdit,
                        dir,
                      )
                    }
                  />
                );
              }

              return (
                <tr
                  key={item.id}
                  onClick={() => startEditingExtraInline(item, "concepto")}
                  className="group cursor-pointer bg-white transition-colors hover:bg-[#f9fafb]"
                >
                  <td className="py-2 pr-1.5 pl-7">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <p
                        className="min-w-0 break-words whitespace-normal text-xs font-normal leading-4 text-[#667085]"
                        title={
                          item.categoria
                            ? `${item.concepto} · ${item.categoria}`
                            : item.concepto
                        }
                      >
                        {item.concepto}
                      </p>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          startEditingExtraInline(item, "concepto");
                        }}
                        title="Editar gasto"
                        aria-label={`Editar ${item.concepto}`}
                        className="shrink-0 rounded p-0.5 text-[#98a2b3] opacity-0 transition-opacity hover:text-[#465fff] focus:opacity-100 group-hover:opacity-100"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                    </div>
                  </td>
                  <td
                    onClick={(e) => {
                      e.stopPropagation();
                      startEditingExtraInline(item, "pct");
                    }}
                    className="px-1.5 py-2 text-right text-[11px] tabular-nums whitespace-nowrap text-[#667085]"
                  >
                    <span>{itemPercent.toFixed(1)}%</span>
                  </td>
                  <td
                    onClick={(e) => {
                      e.stopPropagation();
                      startEditingExtraInline(item, "monto");
                    }}
                    className="relative py-2 pl-1.5 pr-4 text-right text-xs font-medium tabular-nums whitespace-nowrap text-[#667085]"
                  >
                    - ${item.monto.toLocaleString("es-AR")}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        eliminarGastoExtra(item.id);
                        setDraftState(null);
                      }}
                      title="Eliminar gasto"
                      aria-label={`Eliminar ${item.concepto}`}
                      className="absolute right-0.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-[#98a2b3] opacity-0 transition-opacity hover:text-[#b42318] focus:opacity-100 group-hover:opacity-100"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </td>
                </tr>
              );
            })}

            {showAddExtraForm && (
              <GastoExtraInlineRow
                concepto={newExtraConcepto}
                pct={newExtraPct}
                monto={newExtraMonto}
                focusField={extraFocusField}
                focusKey={extraFocusKey}
                canSave={canSaveNewExtra}
                onConceptoChange={setNewExtraConcepto}
                onPctChange={(raw) =>
                  handleExtraPctChange(raw, setNewExtraPct, setNewExtraMonto)
                }
                onMontoChange={(raw) =>
                  handleExtraMontoChange(raw, setNewExtraMonto, setNewExtraPct)
                }
                onSave={() => handleAgregarExtraInline(false)}
                onCancel={cancelNewExtra}
                onTabNavigate={(dir) =>
                  handleExtraTabNavigate(
                    { kind: "extra-new" },
                    canSaveNewExtra,
                    () => handleAgregarExtraInline(false),
                    cancelNewExtra,
                    dir,
                  )
                }
              />
            )}

            <tr className="bg-white">
              <td colSpan={3} className="py-2 pr-4 pl-7">
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (showAddExtraForm) {
                      const canSaveCurrent =
                        Boolean(newExtraConcepto.trim()) &&
                        Number(sanitizeDigits(newExtraMonto)) > 0;
                      if (canSaveCurrent) {
                        handleAgregarExtraInline(true);
                      }
                      setExtraFocusField("concepto");
                      setExtraFocusKey((k) => k + 1);
                      return;
                    }
                    setEditingExtraId(null);
                    setNewExtraConcepto("");
                    setNewExtraPct("");
                    setNewExtraMonto("");
                    setExtraFocusField("concepto");
                    setExtraFocusKey((k) => k + 1);
                    setShowAddExtraForm(true);
                  }}
                  className="inline-flex items-center gap-1 text-xs text-[#98a2b3] opacity-75 transition-all hover:text-[#465fff] hover:opacity-100"
                >
                  <Plus className="h-3 w-3" />
                  <span>Agregar gasto extraordinario</span>
                </button>
              </td>
            </tr>
          </tbody>
          </table>
        </div>

        <div className="mt-auto min-w-0 overflow-x-auto border-t border-[#e4e7ec] bg-transparent">
          <table className="w-full table-fixed text-left text-sm">
            <colgroup>
              <col className="w-auto" />
              <col className="w-[58px]" />
              <col className="w-[116px] sm:w-[124px]" />
            </colgroup>
            <tbody>
              <tr>
                <td className="pl-4 pr-1.5 py-3.5">
                  <p className="break-words whitespace-normal font-semibold text-[#101828]">
                    Neto distribuible
                  </p>
                </td>
                <td
                  className={`px-1.5 py-3.5 text-right text-xs font-medium tabular-nums whitespace-nowrap ${
                    isNetoPositivo ? "text-emerald-600" : "text-rose-600"
                  }`}
                >
                  {netoPctExact.toFixed(1)}%
                </td>
                <td
                  className={`py-3.5 pl-1.5 pr-4 text-right text-base font-semibold tabular-nums whitespace-nowrap ${
                    isNetoPositivo ? "text-emerald-600" : "text-rose-600"
                  }`}
                >
                  {netoLive < 0 ? "-" : ""}$
                  {Math.abs(netoLive).toLocaleString("es-AR")}
                </td>
              </tr>
              <tr className="border-t border-dashed border-[#e4e7ec]">
                <td className="pl-4 pr-1.5 py-2.5">
                  <p className="break-words whitespace-normal text-xs font-normal text-[#667085]">
                    Pendiente a cobrar
                  </p>
                </td>
                <td className="px-1.5 py-2.5 text-right text-xs tabular-nums whitespace-nowrap text-[#667085]">
                  —
                </td>
                <td
                  className={`py-2.5 pl-1.5 pr-4 text-right text-xs font-medium tabular-nums whitespace-nowrap ${
                    pendienteACobrar > 0 ? "text-[#b54708]" : "text-[#667085]"
                  }`}
                >
                  ${pendienteACobrar.toLocaleString("es-AR")}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {confirmResetOpen &&
        createPortal(
          <div
            ref={resetPopoverRef}
            style={{
              top: resetPos.top,
              left: resetPos.left,
              transform: resetPos.openUpward ? "translateY(-100%)" : undefined,
            }}
            className="fixed z-50 w-[236px] rounded-xl border border-[#e4e7ec] bg-white p-3 shadow-theme-lg"
          >
            <p className="text-xs leading-relaxed text-[#344054]">
              ¿Estás seguro que querés resetear los valores?
            </p>
            <div className="mt-2.5 flex items-center justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="rounded-lg px-2.5 py-1 text-xs font-medium text-[#667085] hover:bg-[#f2f4f7]"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  handleResetAll();
                  setConfirmResetOpen(false);
                }}
                className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-rose-700"
              >
                Resetear
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
