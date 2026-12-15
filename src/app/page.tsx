"use client";

import React from "react";
import { useSurData } from "@/context/SurDataContext";
import { IngresosDonutChart } from "@/components/dashboard/IngresosDonutChart";
import { LiquidacionesMesTable } from "@/components/dashboard/LiquidacionesMesTable";
import { TendenciaAreaChart } from "@/components/dashboard/TendenciaAreaChart";

export default function HomePage() {
  const {
    deducciones,
    resumenMes,
    inversoresLiquidacion,
    registrarPagoInversor,
    cambiarEstadoPagoInversor,
    marcarMailEnviadoMes,
    guardarResumenInlineMes,
  } = useSurData();

  return (
    <div className="w-full space-y-6">
      {/* Resumen Percibido / Facturado (1/3) + Tendencia del Pool (2/3) */}
      <div className="grid grid-cols-1 items-stretch overflow-hidden rounded-xl border border-[#e4e7ec] bg-white divide-y divide-[#e4e7ec] md:grid-cols-12 md:divide-x md:divide-y-0">
        <div className="min-w-0 md:col-span-5 lg:col-span-4">
          <IngresosDonutChart
            embedded
            resumen={resumenMes}
            deducciones={deducciones}
            onGuardarInline={guardarResumenInlineMes}
          />
        </div>
        <div className="flex min-w-0 flex-col md:col-span-7 lg:col-span-8">
          <TendenciaAreaChart embedded />
        </div>
      </div>

      {/* Liquidaciones del mes a ancho completo */}
      <LiquidacionesMesTable
        resumenMes={resumenMes}
        inversoresLiquidacion={inversoresLiquidacion}
        onRegistrarPago={registrarPagoInversor}
        onCambiarEstadoPago={cambiarEstadoPagoInversor}
        onMarcarMailEnviado={marcarMailEnviadoMes}
      />
    </div>
  );
}
