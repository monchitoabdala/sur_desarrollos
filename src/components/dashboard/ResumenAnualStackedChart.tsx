"use client";

import React from "react";
import { Plus, X } from "lucide-react";
import { ResumenPoolMes, useSurData } from "@/context/SurDataContext";
import {
  EstadoReserva,
  MESES_POOL,
  MesPool,
  MonedaOperacion,
} from "@/data/sur-mock";

interface ResumenAnualStackedChartProps {
  resumenHistorico: ResumenPoolMes[];
  selectedMes: MesPool;
  onSelectMes: (mes: MesPool) => void;
}

const EMPRESAS_CORPORATIVAS = [
  "YPF / AESA",
  "Vista Energy",
  "Tecpetrol",
  "Chevron",
  "Techint",
  "YPF",
  "Pan American Energy",
];

const SHORT_MONTH_NAMES = [
  "Ene",
  "Feb",
  "Mar",
  "Abr",
  "May",
  "Jun",
  "Jul",
  "Ago",
  "Sep",
  "Oct",
  "Nov",
  "Dic",
];

function formatCompactArs(value: number): string {
  if (value >= 1_000_000) {
    return `$${(value / 1_000_000).toFixed(1)}M`;
  }
  if (value >= 1_000) {
    return `$${Math.round(value / 1_000)}k`;
  }
  return `$${value}`;
}

