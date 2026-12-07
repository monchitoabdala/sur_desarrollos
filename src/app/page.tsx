"use client";

import React from "react";
import { useSurData } from "@/context/SurDataContext";
import { IngresosDonutChart } from "@/components/dashboard/IngresosDonutChart";
import { CuentasYAlertas } from "@/components/dashboard/CuentasYAlertas";
import { TendenciaAreaChart } from "@/components/dashboard/TendenciaAreaChart";

export default function HomePage() {
  const {
    reservas,
    reservasMes,
    deducciones,
    resumenMes,
    inversoresLiquidacion,
    marcarCobrado,
    marcarMailEnviadoMes,
    guardarResumenInlineMes,
  } = useSurData();

  return (
    <div className="w-full space-y-6">
      {/* Tendencia del Pool */}
      <TendenciaAreaChart />

      {/* Donut Chart & Cuentas / Alertas */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <IngresosDonutChart
          resumen={resumenMes}
          deducciones={deducciones}
          onGuardarInline={guardarResumenInlineMes}
        />
        <CuentasYAlertas
          reservas={reservas}
          reservasMes={reservasMes}
          resumenMes={resumenMes}
          inversoresLiquidacion={inversoresLiquidacion}
          onMarcarCobrado={marcarCobrado}
          onMarcarMailEnviado={marcarMailEnviadoMes}
        />
      </div>
    </div>
  );
}
