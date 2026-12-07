"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  Mail,
  Send,
  User,
  X,
} from "lucide-react";
import {
  ActionButton,
  PendingChangesPopup,
  RowActionsMenu,
  StatusBadge,
} from "@/components/ui";
import {
  InversorLiquidacion,
  MesPool,
  ReservaFactura,
} from "@/data/sur-mock";
import { ResumenPoolMes } from "@/context/SurDataContext";

interface CuentasYAlertasProps {
  reservas: ReservaFactura[];
  reservasMes: ReservaFactura[];
  resumenMes: ResumenPoolMes;
  inversoresLiquidacion: InversorLiquidacion[];
  onMarcarCobrado: (id: string) => void;
  onMarcarMailEnviado?: (mes: MesPool, inversorIds: string[]) => void;
}

type TabKey = "comentarios" | "cuentas" | "alertas";

interface InversorAgrupado {
  key: string;
  id: string;
  inversorIds: string[];
  nombre: string;
  email: string;
  unidades: string[];
  porcentajeTotal: number;
  montoLiquidarTotal: number;
  mailEnviado: boolean;
  fechaMailEnviado: string | null;
}

interface EstadoMailBadgeProps {
  mailEnviado: boolean;
  fechaMailEnviado: string | null;
  email: string;
  periodoLabel: string;
  montoLiquidar: number;
  porcentajeTotal: number;
  onOpenMail: () => void;
}

function formatFechaEs(iso: string | null): string | null {
  if (!iso) return null;
  const parts = iso.split("-");
  if (parts.length !== 3) return iso;
  const [year, month, day] = parts;
  if (!year || !month || !day) return iso;
  return `${day}/${month}/${year}`;
}

function EstadoMailBadge({
  mailEnviado,
  fechaMailEnviado,
  email,
  periodoLabel,
  montoLiquidar,
  porcentajeTotal,
  onOpenMail,
}: EstadoMailBadgeProps) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(
    null
  );

  const cancelClose = () => {
    if (closeTimerRef.current !== null) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      cancelClose();
    };
  }, []);

  const fechaFormateada = formatFechaEs(fechaMailEnviado);
  const tooltipText = mailEnviado
    ? fechaFormateada
      ? `Enviado el ${fechaFormateada}`
      : "Mail enviado"
    : "Pendiente de envío";

  const showTooltip = () => {
    cancelClose();
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    setCoords({
      top: rect.top - 8,
      left: rect.left + rect.width / 2,
    });
  };

  const scheduleHideTooltip = () => {
    cancelClose();
    closeTimerRef.current = setTimeout(() => {
      setCoords(null);
      closeTimerRef.current = null;
    }, 150);
  };

  const hideTooltipImmediate = () => {
    cancelClose();
    setCoords(null);
  };

  return (
    <>
      <button
        type="button"
        ref={triggerRef}
        aria-label={tooltipText}
        onClick={(e) => {
          e.stopPropagation();
          hideTooltipImmediate();
          onOpenMail();
        }}
        onMouseEnter={showTooltip}
        onMouseLeave={scheduleHideTooltip}
        onFocus={showTooltip}
        onBlur={scheduleHideTooltip}
        className={
          mailEnviado
            ? "inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-emerald-600 focus:outline-none"
            : "inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-amber-200 bg-amber-50 text-amber-600 focus:outline-none"
        }
      >
        {mailEnviado ? (
          <CheckCircle2 className="h-3.5 w-3.5" />
        ) : (
          <Clock className="h-3.5 w-3.5" />
        )}
      </button>
      {coords &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="tooltip"
            style={{ top: coords.top - 2, left: coords.left }}
            onMouseEnter={cancelClose}
            onMouseLeave={scheduleHideTooltip}
            onClick={(e) => e.stopPropagation()}
            className="fixed z-50 w-56 -translate-x-1/2 -translate-y-full rounded-xl border border-[#e4e7ec] bg-white p-3 text-left shadow-lg"
          >
            <div className="mb-1.5 flex items-center justify-between border-b border-[#f2f4f7] pb-1.5">
              <span
                className={
                  mailEnviado
                    ? "inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700"
                    : "inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700"
                }
              >
                {mailEnviado ? (
                  <CheckCircle2 className="h-3 w-3" />
                ) : (
                  <Clock className="h-3 w-3" />
                )}
                {mailEnviado ? "Mail enviado" : "Pendiente de envío"}
              </span>
              <span className="text-[10px] text-[#667085]">{periodoLabel}</span>
            </div>
            <div className="space-y-1 text-[11px]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#667085]">Destinatario</span>
                <span className="truncate max-w-[125px] text-[#101828] font-medium">
                  {email}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#667085]">Fecha</span>
                <span className="tabular-nums text-[#101828] font-medium">
                  {fechaFormateada ? fechaFormateada : "Sin envio"}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#667085]">
                  Liquidacion ({porcentajeTotal}%)
                </span>
                <span className="tabular-nums text-[#101828] font-medium">
                  ${montoLiquidar.toLocaleString("es-AR")}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                hideTooltipImmediate();
                onOpenMail();
              }}
              className="mt-2 block w-full border-t border-[#f2f4f7] pt-1.5 text-left text-[10px] font-medium text-[#465fff] hover:underline cursor-pointer"
            >
              Click para ver el mail
            </button>
            <span
              aria-hidden="true"
              className="absolute inset-x-0 -bottom-3 h-3"
            />
            <span
              aria-hidden="true"
              className="absolute -bottom-1 left-1/2 -translate-x-1/2 h-2 w-2 rotate-45 border-r border-b border-[#e4e7ec] bg-white"
            />
          </div>,
          document.body
        )}
    </>
  );
}