export function ResumenAnualStackedChart({
  resumenHistorico,
  selectedMes,
  onSelectMes,
}: ResumenAnualStackedChartProps) {
  const { agregarReserva, desarrolloActual } = useSurData();

  const [yearOverride, setYearOverride] = React.useState<{
    mes: MesPool;
    year: "2026" | "2027";
  } | null>(null);
  const [hoveredMes, setHoveredMes] = React.useState<MesPool | null>(null);

  const selectedYear: "2026" | "2027" =
    yearOverride && yearOverride.mes === selectedMes
      ? yearOverride.year
      : selectedMes.startsWith("2027")
        ? "2027"
        : "2026";

  const [modalOpen, setModalOpen] = React.useState(false);
  const [modalMes, setModalMes] = React.useState<MesPool>(selectedMes);
  const [empresa, setEmpresa] = React.useState("YPF / AESA");
  const [depto, setDepto] = React.useState(
    desarrolloActual.deptos[0] ?? "1A",
  );
  const [noches, setNoches] = React.useState("10");
  const [moneda, setMoneda] = React.useState<MonedaOperacion>("USD");
  const [tarifaDiaria, setTarifaDiaria] = React.useState("110");
  const [tipoCambio, setTipoCambio] = React.useState("1520");
  const [estado, setEstado] = React.useState<EstadoReserva>("Cobrado");

  const activeDepto = desarrolloActual.deptos.includes(depto)
    ? depto
    : (desarrolloActual.deptos[0] ?? "1A");

  const openModalForMes = (mes: MesPool) => {
    setModalMes(mes);
    setDepto(desarrolloActual.deptos[0] ?? "1A");
    setEstado("Cobrado");
    setModalOpen(true);
  };

  const nochesNum = Math.max(1, Number(noches) || 0);
  const tarifaNum = Math.max(0, Number(tarifaDiaria) || 0);
  const tcNum = moneda === "USD" ? Math.max(1, Number(tipoCambio) || 1) : 1;
  const estimadoArs = Math.round(nochesNum * tarifaNum * tcNum);

  const handleSubmitLiquidacion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!empresa.trim() || nochesNum <= 0 || tarifaNum <= 0) return;

    agregarReserva({
      mes: modalMes,
      empresa: empresa.trim(),
      huesped: "Personal Corporativo",
      depto: activeDepto,
      noches: nochesNum,
      moneda,
      tarifaDiaria: tarifaNum,
      tipoCambio: tcNum,
      estado,
      origen: "Administracion Neuquen",
    });

    onSelectMes(modalMes);
    setModalOpen(false);
  };

  const yearMonths = React.useMemo(
    () => resumenHistorico.filter((r) => r.mes.startsWith(`${selectedYear}-`)),
    [resumenHistorico, selectedYear],
  );

  const maxIngreso = React.useMemo(() => {
    return Math.max(
      1,
      ...yearMonths.map((r) => {
        const totalCostos =
          r.deduccionComercializadora +
          r.deduccionFiduciario +
          r.deduccionServiciosSeguros +
          r.gastosExtraordinarios;
        return Math.max(r.cobradoNeto, r.totalDistribuible + totalCostos);
      }),
    );
  }, [yearMonths]);

  return (
    <>
      <section className="rounded-xl border border-[#e4e7ec] bg-white p-5">
        {/* Header Row */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <h2 className="font-heading text-base font-medium text-[#101828]">
                Resumen Anual {selectedYear}
              </h2>
              <p className="text-xs text-[#667085]">
                Composicion mensual de ingresos percibidos: Neto distribuible y
                Costos
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Legend */}
            <div className="hidden items-center gap-3 text-xs text-[#667085] md:flex">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#465fff]" />
                <span>Neto</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#9cb9ff]" />
                <span>Costos</span>
              </span>
            </div>

            {/* Subtle Year Toggle */}
            <div
              role="group"
              aria-label="Seleccionar año"
              className="inline-flex rounded-lg border border-[#e4e7ec] bg-[#f9fafb] p-0.5"
            >
              {(["2026", "2027"] as const).map((yr) => {
                const isActive = selectedYear === yr;
                return (
                  <button
                    key={yr}
                    type="button"
                    onClick={() =>
                      setYearOverride({ mes: selectedMes, year: yr })
                    }
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                      isActive
                        ? "bg-white text-[#101828] shadow-xs"
                        : "text-[#667085] hover:text-[#101828]"
                    }`}
                  >
                    {yr}
                  </button>
                );
              })}
            </div>

            {/* + Cargar liquidacion */}
            <button
              type="button"
              onClick={() => openModalForMes(selectedMes)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#e4e7ec] bg-white px-3 py-1.5 text-xs font-medium text-[#344054] transition-colors hover:border-[#465fff] hover:bg-[#ecf3ff]/50 hover:text-[#465fff]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Cargar liquidacion</span>
            </button>
          </div>
        </div>

        {/* Single-Row 12-Month Stacked Bar Chart */}
        <div className="mt-5 grid grid-cols-12 items-end gap-1.5 sm:gap-2.5">
          {yearMonths.map((item, idx) => {
            const isSelected = item.mes === selectedMes;
            const isHovered = hoveredMes === item.mes;
            const monthIndex = Number(item.mes.slice(5, 7)) - 1;
            const shortMonth =
              SHORT_MONTH_NAMES[monthIndex] ?? item.label.slice(0, 3);
            const fullLabel =
              MESES_POOL.find((m) => m.id === item.mes)?.label ?? item.label;

            const totalCostos =
              item.deduccionComercializadora +
              item.deduccionFiduciario +
              item.deduccionServiciosSeguros +
              item.gastosExtraordinarios;

            const isUnliquidated =
              item.facturadoTotal === 0 && item.cobradoNeto === 0;

            const stackSum = item.totalDistribuible + totalCostos;
            const totalForScale = Math.max(item.cobradoNeto, stackSum);
            const totalHeightPct = isUnliquidated
              ? 0
              : Math.max(8, Math.round((totalForScale / maxIngreso) * 100));

            const netoSharePct =
              stackSum > 0
                ? Math.round((item.totalDistribuible / stackSum) * 100)
                : 0;
            const costosSharePct = stackSum > 0 ? 100 - netoSharePct : 0;

            const cobranzaPct =
              item.facturadoTotal > 0
                ? Math.round((item.cobradoNeto / item.facturadoTotal) * 100)
                : 0;

            const tooltipPositionClass =
              idx === 0 ? "left-full ml-2" : "right-full mr-2";

            return (
              <div
                key={item.mes}
                className="relative flex flex-col items-center"
                onMouseEnter={() => setHoveredMes(item.mes)}
                onMouseLeave={() =>
                  setHoveredMes((curr) => (curr === item.mes ? null : curr))
                }
              >
                {/* Floating Tooltip with vertical line indicators */}
                {isHovered && (
                  <div
                    className={`pointer-events-none absolute top-1/2 z-30 w-48 -translate-y-1/2 rounded-xl border border-[#e4e7ec] bg-white p-3 shadow-lg ${tooltipPositionClass}`}
                  >
                    <div className="mb-2 flex items-center justify-between border-b border-[#f2f4f7] pb-1.5">
                      <span className="text-xs font-medium text-[#101828]">
                        {fullLabel}
                      </span>
                      <span className="text-[11px] font-medium text-[#667085]">
                        {cobranzaPct}% cob.
                      </span>
                    </div>

                    <div className="space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="h-3.5 w-[3px] rounded-full bg-[#465fff]" />
                          <span className="text-[#667085]">Neto</span>
                        </div>
                        <span className="font-medium tabular-nums text-[#101828]">
                          ${item.totalDistribuible.toLocaleString("es-AR")}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="h-3.5 w-[3px] rounded-full bg-[#9cb9ff]" />
                          <span className="text-[#667085]">Costos</span>
                        </div>
                        <span className="font-medium tabular-nums text-[#101828]">
                          ${totalCostos.toLocaleString("es-AR")}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 border-t border-[#f2f4f7] pt-1.5">
                        <div className="flex items-center gap-2">
                          <span className="h-3.5 w-[3px] rounded-full bg-[#10b981]" />
                          <span className="text-[#667085]">Ingreso</span>
                        </div>
                        <span className="font-medium tabular-nums text-[#101828]">
                          ${item.cobradoNeto.toLocaleString("es-AR")}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Clickable Month Column */}
                <button
                  type="button"
                  onClick={() => onSelectMes(item.mes)}
                  aria-pressed={isSelected}
                  aria-label={`${fullLabel}: Ingreso $${item.cobradoNeto.toLocaleString("es-AR")}`}
                  className={`group flex w-full flex-col items-center rounded-lg px-1 py-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#465fff] ${
                    isSelected
                      ? "bg-[#ecf3ff]/70 ring-1 ring-[#465fff]/35"
                      : "hover:bg-[#f9fafb]"
                  }`}
                >
                  {/* Compact top value on active or liquidated */}
                  <span
                    className={`mb-1.5 hidden text-[10px] tabular-nums sm:block ${
                      isUnliquidated
                        ? "text-transparent"
                        : isSelected
                          ? "font-medium text-[#465fff]"
                          : "text-[#667085]"
                    }`}
                  >
                    {isUnliquidated ? "$0" : formatCompactArs(item.cobradoNeto)}
                  </span>

                  {/* Bar Track */}
                  <div className="flex h-36 w-full items-end justify-center border-b border-[#e4e7ec] pb-1">
                    {isUnliquidated ? (
                      <div
                        className={`h-1.5 w-full max-w-[30px] rounded-t-md transition-colors ${
                          isSelected
                            ? "bg-[#9cb9ff]/70"
                            : "bg-[#e4e7ec] group-hover:bg-[#d0d5dd]"
                        }`}
                      />
                    ) : (
                      <div
                        className={`flex w-full max-w-[30px] flex-col-reverse overflow-hidden rounded-t-md transition-all ${
                          isSelected
                            ? "ring-2 ring-[#465fff]/25"
                            : "group-hover:brightness-95"
                        }`}
                        style={{ height: `${totalHeightPct}%` }}
                      >
                        {netoSharePct > 0 && (
                          <div
                            className="w-full bg-[#465fff]"
                            style={{ height: `${netoSharePct}%` }}
                          />
                        )}
                        {costosSharePct > 0 && (
                          <div
                            className="w-full bg-[#9cb9ff]"
                            style={{ height: `${costosSharePct}%` }}
                          />
                        )}
                      </div>
                    )}
                  </div>

                  {/* Month Label */}
                  <span
                    className={`mt-2 text-[11px] transition-colors ${
                      isSelected
                        ? "font-medium text-[#465fff]"
                        : isUnliquidated
                          ? "text-[#98a2b3] group-hover:text-[#667085]"
                          : "font-medium text-[#344054]"
                    }`}
                  >
                    {shortMonth}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#101828]/50 p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-xl border border-[#e4e7ec] bg-white shadow-theme-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#e4e7ec] px-5 py-4">
              <div>
                <h2 className="font-heading text-base font-medium text-[#101828]">
                  Cargar Liquidacion Mensual
                </h2>
                <p className="text-xs text-[#667085]">
                  Registrar ingreso corporativo en {desarrolloActual.nombreCorto}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-[#667085] hover:bg-gray-100 hover:text-[#101828]"
                aria-label="Cerrar modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitLiquidacion} className="space-y-4 p-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#344054]">
                    Periodo
                  </label>
                  <select
                    value={modalMes}
                    onChange={(e) => setModalMes(e.target.value as MesPool)}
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
                    Departamento
                  </label>
                  <select
                    value={activeDepto}
                    onChange={(e) => setDepto(e.target.value)}
                    className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828]"
                  >
                    {desarrolloActual.deptos.map((d) => (
                      <option key={d} value={d}>
                        Depto {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#344054]">
                  Empresa Corporativa
                </label>
                <input
                  list="resumen-anual-empresas-corp"
                  value={empresa}
                  onChange={(e) => setEmpresa(e.target.value)}
                  placeholder="Ej. Vista Energy"
                  required
                  className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828]"
                />
                <datalist id="resumen-anual-empresas-corp">
                  {EMPRESAS_CORPORATIVAS.map((emp) => (
                    <option key={emp} value={emp} />
                  ))}
                </datalist>
              </div>

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#344054]">
                    Moneda
                  </label>
                  <select
                    value={moneda}
                    onChange={(e) => {
                      const next = e.target.value as MonedaOperacion;
                      setMoneda(next);
                      if (next === "ARS" && Number(tarifaDiaria) < 1000) {
                        setTarifaDiaria("125000");
                      } else if (
                        next === "USD" &&
                        Number(tarifaDiaria) >= 1000
                      ) {
                        setTarifaDiaria("110");
                      }
                    }}
                    className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828]"
                  >
                    <option value="USD">USD</option>
                    <option value="ARS">ARS</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#344054]">
                    Noches
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={noches}
                    onChange={(e) => setNoches(e.target.value)}
                    required
                    className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#344054]">
                    Tarifa / Noche
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={tarifaDiaria}
                    onChange={(e) => setTarifaDiaria(e.target.value)}
                    required
                    className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#344054]">
                    Tipo Cambio
                  </label>
                  <input
                    type="number"
                    min={1}
                    disabled={moneda === "ARS"}
                    value={moneda === "ARS" ? "1" : tipoCambio}
                    onChange={(e) => setTipoCambio(e.target.value)}
                    className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828] disabled:bg-gray-50 disabled:text-[#667085]"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-3 rounded-xl border border-[#e4e7ec] bg-[#f9fafb] p-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-medium text-[#667085]">
                    Ingreso estimado al Pool (ARS)
                  </p>
                  <p className="font-heading text-lg font-medium text-[#101828]">
                    ${estimadoArs.toLocaleString("es-AR")}
                  </p>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#344054]">
                    Estado
                  </label>
                  <select
                    value={estado}
                    onChange={(e) =>
                      setEstado(e.target.value as EstadoReserva)
                    }
                    className="rounded-lg border border-[#e4e7ec] bg-white px-3 py-1.5 text-xs font-medium text-[#101828]"
                  >
                    <option value="Cobrado">Cobrado</option>
                    <option value="Pendiente">Pendiente</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-[#e4e7ec] pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-[#e4e7ec] bg-white px-4 py-2 text-sm font-medium text-[#344054] hover:bg-[#f9fafb]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#465fff] px-4 py-2 text-sm font-medium text-white hover:bg-[#3641f5]"
                >
                  Registrar Liquidacion
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
