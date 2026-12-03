"use client";

import React from "react";
import Link from "next/link";
import { ArrowUpRight, FileText, Landmark } from "lucide-react";
import { useSurData } from "@/context/SurDataContext";
import { KpiCards } from "@/components/dashboard/KpiCards";
import { IngresosDonutChart } from "@/components/dashboard/IngresosDonutChart";
import { EvolucionMensualChart } from "@/components/dashboard/EvolucionMensualChart";
import { CuentasYAlertas } from "@/components/dashboard/CuentasYAlertas";

export default function HomePage() {
  const {
    selectedMes,
    setSelectedMes,
    reservas,
    reservasMes,
    deducciones,
    resumenMes,
    resumenHistorico,
    inversoresLiquidacion,
    marcarCobrado,
  } = useSurData();

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#e4e7ec] bg-white px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-heading text-base font-semibold text-[#101828]">
              Tablero del Pool RDLS 1
            </h2>
            <span className="rounded-full border border-[#c2d6ff] bg-[#ecf3ff] px-2.5 py-0.5 text-xs font-medium text-[#465fff]">
              {resumenMes.label}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-[#667085]">
            Criterio percibido: las deducciones y la distribucion se calculan
            sobre las cobranzas efectivamente acreditadas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/facturacion"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#e4e7ec] bg-white px-3 text-xs font-medium text-[#344054] transition-colors hover:bg-[#f9fafb] hover:text-[#101828]"
          >
            <FileText className="h-3.5 w-3.5 text-[#667085]" />
            <span>Facturacion y Cobros</span>
            <ArrowUpRight className="h-3.5 w-3.5 text-[#667085]" />
          </Link>
          <Link
            href="/liquidacion"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#465fff] px-3 text-xs font-medium text-white transition-colors hover:bg-[#3641f5]"
          >
            <Landmark className="h-3.5 w-3.5" />
            <span>Liquidar Inversores</span>
          </Link>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <KpiCards
        resumen={resumenMes}
        inversoresCount={inversoresLiquidacion.length}
      />

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <IngresosDonutChart resumen={resumenMes} deducciones={deducciones} />
        <EvolucionMensualChart
          resumenHistorico={resumenHistorico}
          selectedMes={selectedMes}
          onSelectMes={setSelectedMes}
        />
      </div>

      {/* Cuentas por Cobrar & Alerts */}
      <CuentasYAlertas
        reservas={reservas}
        reservasMes={reservasMes}
        resumenMes={resumenMes}
        inversoresLiquidacion={inversoresLiquidacion}
        onMarcarCobrado={marcarCobrado}
      />
    </div>
  );
}
