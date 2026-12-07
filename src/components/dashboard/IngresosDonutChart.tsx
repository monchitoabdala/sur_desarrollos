"use client";

import React, { useRef, useState } from "react";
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
}

type EditingField =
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
  cobradoNeto: number;
  comercializadoraPct: number;
  fiduciarioPct: number;
  serviciosPct: number;
  gastosExtraordinarios: number;
}

interface EgresoPctItem {
  key: EgresoPctKey;
  label: string;
  sublabel: string;
  amount: number;
  percent: number;
  pctField: EditingField;
  amtField: EditingField;
}

function formatPctLabel(pct: number): string {
  return Number(pct.toFixed(2)).toString();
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
            className="group bg-[#f9fafb]/40 transition-colors hover:bg-[#f9fafb]/80"
          >
            <td className="py-2.5 pr-5 pl-9">
              <div className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#98a2b3]" />
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#344054]">
                    {item.label}
                  </p>
                  <p className="text-[11px] text-[#98a2b3]">{item.sublabel}</p>
                </div>
              </div>
            </td>
            <td className="px-5 py-2.5 text-right text-[11px] tabular-nums text-[#667085]">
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
            <td className="relative py-2.5 pl-5 pr-9 text-right text-xs font-medium tabular-nums whitespace-nowrap text-[#667085]">
              {!canEditAmount ? (
                <span
                  title="Primero cargá un monto en Ingresos cobrados o editá el %"
                  className="inline leading-4 align-baseline text-right text-xs font-medium text-[#667085] tabular-nums"
                >
                  - $0
                </span>
              ) : isEditingAmt ? (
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
                      onInputChange(item.amtField, e.target.value)
                    }
                    onKeyDown={(e) => onInputKeyDown(item.amtField, e)}
                    onBlur={onInputBlur}
                    aria-label={`Editar importe de ${item.label}`}
                    className="[field-sizing:content] min-w-[1ch] leading-4 align-baseline border-0 bg-transparent p-0 m-0 text-right text-xs font-medium text-[#667085] outline-none ring-0 focus:border-0 focus:outline-none focus:ring-0 tabular-nums"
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
}: IngresosDonutChartProps) {
  const [draftState, setDraftState] = useState<InlineDraft | null>(null);
  const [editingState, setEditingState] = useState<{
    mes: MesPool;
    field: EditingField;
  } | null>(null);
  const [editingInput, setEditingInput] = useState("");
  const snapshotRef = useRef<InlineDraft | null>(null);

  const activeDraft =
    draftState && draftState.mes === resumen.mes ? draftState : null;
  const editingField =
    editingState && editingState.mes === resumen.mes
      ? editingState.field
      : null;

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

  const comAmount = Math.round(effectiveCobrado * (effectiveComPct / 100));
  const fidAmount = Math.round(effectiveCobrado * (effectiveFidPct / 100));
  const servAmount = Math.round(effectiveCobrado * (effectiveServPct / 100));
  const totalDeduccionesLive =
    comAmount + fidAmount + servAmount + effectiveGastosExtra;
  const totalDistribuibleLive = effectiveCobrado - totalDeduccionesLive;
  const isNetoPositivo = totalDistribuibleLive >= 0;
  const hasAnyValue =
    effectiveCobrado > 0 ||
    effectiveComPct > 0 ||
    effectiveFidPct > 0 ||
    effectiveServPct > 0 ||
    effectiveGastosExtra > 0;

  const isDirty =
    activeDraft !== null &&
    (Math.round(activeDraft.cobradoNeto) !== resumen.cobradoNeto ||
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
    effectiveCobrado > 0 ? (totalDeduccionesLive / effectiveCobrado) * 100 : 0;

  const rawPctEgresos: Array<Omit<EgresoPctItem, "percent">> = [
    {
      key: "comercializadora",
      label: `Comercializadora y Mant. (${formatPctLabel(effectiveComPct)}%)`,
      sublabel: "Sobre percibido",
      amount: comAmount,
      pctField: "comPct",
      amtField: "comAmt",
    },
    {
      key: "fiduciario",
      label: `Fiduciario (${formatPctLabel(effectiveFidPct)}%)`,
      sublabel: "Sobre percibido",
      amount: fidAmount,
      pctField: "fidPct",
      amtField: "fidAmt",
    },
    {
      key: "servicios",
      label: `Servicios y Seguros (${formatPctLabel(effectiveServPct)}%)`,
      sublabel: "Sobre percibido",
      amount: servAmount,
      pctField: "servPct",
      amtField: "servAmt",
    },
  ];

  const pctEgresos: EgresoPctItem[] = rawPctEgresos.map((item) => ({
    ...item,
    percent:
      effectiveCobrado > 0 ? (item.amount / effectiveCobrado) * 100 : 0,
  }));

  const gastosExtraPercent =
    effectiveCobrado > 0 ? (effectiveGastosExtra / effectiveCobrado) * 100 : 0;

  const netoPctExact =
    effectiveCobrado > 0
      ? (totalDistribuibleLive / effectiveCobrado) * 100
      : 0;

  const startEditing = (field: EditingField) => {
    snapshotRef.current = {
      mes: resumen.mes,
      cobradoNeto: effectiveCobrado,
      comercializadoraPct: effectiveComPct,
      fiduciarioPct: effectiveFidPct,
      serviciosPct: effectiveServPct,
      gastosExtraordinarios: effectiveGastosExtra,
    };

    let initialText = "";
    switch (field) {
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
        const refCobrado = refDraft.cobradoNeto;
        const refComAmt = Math.round(
          refCobrado * (refDraft.comercializadoraPct / 100),
        );
        const refFidAmt = Math.round(
          refCobrado * (refDraft.fiduciarioPct / 100),
        );
        const refServAmt = Math.round(
          refCobrado * (refDraft.serviciosPct / 100),
        );
        const pctSum = refComAmt + refFidAmt + refServAmt;

        if (targetTotal >= pctSum) {
          next.comercializadoraPct = refDraft.comercializadoraPct;
          next.fiduciarioPct = refDraft.fiduciarioPct;
          next.serviciosPct = refDraft.serviciosPct;
          next.gastosExtraordinarios = Math.round(targetTotal - pctSum);
        } else if (refCobrado > 0 && pctSum > 0) {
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
            Math.min(100, (amounts[0] / refCobrado) * 100),
          );
          next.fiduciarioPct = Math.max(
            0,
            Math.min(100, (amounts[1] / refCobrado) * 100),
          );
          next.serviciosPct = Math.max(
            0,
            Math.min(100, (amounts[2] / refCobrado) * 100),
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
        if (base.cobradoNeto <= 0) return;
        const clampedAmt = Math.max(0, Math.round(parsed));
        next.comercializadoraPct = Math.max(
          0,
          Math.min(100, (clampedAmt / base.cobradoNeto) * 100),
        );
        break;
      }
      case "fidAmt": {
        if (base.cobradoNeto <= 0) return;
        const clampedAmt = Math.max(0, Math.round(parsed));
        next.fiduciarioPct = Math.max(
          0,
          Math.min(100, (clampedAmt / base.cobradoNeto) * 100),
        );
        break;
      }
      case "servAmt": {
        if (base.cobradoNeto <= 0) return;
        const clampedAmt = Math.max(0, Math.round(parsed));
        next.serviciosPct = Math.max(
          0,
          Math.min(100, (clampedAmt / base.cobradoNeto) * 100),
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
      cobradoNeto: 0,
      comercializadoraPct: 0,
      fiduciarioPct: 0,
      serviciosPct: 0,
      gastosExtraordinarios: 0,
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

  return (
    <div className="relative">
      <section className="overflow-hidden rounded-xl border border-[#e4e7ec] bg-white">
      <div className="flex items-center justify-between border-b border-[#e4e7ec] px-5 py-3.5">
        <h2 className="font-heading text-base font-medium text-[#101828]">
          Ingresos vs Deducciones
        </h2>
        {hasAnyValue && (
          <button
            type="button"
            onClick={handleResetAll}
            title="Resetear valores del mes a 0"
            aria-label="Resetear valores del mes a 0"
            className="rounded-md p-1 text-[#98a2b3] transition-colors hover:bg-[#f2f4f7] hover:text-[#475467]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[#e4e7ec] bg-[#f9fafb] text-xs font-medium text-[#667085]">
            <tr>
              <th className="px-5 py-3 text-left">Concepto</th>
              <th className="px-5 py-3 text-right whitespace-nowrap">
                % Percibido
              </th>
              <th className="py-3 pl-5 pr-9 text-right whitespace-nowrap">
                Importe
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-[#e4e7ec]">
            <tr className="group transition-colors hover:bg-[#f9fafb]/80">
              <td className="px-5 py-3.5">
                <div className="flex items-center gap-2.5">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-[#465fff]" />
                  <div className="min-w-0">
                    <p className="font-medium text-[#101828]">
                      Ingresos cobrados
                    </p>
                    <p className="text-xs text-[#667085]">Cobrado del mes</p>
                  </div>
                </div>
              </td>
              <td className="px-5 py-3.5 text-right text-xs tabular-nums text-[#667085]">
                100.0%
              </td>
              <td className="relative py-3.5 pl-5 pr-9 text-right font-medium tabular-nums whitespace-nowrap text-[#465fff]">
                {editingField === "cobrado" ? (
                  <span className="inline-flex items-baseline justify-end">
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
                        handleInputChange("cobrado", e.target.value)
                      }
                      onKeyDown={(e) => handleInputKeyDown("cobrado", e)}
                      onBlur={() => setEditingState(null)}
                      aria-label="Editar ingresos cobrados"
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

            <tr className="group transition-colors hover:bg-[#f9fafb]/80">
              <td className="px-5 py-3.5">
                <div className="flex items-center gap-2.5">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-[#667085]" />
                  <div className="min-w-0">
                    <p className="font-medium text-[#101828]">
                      Gastos y deducciones
                    </p>
                    <p className="text-xs text-[#667085]">
                      {pctEgresos.length + 1} conceptos
                    </p>
                  </div>
                </div>
              </td>
              <td className="px-5 py-3.5 text-right text-xs font-medium tabular-nums text-[#667085]">
                {totalGastosPct.toFixed(1)}%
              </td>
              <td className="relative py-3.5 pl-5 pr-9 text-right font-medium tabular-nums whitespace-nowrap text-[#475467]">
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
              canEditAmount={effectiveCobrado > 0}
              editingField={editingField}
              editingInput={editingInput}
              onStartEditing={startEditing}
              onInputChange={handleInputChange}
              onInputKeyDown={handleInputKeyDown}
              onInputBlur={() => setEditingState(null)}
              onResetItem={handleResetPctItem}
            />

            <tr className="group bg-[#f9fafb]/40 transition-colors hover:bg-[#f9fafb]/80">
              <td className="py-2.5 pr-5 pl-9">
                <div className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#98a2b3]" />
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#344054]">
                      Gastos Fijos / Extraordinarios
                    </p>
                    <p className="text-[11px] text-[#98a2b3]">
                      Comprobantes del mes
                    </p>
                  </div>
                </div>
              </td>
              <td className="px-5 py-2.5 text-right text-[11px] tabular-nums text-[#667085]">
                <span>{gastosExtraPercent.toFixed(1)}%</span>
              </td>
              <td className="relative py-2.5 pl-5 pr-9 text-right text-xs font-medium tabular-nums whitespace-nowrap text-[#667085]">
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
                      onBlur={() => setEditingState(null)}
                      aria-label="Editar importe de Gastos Fijos / Extraordinarios"
                      className="[field-sizing:content] min-w-[1ch] leading-4 align-baseline border-0 bg-transparent p-0 m-0 text-right text-xs font-medium text-[#667085] outline-none ring-0 focus:border-0 focus:outline-none focus:ring-0 tabular-nums"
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

          <tfoot className="border-t border-[#e4e7ec] bg-[#f9fafb]">
            <tr>
              <td className="px-5 py-3.5">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                      isNetoPositivo ? "bg-[#12b76a]" : "bg-[#f04438]"
                    }`}
                  />
                  <div className="min-w-0">
                    <p className="font-semibold text-[#101828]">
                      Neto distribuible
                    </p>
                    <p className="text-xs text-[#667085]">Pool Inversores</p>
                  </div>
                </div>
              </td>
              <td
                className={`px-5 py-3.5 text-right text-xs font-medium tabular-nums ${
                  isNetoPositivo ? "text-emerald-700" : "text-rose-700"
                }`}
              >
                {netoPctExact.toFixed(1)}%
              </td>
              <td
                className={`py-3.5 pl-5 pr-9 text-right text-base font-semibold tabular-nums whitespace-nowrap ${
                  isNetoPositivo ? "text-emerald-700" : "text-rose-700"
                }`}
              >
                {totalDistribuibleLive < 0 ? "-" : ""}$
                {Math.abs(totalDistribuibleLive).toLocaleString("es-AR")}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
      </section>

      <PendingChangesPopup
        visible={isDirty}
        onDiscard={handleDescartar}
        onSave={handleGuardar}
      />
    </div>
  );
}
