"use client";

import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui";
import { ResumenPoolMes } from "@/context/SurDataContext";
import { MESES_POOL, MesPool } from "@/data/sur-mock";

interface EvolucionMensualChartProps {
  resumenHistorico: ResumenPoolMes[];
  selectedMes: MesPool;
  onSelectMes: (mes: MesPool) => void;
}

function formatCompactArs(value: number): string {
  if (value >= 1_000_000) {
    return `$${(value / 1_000_000).toFixed(2)}M`;
  }
  if (value >= 1_000) {
    return `$${Math.round(value / 1_000)}k`;
  }
  return `$${value}`;
}

export function EvolucionMensualChart({
  resumenHistorico,
  selectedMes,
  onSelectMes,
}: EvolucionMensualChartProps) {
  const maxVal = Math.max(
    1,
    ...resumenHistorico.map((r) =>
      Math.max(r.facturadoTotal, r.cobradoNeto, r.totalDistribuible),
    ),
  );

  return (
    <Card className="flex flex-col">
      <CardHeader className="flex-wrap gap-3">
        <div>
          <CardTitle>Evolucion Mensual del Pool</CardTitle>
          <p className="mt-0.5 text-xs text-[#667085]">
            Comparativo Facturado, Cobrado Percibido y Neto Distribuible
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs text-[#667085]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#dde9ff] border border-[#9cb9ff]" />
            Facturado
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#465fff]" />
            Cobrado
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
            Distribuible
          </span>
        </div>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col justify-between gap-5">
        <div className="grid grid-cols-3 gap-3 sm:gap-5">
          {resumenHistorico.map((item) => {
            const isSelected = item.mes === selectedMes;
            const shortLabel =
              MESES_POOL.find((m) => m.id === item.mes)?.shortLabel ??
              item.label;

            const facturadoPct = Math.max(
              4,
              Math.round((item.facturadoTotal / maxVal) * 100),
            );
            const cobradoPct = Math.max(
              4,
              Math.round((item.cobradoNeto / maxVal) * 100),
            );
            const distribuiblePct = Math.max(
              4,
              Math.round((item.totalDistribuible / maxVal) * 100),
            );

            return (
              <button
                key={item.mes}
                type="button"
                onClick={() => onSelectMes(item.mes)}
                className={`group flex flex-col rounded-xl border p-3 text-left transition-colors ${
                  isSelected
                    ? "border-[#465fff] bg-[#ecf3ff]/40"
                    : "border-[#e4e7ec] bg-[#f9fafb]/50 hover:border-[#c2d6ff] hover:bg-white"
                }`}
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
                <div className="mt-4 flex h-36 items-end justify-center gap-2 border-b border-[#e4e7ec] pb-2 sm:gap-3">
                  <div className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                    <span className="text-[10px] font-medium text-[#667085]">
                      {formatCompactArs(item.facturadoTotal)}
                    </span>
                    <div
                      className="w-full max-w-[26px] rounded-t-md border border-[#9cb9ff] bg-[#dde9ff] transition-all"
                      style={{ height: `${facturadoPct}%` }}
                      title={`Facturado: $${item.facturadoTotal.toLocaleString("es-AR")}`}
                    />
                  </div>

                  <div className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                    <span className="text-[10px] font-medium text-[#465fff]">
                      {formatCompactArs(item.cobradoNeto)}
                    </span>
                    <div
                      className="w-full max-w-[26px] rounded-t-md bg-[#465fff] transition-all"
                      style={{ height: `${cobradoPct}%` }}
                      title={`Cobrado: $${item.cobradoNeto.toLocaleString("es-AR")}`}
                    />
                  </div>

                  <div className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                    <span className="text-[10px] font-medium text-emerald-700">
                      {formatCompactArs(item.totalDistribuible)}
                    </span>
                    <div
                      className="w-full max-w-[26px] rounded-t-md bg-emerald-500 transition-all"
                      style={{ height: `${distribuiblePct}%` }}
                      title={`Distribuible: $${item.totalDistribuible.toLocaleString("es-AR")}`}
                    />
                  </div>
                </div>

                {/* Footer stats */}
                <div className="mt-2.5 space-y-1 text-[11px] text-[#667085]">
                  <div className="flex items-center justify-between">
                    <span>Cobranza</span>
                    <span className="font-medium text-[#101828]">
                      {item.facturadoTotal > 0
                        ? Math.round(
                            (item.cobradoNeto / item.facturadoTotal) * 100,
                          )
                        : 0}
                      %
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Reservas</span>
                    <span className="font-medium text-[#101828]">
                      {item.reservasCobradas}/{item.totalReservas}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <p className="text-xs text-[#667085]">
          Hace clic sobre cualquier periodo para actualizar los indicadores del
          tablero.
        </p>
      </CardContent>
    </Card>
  );
}
