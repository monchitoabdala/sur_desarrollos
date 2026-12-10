"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import {
  GuardarResumenInlineInput,
  ResumenPoolMes,
} from "@/context/SurDataContext";
import { ConfiguracionDeducciones, MesPool } from "@/data/sur-mock";
import { PendingChangesPopup } from "@/components/ui";

interface IngresosDonutChartProps {
  resumen: ResumenPoolMes;
  deducciones: ConfiguracionDeducciones;
  onGuardarInline?: (input: GuardarResumenInlineInput) => void;
  embedded?: boolean;
}

type BaseMode = "facturado" | "percibido";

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
  onInputBlur: () => void;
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
            <td className="py-2 pr-4 pl-7">
              <p className="text-xs font-normal text-[#667085]">
                {item.label}
              </p>
            </td>
            <td className="px-4 py-2 text-right text-[11px] tabular-nums text-[#667085]">
              {isEditingPct ? (
                <span
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex items-baseline justify-end rounded-md border border-[#e4e7ec] bg-white px-1.5 py-0.5"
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
                    onBlur={onInputBlur}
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
            <td className="relative py-2 pl-4 pr-8 text-right text-xs font-medium tabular-nums whitespace-nowrap text-[#667085]">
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
                  className="inline-flex items-baseline justify-end rounded-md border border-[#e4e7ec] bg-white px-1.5 py-0.5 text-[#344054]"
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
                      onInputChange(item.amtField, e.target.value)
                    }
                    onKeyDown={(e) => onInputKeyDown(item.amtField, e)}
                    onBlur={onInputBlur}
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
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-0.5 text-[#98a2b3] opacity-0 transition-opacity hover:text-[#344054] focus:opacity-100 group-hover:opacity-100"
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

export function IngresosDonutChart({
  resumen,
  deducciones,
  onGuardarInline,
  embedded = false,
}: IngresosDonutChartProps) {
  const [baseMode, setBaseMode] = useState<BaseMode>("percibido");
  const [draftState, setDraftState] = useState<InlineDraft | null>(null);
  const [editingState, setEditingState] = useState<{
    mes: MesPool;
    field: EditingField;
  } | null>(null);
  const [editingInput, setEditingInput] = useState("");
  const snapshotRef = useRef<InlineDraft | null>(null);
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

  const activeBaseAmount =
    baseMode === "facturado" ? effectiveFacturado : effectiveCobrado;
  const comAmount = Math.round(activeBaseAmount * (effectiveComPct / 100));
  const fidAmount = Math.round(activeBaseAmount * (effectiveFidPct / 100));
  const servAmount = Math.round(activeBaseAmount * (effectiveServPct / 100));
  const totalDeduccionesLive =
    comAmount + fidAmount + servAmount + effectiveGastosExtra;
  const netoLive = activeBaseAmount - totalDeduccionesLive;
  const isNetoPositivo = netoLive >= 0;
  const hasAnyValue =
    effectiveFacturado > 0 ||
    effectiveCobrado > 0 ||
    effectiveComPct > 0 ||
    effectiveFidPct > 0 ||
    effectiveServPct > 0 ||
    effectiveGastosExtra > 0;

  const isDirty =
    activeDraft !== null &&
    (Math.round(activeDraft.facturadoTotal) !== resumen.facturadoTotal ||
      Math.round(activeDraft.cobradoNeto) !== resumen.cobradoNeto ||
      Math.abs(
        activeDraft.comercializadoraPct -
          deducciones.comercializadoraMantenimiento,
      ) > 0.001 ||
      Math.abs(activeDraft.fiduciarioPct - deducciones.fiduciario) > 0.001 ||
      Math.abs(
        activeDraft.serviciosPct - deducciones.prestadoraServiciosSeguros,
      ) > 0.001 ||
      Math.round(activeDraft.gastosExtraordinarios) !==
        resumen.gastosExtraordinarios);

  const totalGastosPct =
    activeBaseAmount > 0 ? (totalDeduccionesLive / activeBaseAmount) * 100 : 0;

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

  const pctEgresos: EgresoPctItem[] = rawPctEgresos.map((item) => ({
    ...item,
    percent: activeBaseAmount > 0 ? (item.amount / activeBaseAmount) * 100 : 0,
  }));

  const gastosExtraPercent =
    activeBaseAmount > 0 ? (effectiveGastosExtra / activeBaseAmount) * 100 : 0;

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
        initialText = String(Math.max(0, Math.round(totalDeduccionesLive)));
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
        initialText = String(Math.max(0, Math.round(effectiveGastosExtra)));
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
        const targetTotal = Math.max(0, Math.round(parsed));
        if (targetTotal <= 0) {
          next.comercializadoraPct = 0;
          next.fiduciarioPct = 0;
          next.serviciosPct = 0;
          next.gastosExtraordinarios = 0;
          break;
        }

        const refDraft =
          snapshotRef.current && snapshotRef.current.mes === resumen.mes
            ? snapshotRef.current
            : base;
        const refBase =
          baseMode === "facturado"
            ? refDraft.facturadoTotal
            : refDraft.cobradoNeto;
        const refComAmt = Math.round(
          refBase * (refDraft.comercializadoraPct / 100),
        );
        const refFidAmt = Math.round(refBase * (refDraft.fiduciarioPct / 100));
        const refServAmt = Math.round(refBase * (refDraft.serviciosPct / 100));
        const pctSum = refComAmt + refFidAmt + refServAmt;

        if (targetTotal >= pctSum) {
          next.comercializadoraPct = refDraft.comercializadoraPct;
          next.fiduciarioPct = refDraft.fiduciarioPct;
          next.serviciosPct = refDraft.serviciosPct;
          next.gastosExtraordinarios = Math.round(targetTotal - pctSum);
        } else if (refBase > 0 && pctSum > 0) {
          const ratio = targetTotal / pctSum;
          const amounts = [
            Math.round(refComAmt * ratio),
            Math.round(refFidAmt * ratio),
            Math.round(refServAmt * ratio),
          ];
          const diff = targetTotal - (amounts[0] + amounts[1] + amounts[2]);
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
          next.gastosExtraordinarios = 0;
        } else {
          next.comercializadoraPct = 0;
          next.fiduciarioPct = 0;
          next.serviciosPct = 0;
          next.gastosExtraordinarios = targetTotal;
        }
        break;
      }
      case "comAmt": {
        const currentBase =
          baseMode === "facturado" ? base.facturadoTotal : base.cobradoNeto;
        if (currentBase <= 0) return;
        const clampedAmt = Math.max(0, Math.round(parsed));
        next.comercializadoraPct = Math.max(
          0,
          Math.min(100, (clampedAmt / currentBase) * 100),
        );
        break;
      }
      case "fidAmt": {
        const currentBase =
          baseMode === "facturado" ? base.facturadoTotal : base.cobradoNeto;
        if (currentBase <= 0) return;
        const clampedAmt = Math.max(0, Math.round(parsed));
        next.fiduciarioPct = Math.max(
          0,
          Math.min(100, (clampedAmt / currentBase) * 100),
        );
        break;
      }
      case "servAmt": {
        const currentBase =
          baseMode === "facturado" ? base.facturadoTotal : base.cobradoNeto;
        if (currentBase <= 0) return;
        const clampedAmt = Math.max(0, Math.round(parsed));
        next.serviciosPct = Math.max(
          0,
          Math.min(100, (clampedAmt / currentBase) * 100),
        );
        break;
      }
      case "gastos":
        next.gastosExtraordinarios = Math.max(0, Math.round(parsed));
        break;
    }

    setDraftState(next);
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

    if (e.key === "Enter") {
      e.preventDefault();
      setEditingState(null);
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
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

  const handleGuardar = () => {
    if (!isDirty) return;
    onGuardarInline?.({
      mes: resumen.mes,
      facturadoTotal: Math.max(0, Math.round(effectiveFacturado)),
      cobradoNeto: Math.max(0, Math.round(effectiveCobrado)),
      comercializadoraMantenimiento: effectiveComPct,
      fiduciario: effectiveFidPct,
      prestadoraServiciosSeguros: effectiveServPct,
      gastosExtraordinarios: Math.max(0, Math.round(effectiveGastosExtra)),
    });
    setEditingState(null);
    setDraftState(null);
  };

  const handleDescartar = () => {
    setEditingState(null);
    setDraftState(null);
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
    setDraftState({
      mes: resumen.mes,
      facturadoTotal: 0,
      cobradoNeto: 0,
      comercializadoraPct: 0,
      fiduciarioPct: 0,
      serviciosPct: 0,
      gastosExtraordinarios: 0,
    });
  };

  const handleResetFacturado = () => {
    setEditingState(null);
    setDraftState({
      ...buildBaseDraft(),
      facturadoTotal: 0,
    });
  };

  const handleResetCobrado = () => {
    setEditingState(null);
    setDraftState({
      ...buildBaseDraft(),
      cobradoNeto: 0,
    });
  };

  const handleResetTotalDeducciones = () => {
    setEditingState(null);
    setDraftState({
      ...buildBaseDraft(),
      comercializadoraPct: 0,
      fiduciarioPct: 0,
      serviciosPct: 0,
      gastosExtraordinarios: 0,
    });
  };

  const handleResetPctItem = (key: EgresoPctKey) => {
    setEditingState(null);
    const next = { ...buildBaseDraft() };
    if (key === "comercializadora") next.comercializadoraPct = 0;
    if (key === "fiduciario") next.fiduciarioPct = 0;
    if (key === "servicios") next.serviciosPct = 0;
    setDraftState(next);
  };

  const handleResetGastosExtra = () => {
    setEditingState(null);
    setDraftState({
      ...buildBaseDraft(),
      gastosExtraordinarios: 0,
    });
  };

  const handleBaseModeChange = (mode: BaseMode) => {
    if (mode === baseMode) return;
    setEditingState(null);
    setBaseMode(mode);
  };

  const primaryField: EditingField =
    baseMode === "facturado" ? "facturado" : "cobrado";
  const primaryTitle =
    baseMode === "facturado" ? "Total facturado" : "Ingreso percibido";
  const primaryAmount =
    baseMode === "facturado" ? effectiveFacturado : effectiveCobrado;
  const handleResetPrimary =
    baseMode === "facturado" ? handleResetFacturado : handleResetCobrado;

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
              <div
                role="tablist"
                aria-label="Base de cálculo"
                className="inline-flex items-center rounded-lg border border-[#e4e7ec] bg-[#f9fafb] p-0.5"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={baseMode === "percibido"}
                  onClick={() => handleBaseModeChange("percibido")}
                  className={
                    baseMode === "percibido"
                      ? "rounded-md bg-white px-3 py-1 text-xs font-medium text-[#101828] shadow-xs"
                      : "rounded-md px-3 py-1 text-xs font-medium text-[#667085] transition-colors hover:text-[#101828]"
                  }
                >
                  Percibido
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={baseMode === "facturado"}
                  onClick={() => handleBaseModeChange("facturado")}
                  className={
                    baseMode === "facturado"
                      ? "rounded-md bg-white px-3 py-1 text-xs font-medium text-[#101828] shadow-xs"
                      : "rounded-md px-3 py-1 text-xs font-medium text-[#667085] transition-colors hover:text-[#101828]"
                  }
                >
                  Facturado
                </button>
              </div>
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

        <div className="flex-1 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <colgroup>
              <col />
              <col className="w-20" />
              <col className="w-36" />
            </colgroup>
          <thead className="border-b border-[#eaecf0] bg-transparent text-xs font-medium text-[#667085]">
            <tr>
              <th className="px-4 py-2.5 text-left">Concepto</th>
              <th className="px-4 py-2.5 text-right whitespace-nowrap">%</th>
              <th className="py-2.5 pl-4 pr-8 text-right whitespace-nowrap">
                Importe
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-[#eaecf0]">
            <tr className="group bg-white transition-colors hover:bg-[#f9fafb]">
              <td className="px-4 py-2.5">
                <p className="font-medium text-[#101828]">{primaryTitle}</p>
              </td>
              <td className="px-4 py-2.5 text-right text-xs tabular-nums text-[#667085]">
                100.0%
              </td>
              <td className="relative py-2.5 pl-4 pr-8 text-right font-medium tabular-nums whitespace-nowrap text-[#465fff]">
                {editingField === primaryField ? (
                  <span className="inline-flex items-baseline justify-end rounded-md border border-[#e4e7ec] bg-white px-1.5 py-0.5">
                    <span>+ $</span>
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
                        handleInputChange(primaryField, e.target.value)
                      }
                      onKeyDown={(e) => handleInputKeyDown(primaryField, e)}
                      onBlur={() => setEditingState(null)}
                      aria-label={`Editar ${primaryTitle.toLowerCase()}`}
                      className="[field-sizing:content] min-w-[1ch] leading-5 align-baseline border-0 bg-transparent p-0 m-0 text-right font-medium text-[#465fff] outline-none ring-0 focus:border-0 focus:outline-none focus:ring-0 tabular-nums"
                    />
                  </span>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => startEditing(primaryField)}
                      className="inline cursor-text border-0 bg-transparent p-0 m-0 leading-5 align-baseline text-right font-medium text-[#465fff] tabular-nums transition-opacity hover:opacity-80 focus:outline-none"
                    >
                      + ${primaryAmount.toLocaleString("es-AR")}
                    </button>
                    {primaryAmount > 0 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleResetPrimary();
                        }}
                        title="Resetear a 0"
                        aria-label="Resetear valor a 0"
                        className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-0.5 text-[#98a2b3] opacity-0 transition-opacity hover:text-[#344054] focus:opacity-100 group-hover:opacity-100"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </>
                )}
              </td>
            </tr>

            <tr className="group bg-white transition-colors hover:bg-[#f9fafb]">
              <td className="px-4 py-2.5">
                <p className="font-medium text-[#101828]">
                  Gastos y deducciones
                </p>
              </td>
              <td className="px-4 py-2.5 text-right text-xs font-medium tabular-nums text-[#667085]">
                {totalGastosPct.toFixed(1)}%
              </td>
              <td className="relative py-2.5 pl-4 pr-8 text-right font-medium tabular-nums whitespace-nowrap text-[#475467]">
                {editingField === "totalDeducciones" ? (
                  <span className="inline-flex items-baseline justify-end rounded-md border border-[#e4e7ec] bg-white px-1.5 py-0.5">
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
                      onBlur={() => setEditingState(null)}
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
                      - ${totalDeduccionesLive.toLocaleString("es-AR")}
                    </button>
                    {totalDeduccionesLive > 0 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleResetTotalDeducciones();
                        }}
                        title="Resetear a 0"
                        aria-label="Resetear valor a 0"
                        className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-0.5 text-[#98a2b3] opacity-0 transition-opacity hover:text-[#344054] focus:opacity-100 group-hover:opacity-100"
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
              baseLabel={primaryTitle}
              editingField={editingField}
              editingInput={editingInput}
              onStartEditing={startEditing}
              onInputChange={handleInputChange}
              onInputKeyDown={handleInputKeyDown}
              onInputBlur={() => setEditingState(null)}
              onResetItem={handleResetPctItem}
            />

            <tr className="group bg-white transition-colors hover:bg-[#f9fafb]">
              <td className="py-2 pr-4 pl-7">
                <p className="text-xs font-normal text-[#667085]">
                  Gastos Fijos / Extraordinarios
                </p>
              </td>
              <td className="px-4 py-2 text-right text-[11px] tabular-nums text-[#667085]">
                <span>{gastosExtraPercent.toFixed(1)}%</span>
              </td>
              <td className="relative py-2 pl-4 pr-8 text-right text-xs font-medium tabular-nums whitespace-nowrap text-[#667085]">
                {editingField === "gastos" ? (
                  <span
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-baseline justify-end rounded-md border border-[#e4e7ec] bg-white px-1.5 py-0.5 text-[#344054]"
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
                      onBlur={() => setEditingState(null)}
                      aria-label="Editar importe de Gastos Fijos / Extraordinarios"
                      className="[field-sizing:content] min-w-[1ch] leading-4 align-baseline border-0 bg-transparent p-0 m-0 text-right text-xs font-medium text-[#344054] outline-none ring-0 focus:border-0 focus:outline-none focus:ring-0 tabular-nums"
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
                      className="inline cursor-text border-0 bg-transparent p-0 m-0 leading-4 align-baseline text-right text-xs font-medium text-[#667085] tabular-nums transition-opacity hover:opacity-80 focus:outline-none"
                    >
                      - ${effectiveGastosExtra.toLocaleString("es-AR")}
                    </button>
                    {effectiveGastosExtra > 0 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleResetGastosExtra();
                        }}
                        title="Resetear a 0"
                        aria-label="Resetear valor a 0"
                        className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-0.5 text-[#98a2b3] opacity-0 transition-opacity hover:text-[#344054] focus:opacity-100 group-hover:opacity-100"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </>
                )}
              </td>
            </tr>
          </tbody>
          </table>
        </div>

        <div className="mt-auto overflow-x-auto border-t border-[#e4e7ec] bg-transparent">
          <table className="w-full text-left text-sm">
            <colgroup>
              <col />
              <col className="w-20" />
              <col className="w-36" />
            </colgroup>
            <tbody>
              <tr>
                <td className="px-4 py-3.5">
                  <p className="font-semibold text-[#101828]">
                    {baseMode === "percibido"
                      ? "Neto distribuible"
                      : "Neto proyectado"}
                  </p>
                </td>
                <td
                  className={`px-4 py-3.5 text-right text-xs font-medium tabular-nums whitespace-nowrap ${
                    isNetoPositivo ? "text-emerald-600" : "text-rose-600"
                  }`}
                >
                  {netoPctExact.toFixed(1)}%
                </td>
                <td
                  className={`py-3.5 pl-4 pr-8 text-right text-base font-semibold tabular-nums whitespace-nowrap ${
                    isNetoPositivo ? "text-emerald-600" : "text-rose-600"
                  }`}
                >
                  {netoLive < 0 ? "-" : ""}$
                  {Math.abs(netoLive).toLocaleString("es-AR")}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <PendingChangesPopup
        visible={isDirty}
        onDiscard={handleDescartar}
        onSave={handleGuardar}
      />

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