const INITIAL_NOTAS_MES: Record<string, string> = {
  "2026-08":
    "La factura A-0001-083 de Vista Energy (Depto 2B) quedo pendiente de acreditacion para el siguiente cierre.",
  "2026-09":
    "Mes cerrado con 100% de transferencias ejecutadas a inversores. Pendiente cobro de Vista Energy (Depto 2A).",
  "2026-10":
    "Se imputo renovacion anual del seguro integral del edificio ($980.000) y blanqueria corporativa 1D.",
  "2026-11":
    "Buen nivel de ocupacion corporativa. Queda pendiente la factura FC-A 0004-00001943 de Vista Energy.",
  "2026-12":
    "Cierre parcial en curso. Se acreditaron los cobros de PAE, Techint e YPF; resta acreditar Chevron (Depto 2A).",
  "2027-01":
    "Inicio de ano con ocupacion estable en unidades 1A y 1B. Pendiente acreditacion de Vista Energy.",
  "2027-02":
    "Se registraron ingresos cobrados de Chevron y PAE. Pendiente liquidacion final de Techint (Depto 2B).",
};

export function CuentasYAlertas({
  reservas,
  reservasMes,
  resumenMes,
  inversoresLiquidacion,
  onMarcarCobrado,
  onMarcarMailEnviado,
}: CuentasYAlertasProps) {
  const [activeTab, setActiveTab] = useState<TabKey>("comentarios");
  const [savedNotas, setSavedNotas] =
    useState<Record<string, string>>(INITIAL_NOTAS_MES);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [previewGrupoKey, setPreviewGrupoKey] = useState<string | null>(null);
  const [bulkSelection, setBulkSelection] = useState<{
    mes: MesPool;
    keys: string[];
  }>({ mes: resumenMes.mes, keys: [] });

  const selectedGroupKeys =
    bulkSelection.mes === resumenMes.mes ? bulkSelection.keys : [];
  const selectedKeySet = new Set(selectedGroupKeys);

  const pendientesMes = reservasMes.filter((r) => r.estado === "Pendiente");
  const todasPendientes = reservas.filter((r) => r.estado === "Pendiente");
  const totalPendienteGlobal = todasPendientes.reduce(
    (acc, r) => acc + r.montoNetoArs,
    0,
  );

  const inversoresAgrupados: InversorAgrupado[] = [];
  const gruposMap = new Map<string, InversorAgrupado>();
  for (const inv of inversoresLiquidacion) {
    const key = inv.email.toLowerCase();
    const existing = gruposMap.get(key);
    if (!existing) {
      const grupo: InversorAgrupado = {
        key,
        id: inv.id,
        inversorIds: [inv.id],
        nombre: inv.nombre,
        email: inv.email,
        unidades: inv.unidad ? [inv.unidad] : [],
        porcentajeTotal: inv.porcentaje,
        montoLiquidarTotal: inv.montoLiquidar,
        mailEnviado: Boolean(inv.mailEnviado),
        fechaMailEnviado: inv.fechaMailEnviado ?? null,
      };
      gruposMap.set(key, grupo);
      inversoresAgrupados.push(grupo);
    } else {
      existing.inversorIds.push(inv.id);
      if (inv.unidad && !existing.unidades.includes(inv.unidad)) {
        existing.unidades.push(inv.unidad);
      }
      existing.porcentajeTotal =
        Math.round((existing.porcentajeTotal + inv.porcentaje) * 100) / 100;
      existing.montoLiquidarTotal += inv.montoLiquidar;
      existing.mailEnviado = existing.mailEnviado && Boolean(inv.mailEnviado);
      if (!existing.fechaMailEnviado && inv.fechaMailEnviado) {
        existing.fechaMailEnviado = inv.fechaMailEnviado;
      }
    }
  }
  const alertasPendientesCount = inversoresAgrupados.filter(
    (g) => !g.mailEnviado,
  ).length;
  const allGroupKeys = inversoresAgrupados.map((g) => g.key);
  const pendingGroupKeys = inversoresAgrupados
    .filter((g) => !g.mailEnviado)
    .map((g) => g.key);
  const allSelected =
    allGroupKeys.length > 0 &&
    selectedGroupKeys.length === allGroupKeys.length;
  const someSelected = selectedGroupKeys.length > 0 && !allSelected;
  const selectedInversorIds = inversoresAgrupados
    .filter((g) => selectedKeySet.has(g.key))
    .flatMap((g) => g.inversorIds);

  const toggleSelectAll = () => {
    setBulkSelection({
      mes: resumenMes.mes,
      keys: allSelected ? [] : allGroupKeys,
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

  const selectPendingOnly = () => {
    setBulkSelection({ mes: resumenMes.mes, keys: pendingGroupKeys });
  };

  const clearSelection = () => {
    setBulkSelection({ mes: resumenMes.mes, keys: [] });
  };

  const handleBulkSend = () => {
    if (selectedInversorIds.length === 0) return;
    onMarcarMailEnviado?.(resumenMes.mes, selectedInversorIds);
    clearSelection();
  };
  const previewGrupo =
    inversoresAgrupados.find((g) => g.key === previewGrupoKey) ?? null;

  const mesKey = resumenMes.mes;
  const savedNota = savedNotas[mesKey] ?? "";
  const currentNota = drafts[mesKey] ?? savedNota;
  const isDirty =
    drafts[mesKey] !== undefined && drafts[mesKey] !== savedNota;
  const hasSavedNota = savedNota.trim().length > 0;

  const handleNotaChange = (value: string) => {
    setDrafts((prev) => ({ ...prev, [mesKey]: value }));
  };

  const handleGuardarNota = () => {
    if (!isDirty) return;
    const nextValue = (drafts[mesKey] ?? savedNota).trim();
    setSavedNotas((prev) => ({ ...prev, [mesKey]: nextValue }));
    setDrafts((prev) => {
      const rest = { ...prev };
      delete rest[mesKey];
      return rest;
    });
  };

  const handleDescartarNota = () => {
    setDrafts((prev) => {
      const rest = { ...prev };
      delete rest[mesKey];
      return rest;
    });
  };

  const tabs: Array<{
    key: TabKey;
    label: string;
    count?: number;
    hasDot?: boolean;
  }> = [
    { key: "comentarios", label: "Comentarios", hasDot: hasSavedNota },
    {
      key: "cuentas",
      label: "Cuentas por cobrar",
      count: pendientesMes.length,
    },
    { key: "alertas", label: "Alertas", count: alertasPendientesCount },
  ];

  return (
    <div className="relative flex flex-col">
      <section className="flex flex-1 flex-col">
      <div
        role="tablist"
        aria-label="Secciones de seguimiento"
        className="flex items-center gap-2 overflow-x-auto border-b border-[#e4e7ec]"
      >
        {tabs.map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-3.5 py-3 text-sm font-medium transition-colors ${
                isActive
                  ? "border-[#465fff] text-[#101828]"
                  : "border-transparent text-[#667085] hover:text-[#344054]"
              }`}
            >
              <span>{tab.label}</span>
              {tab.hasDot && (
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full bg-[#465fff]"
                />
              )}
              {typeof tab.count === "number" && (
                <span
                  className={`rounded-full px-2 py-0.5 text-xs leading-none font-medium tabular-nums ${
                    isActive
                      ? "bg-[#ecf3ff] text-[#465fff]"
                      : "bg-[#f2f4f7] text-[#475467]"
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="flex flex-1 flex-col justify-between pt-4">
        {activeTab === "comentarios" && (
          <div className="flex flex-1 flex-col">
            <textarea
              rows={7}
              value={currentNota}
              onChange={(e) => handleNotaChange(e.target.value)}
              placeholder={`Escribir observaciones de cierre para ${resumenMes.label} (cobros demorados, gastos extraordinarios, aclaraciones para inversores)...`}
              className="flex-1 min-h-[160px] w-full resize-none rounded-xl border border-[#e4e7ec] bg-white p-3.5 text-sm leading-relaxed text-[#101828] placeholder:text-[#98a2b3] focus:border-[#465fff] focus:outline-none"
            />
          </div>
        )}

        {activeTab === "cuentas" && (
          <div className="flex flex-1 flex-col justify-between gap-4">
            <div>
              {pendientesMes.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-xl border border-[#e4e7ec] bg-white px-4 py-8 text-center">
                  <CheckCircle2 className="h-7 w-7 text-emerald-600" />
                  <p className="mt-2 text-sm font-medium text-[#101828]">
                    Sin saldos pendientes en {resumenMes.label}
                  </p>
                  <p className="mt-0.5 text-xs text-[#667085]">
                    Todas las facturas emitidas a operadoras en el periodo
                    fueron cobradas.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {pendientesMes.map((res) => (
                    <div
                      key={res.id}
                      className="flex flex-col gap-3 rounded-xl border border-[#e4e7ec] bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-medium text-[#101828]">
                            {res.empresa}
                          </span>
                          <span className="text-xs text-[#667085]">
                            · Depto {res.depto}
                          </span>
                          <StatusBadge status={res.estado} />
                        </div>
                        <p className="mt-1 text-xs text-[#667085]">
                          {res.codigo} · {res.facturaNro} · Emitida{" "}
                          {res.fechaEmision}
                        </p>
                        {res.moneda === "USD" && (
                          <p className="mt-0.5 text-[11px] text-[#667085]">
                            USD {res.montoOriginal.toLocaleString("es-AR")} · TC
                            ${res.tipoCambio.toLocaleString("es-AR")}
                          </p>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
                        <div className="text-left sm:text-right">
                          <p className="font-heading text-sm font-semibold tabular-nums text-[#101828]">
                            ${res.montoNetoArs.toLocaleString("es-AR")}
                          </p>
                          <p className="text-[11px] text-[#667085]">Neto ARS</p>
                        </div>
                        <ActionButton
                          variant="outline"
                          size="sm"
                          onClick={() => onMarcarCobrado(res.id)}
                        >
                          Marcar Cobrado
                        </ActionButton>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 rounded-xl border border-[#e4e7ec] bg-white px-4 py-3 text-xs">
              <div className="flex items-center gap-2.5 text-[#667085]">
                <span>
                  Total pendiente global ({todasPendientes.length}{" "}
                  {todasPendientes.length === 1 ? "factura" : "facturas"})
                </span>
                <Link
                  href="/facturacion"
                  className="font-medium text-[#465fff] hover:underline"
                >
                  Ver todas
                </Link>
              </div>
              <span className="font-heading text-sm font-semibold tabular-nums text-[#101828]">
                ${totalPendienteGlobal.toLocaleString("es-AR")}
              </span>
            </div>
          </div>
        )}

        {activeTab === "alertas" && (
          <div className="overflow-hidden rounded-xl border border-[#e4e7ec] bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#e4e7ec] bg-[#f9fafb] text-xs font-medium text-[#667085]">
                  <tr>
                    <th className="w-10 px-3 py-2.5">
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
                    <th className="px-4 py-2.5 text-left">Inversor</th>
                    <th className="px-4 py-2.5 text-left">Participacion</th>
                    <th className="px-4 py-2.5 text-center whitespace-nowrap">
                      Estado
                    </th>
                    <th className="w-10 px-2 py-2.5 text-right">
                      <span className="sr-only">Acciones</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e4e7ec]">
                  {inversoresAgrupados.map((g) => (
                    <tr
                      key={g.key}
                      onClick={() => toggleSelectGrupo(g.key)}
                      className={`cursor-pointer transition-colors ${
                        selectedKeySet.has(g.key)
                          ? "bg-[#ecf3ff]/40 hover:bg-[#ecf3ff]/60"
                          : "hover:bg-[#f9fafb]/80"
                      }`}
                    >
                      <td
                        onClick={(e) => e.stopPropagation()}
                        className="w-10 px-3 py-2.5"
                      >
                        <input
                          type="checkbox"
                          checked={selectedKeySet.has(g.key)}
                          onChange={() => toggleSelectGrupo(g.key)}
                          aria-label={`Seleccionar ${g.nombre}`}
                          className="h-4 w-4 cursor-pointer rounded border-[#d0d5dd] accent-[#465fff]"
                        />
                      </td>
                      <td className="px-4 py-2.5">
                        <p className="text-xs font-medium text-[#101828]">
                          {g.nombre}
                        </p>
                        <p className="text-[11px] text-[#667085]">
                          {g.email}
                        </p>
                      </td>
                      <td className="px-4 py-2.5">
                        <p className="text-xs text-[#344054]">
                          {g.unidades.join(", ")}
                        </p>
                        <p className="text-[11px] tabular-nums text-[#98a2b3]">
                          {g.porcentajeTotal}% del pool
                        </p>
                      </td>
                      <td className="px-4 py-2.5 text-center whitespace-nowrap">
                        <EstadoMailBadge
                          mailEnviado={g.mailEnviado}
                          fechaMailEnviado={g.fechaMailEnviado}
                          email={g.email}
                          periodoLabel={resumenMes.label}
                          montoLiquidar={g.montoLiquidarTotal}
                          porcentajeTotal={g.porcentajeTotal}
                          onOpenMail={() => setPreviewGrupoKey(g.key)}
                        />
                      </td>
                      <td
                        onClick={(e) => e.stopPropagation()}
                        className="px-2 py-2.5 text-right"
                      >
                        <RowActionsMenu
                          ariaLabel={`Acciones para ${g.nombre}`}
                          items={[
                            {
                              label: "Ver mail",
                              icon: <Mail className="h-4 w-4" />,
                              onClick: () => setPreviewGrupoKey(g.key),
                            },
                            {
                              label: g.mailEnviado
                                ? "Reenviar mail (demo)"
                                : "Simular envio (demo)",
                              icon: <Send className="h-4 w-4" />,
                              variant: "primary",
                              onClick: () =>
                                onMarcarMailEnviado?.(
                                  resumenMes.mes,
                                  g.inversorIds,
                                ),
                            },
                            {
                              label: "Ver perfil",
                              icon: <User className="h-4 w-4" />,
                              href: `/inversores/${g.id}`,
                            },
                          ]}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </section>

      {previewGrupo && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#101828]/50 p-4"
          onClick={() => setPreviewGrupoKey(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="mail-preview-title"
            className="w-full max-w-lg overflow-hidden rounded-xl border border-[#e4e7ec] bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#e4e7ec] px-5 py-3.5">
              <div className="flex items-center gap-2">
                <h3
                  id="mail-preview-title"
                  className="text-sm font-semibold text-[#101828]"
                >
                  Detalle del mail
                </h3>
                <span className="rounded-full border border-[#e4e7ec] bg-[#f9fafb] px-2 py-0.5 text-[11px] font-medium text-[#667085]">
                  Modo demo
                </span>
              </div>
              <button
                type="button"
                aria-label="Cerrar"
                onClick={() => setPreviewGrupoKey(null)}
                className="rounded-lg p-1 text-[#667085] transition-colors hover:bg-[#f2f4f7] hover:text-[#101828]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 px-5 py-4 text-xs text-[#344054]">
              <div className="space-y-2 rounded-lg border border-[#e4e7ec] bg-[#f9fafb] p-3">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[#667085]">Para:</span>
                  <span className="font-medium text-[#101828]">
                    {previewGrupo.nombre} ({previewGrupo.email})
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[#667085]">Asunto:</span>
                  <span className="font-medium text-[#101828]">
                    Liquidacion Pool {resumenMes.label}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#667085]">Estado:</span>
                  {previewGrupo.mailEnviado ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                      <CheckCircle2 className="h-3 w-3" />
                      Mail enviado
                      {previewGrupo.fechaMailEnviado
                        ? ` (${previewGrupo.fechaMailEnviado})`
                        : ""}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                      <Clock className="h-3 w-3" />
                      No enviado
                    </span>
                  )}
                </div>
              </div>

              <div className="space-y-3 rounded-lg border border-[#e4e7ec] bg-white p-4 leading-relaxed">
                <p className="text-[#101828]">
                  Hola {previewGrupo.nombre}, te compartimos el resumen de
                  liquidacion correspondiente al periodo{" "}
                  <span className="font-medium">{resumenMes.label}</span>.
                </p>
                <div className="space-y-1.5 border-y border-[#e4e7ec] py-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[#667085]">Unidades</span>
                    <span className="font-medium text-[#101828]">
                      {previewGrupo.unidades.join(", ")} (
                      {previewGrupo.porcentajeTotal}%)
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#667085]">Ingresos cobrados</span>
                    <span className="tabular-nums text-[#101828]">
                      ${resumenMes.cobradoNeto.toLocaleString("es-AR")}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#667085]">
                      Gastos y deducciones
                    </span>
                    <span className="tabular-nums text-[#101828]">
                      ${resumenMes.totalDeducciones.toLocaleString("es-AR")}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#667085]">Neto distribuible</span>
                    <span className="tabular-nums text-[#101828]">
                      ${resumenMes.totalDistribuible.toLocaleString("es-AR")}
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-between pt-0.5 text-sm font-semibold text-[#101828]">
                  <span>Monto correspondiente:</span>
                  <span className="tabular-nums">
                    ${previewGrupo.montoLiquidarTotal.toLocaleString("es-AR")}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-[#e4e7ec] bg-[#f9fafb] px-5 py-3">
              <ActionButton
                variant="outline"
                size="sm"
                onClick={() => setPreviewGrupoKey(null)}
              >
                Cerrar
              </ActionButton>
              <ActionButton
                variant="primary"
                size="sm"
                icon={<Send className="h-3.5 w-3.5" />}
                onClick={() =>
                  onMarcarMailEnviado?.(
                    resumenMes.mes,
                    previewGrupo.inversorIds,
                  )
                }
              >
                {previewGrupo.mailEnviado
                  ? "Reenviar (demo)"
                  : "Simular envio (demo)"}
              </ActionButton>
            </div>
          </div>
        </div>
      )}

      <PendingChangesPopup
        visible={activeTab === "comentarios" && isDirty}
        onDiscard={handleDescartarNota}
        onSave={handleGuardarNota}
      />
      <PendingChangesPopup
        visible={activeTab === "alertas" && selectedGroupKeys.length > 0}
        discardLabel="Cancelar"
        saveLabel={`Enviar (${selectedGroupKeys.length})`}
        ariaLabel="Envio masivo de mails"
        onDiscard={clearSelection}
        onSave={handleBulkSend}
        leadingContent={
          <div className="flex items-center gap-2 pl-2 pr-1">
            <span className="whitespace-nowrap text-xs font-medium tabular-nums text-[#344054]">
              {selectedGroupKeys.length}{" "}
              {selectedGroupKeys.length === 1 ? "seleccionado" : "seleccionados"}
            </span>
            {pendingGroupKeys.length > 0 &&
              pendingGroupKeys.length < allGroupKeys.length && (
                <button
                  type="button"
                  tabIndex={
                    activeTab === "alertas" && selectedGroupKeys.length > 0
                      ? 0
                      : -1
                  }
                  onClick={selectPendingOnly}
                  className="whitespace-nowrap rounded-md border border-[#e4e7ec] bg-[#f9fafb] px-2 py-1 text-[11px] font-medium text-[#344054] transition-colors hover:bg-[#f2f4f7] hover:text-[#101828]"
                >
                  Solo pendientes
                </button>
              )}
          </div>
        }
      />
    </div>
  );
}
