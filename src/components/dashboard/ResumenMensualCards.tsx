"use client";

import React from "react";
import { ChevronLeft, ChevronRight, Plus, X } from "lucide-react";
import { ResumenPoolMes, useSurData } from "@/context/SurDataContext";
import {
  EstadoReserva,
  MESES_POOL,
  MesPool,
  MonedaOperacion,
} from "@/data/sur-mock";

interface ResumenMensualCardsProps {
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

function formatCompactArs(value: number): string {
  if (value >= 1_000_000) {
    return `$${(value / 1_000_000).toFixed(2)}M`;
  }
  if (value >= 1_000) {
    return `$${Math.round(value / 1_000)}k`;
  }
  return `$${value}`;
}

export function ResumenMensualCards({
  resumenHistorico,
  selectedMes,
  onSelectMes,
}: ResumenMensualCardsProps) {
  const { agregarReserva, desarrolloActual } = useSurData();

  const trackRef = React.useRef<HTMLDivElement>(null);
  const activeCardRef = React.useRef<HTMLDivElement | null>(null);
  const isDraggingRef = React.useRef(false);
  const startXRef = React.useRef(0);
  const startScrollLeftRef = React.useRef(0);
  const didDragRef = React.useRef(false);
  const isFirstRenderRef = React.useRef(true);
  const [isDragging, setIsDragging] = React.useState(false);
  const [canScrollLeft, setCanScrollLeft] = React.useState(false);
  const [canScrollRight, setCanScrollRight] = React.useState(false);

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

  const updateScrollButtons = React.useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  React.useEffect(() => {
    const isFirstRender = isFirstRenderRef.current;
    isFirstRenderRef.current = false;

    const container = trackRef.current;
    const activeEl = activeCardRef.current;
    if (container && activeEl) {
      const maxScroll = Math.max(
        0,
        container.scrollWidth - container.clientWidth,
      );
      const rawTargetLeft =
        activeEl.offsetLeft -
        container.clientWidth / 2 +
        activeEl.offsetWidth / 2;
      const targetLeft = Math.max(0, Math.min(maxScroll, rawTargetLeft));

      container.scrollTo({
        left: targetLeft,
        behavior: isFirstRender ? "auto" : "smooth",
      });
    }

    updateScrollButtons();
  }, [selectedMes, updateScrollButtons]);

  React.useEffect(() => {
    updateScrollButtons();
    window.addEventListener("resize", updateScrollButtons);
    return () => window.removeEventListener("resize", updateScrollButtons);
  }, [updateScrollButtons]);

  const handleScrollBy = (delta: number) => {
    trackRef.current?.scrollBy({ left: delta, behavior: "smooth" });
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const el = trackRef.current;
    if (!el) return;
    isDraggingRef.current = true;
    didDragRef.current = false;
    startXRef.current = e.pageX - el.offsetLeft;
    startScrollLeftRef.current = el.scrollLeft;
    setIsDragging(true);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    const el = trackRef.current;
    if (!el) return;
    const x = e.pageX - el.offsetLeft;
    const delta = x - startXRef.current;
    if (Math.abs(delta) > 5) {
      didDragRef.current = true;
      e.preventDefault();
      el.scrollLeft = startScrollLeftRef.current - delta;
    }
  };

  const stopDragging = () => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    setIsDragging(false);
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

  const maxVal = Math.max(
    1,
    ...resumenHistorico.map((r) => {
      const totalCostos =
        r.deduccionComercializadora +
        r.deduccionFiduciario +
        r.deduccionServiciosSeguros +
        r.gastosExtraordinarios;
      return Math.max(r.cobradoNeto, totalCostos, r.totalDistribuible);
    }),
  );

  return (
    <>
      <div className="group relative">
        <button
          type="button"
          onClick={() => handleScrollBy(-420)}
          disabled={!canScrollLeft}
          aria-label="Meses anteriores"
          className="absolute left-2 top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-[#e4e7ec] bg-white/95 text-[#344054] shadow-sm backdrop-blur-sm transition-opacity opacity-0 group-hover:opacity-100 hover:bg-white disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => handleScrollBy(420)}
          disabled={!canScrollRight}
          aria-label="Meses siguientes"
          className="absolute right-2 top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-[#e4e7ec] bg-white/95 text-[#344054] shadow-sm backdrop-blur-sm transition-opacity opacity-0 group-hover:opacity-100 hover:bg-white disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white"
        >
          <ChevronRight className="h-4 w-4" />
        </button>

        <div
          ref={trackRef}
          onScroll={updateScrollButtons}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={stopDragging}
          onMouseLeave={stopDragging}
          className={`no-scrollbar relative flex cursor-grab select-none gap-3 overflow-x-auto pb-1 active:cursor-grabbing ${
            isDragging ? "" : "scroll-smooth"
          }`}
        >
          {resumenHistorico.map((item) => {
            const isSelected = item.mes === selectedMes;
            const shortLabel =
              MESES_POOL.find((m) => m.id === item.mes)?.shortLabel ??
              item.label;

            const totalCostos =
              item.deduccionComercializadora +
              item.deduccionFiduciario +
              item.deduccionServiciosSeguros +
              item.gastosExtraordinarios;

            const isUnliquidated =
              item.facturadoTotal === 0 && item.cobradoNeto === 0;

            const ingresoPct = Math.max(
              4,
              Math.round((item.cobradoNeto / maxVal) * 100),
            );
            const costoPct = Math.max(
              4,
              Math.round((totalCostos / maxVal) * 100),
            );
            const netoPct = Math.max(
              4,
              Math.round((item.totalDistribuible / maxVal) * 100),
            );

            const cobranzaPct =
              item.facturadoTotal > 0
                ? Math.round((item.cobradoNeto / item.facturadoTotal) * 100)
                : 0;

            const opacityClass = isUnliquidated
              ? isSelected
                ? "opacity-85"
                : "opacity-55 hover:opacity-90"
              : "";

            return (
              <div
                key={item.mes}
                ref={(el) => {
                  if (isSelected) {
                    activeCardRef.current = el;
                  }
                }}
                role="button"
                tabIndex={0}
                onClick={() => {
                  if (didDragRef.current) {
                    didDragRef.current = false;
                    return;
                  }
                  onSelectMes(item.mes);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelectMes(item.mes);
                  }
                }}
                className={`group/card flex w-[200px] shrink-0 flex-col rounded-xl border p-3 text-left transition-all sm:w-[210px] lg:w-[calc((100%-48px)/5)] ${
                  isSelected
                    ? "border-[#465fff] bg-[#ecf3ff]/40"
                    : "border-[#e4e7ec] bg-[#f9fafb]/50 hover:border-[#c2d6ff] hover:bg-white"
                } ${opacityClass}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-xs font-medium ${
                      isSelected ? "text-[#465fff]" : "text-[#101828]"
                    }`}
                  >
                    {shortLabel}
                  </span>
                  {isSelected && (
                    <span className="rounded-full bg-[#465fff] px-2 py-0.5 text-[10px] font-medium text-white">
                      Activo
                    </span>
                  )}
                </div>

                {/* Vertical Bar Group */}
                <div className="mt-4 flex h-32 items-end justify-center gap-2 border-b border-[#e4e7ec] pb-1.5 sm:gap-3">
                  <div className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                    <span className="text-[10px] font-medium text-[#059669]">
                      {formatCompactArs(item.cobradoNeto)}
                    </span>
                    <div
                      className="w-full max-w-[26px] rounded-t-md bg-[#10b981] transition-all"
                      style={{ height: `${ingresoPct}%` }}
                      title={`Ingreso: $${item.cobradoNeto.toLocaleString("es-AR")}`}
                    />
                  </div>

                  <div className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                    <span className="text-[10px] font-medium text-[#667085]">
                      {formatCompactArs(totalCostos)}
                    </span>
                    <div
                      className="w-full max-w-[26px] rounded-t-md bg-[#98a2b3] transition-all"
                      style={{ height: `${costoPct}%` }}
                      title={`Costo: $${totalCostos.toLocaleString("es-AR")}`}
                    />
                  </div>

                  <div className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                    <span className="text-[10px] font-medium text-[#465fff]">
                      {formatCompactArs(item.totalDistribuible)}
                    </span>
                    <div
                      className="w-full max-w-[26px] rounded-t-md bg-[#465fff] transition-all"
                      style={{ height: `${netoPct}%` }}
                      title={`Neto: $${item.totalDistribuible.toLocaleString("es-AR")}`}
                    />
                  </div>
                </div>

                <div className="mt-1 flex items-center justify-center gap-2 sm:gap-3">
                  <span className="flex-1 text-center text-[9px] font-medium text-[#667085]">
                    Ingreso
                  </span>
                  <span className="flex-1 text-center text-[9px] font-medium text-[#667085]">
                    Costo
                  </span>
                  <span className="flex-1 text-center text-[9px] font-medium text-[#667085]">
                    Neto
                  </span>
                </div>

                {/* Footer stats */}
                <div className="mt-2.5 space-y-1 text-[11px] text-[#667085]">
                  <div className="flex items-center justify-between">
                    <span>Cobranza</span>
                    <span className="font-medium text-[#101828]">
                      {cobranzaPct}%
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Reservas</span>
                    <span className="font-medium text-[#101828]">
                      {item.reservasCobradas}/{item.totalReservas}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    openModalForMes(item.mes);
                  }}
                  className={`mt-2.5 flex w-full items-center justify-center gap-1 rounded-lg border border-[#e4e7ec] bg-white px-2 py-1 text-[11px] font-medium text-[#344054] transition-all hover:border-[#465fff] hover:bg-[#ecf3ff]/50 hover:text-[#465fff] ${
                    isUnliquidated
                      ? "opacity-100"
                      : "opacity-0 group-hover/card:opacity-100 focus-visible:opacity-100"
                  }`}
                >
                  <Plus className="h-3 w-3" />
                  <span>Cargar liquidacion</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>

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
                  list="resumen-empresas-corp"
                  value={empresa}
                  onChange={(e) => setEmpresa(e.target.value)}
                  placeholder="Ej. Vista Energy"
                  required
                  className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828]"
                />
                <datalist id="resumen-empresas-corp">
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
