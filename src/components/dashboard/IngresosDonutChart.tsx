"use client";

import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui";
import { ResumenPoolMes } from "@/context/SurDataContext";
import { ConfiguracionDeducciones } from "@/data/sur-mock";

interface IngresosDonutChartProps {
  resumen: ResumenPoolMes;
  deducciones: ConfiguracionDeducciones;
}

interface Segment {
  key: string;
  label: string;
  sublabel: string;
  amount: number;
  color: string;
}

export function IngresosDonutChart({
  resumen,
  deducciones,
}: IngresosDonutChartProps) {
  const baseTotal = resumen.cobradoNeto;

  const segments: Segment[] = [
    {
      key: "distribuible",
      label: "Neto Distribuible",
      sublabel: "Pool Inversores",
      amount: resumen.totalDistribuible,
      color: "#465fff",
    },
    {
      key: "comercializadora",
      label: `Comercializadora y Mant. (${deducciones.comercializadoraMantenimiento}%)`,
      sublabel: "Sobre percibido",
      amount: resumen.deduccionComercializadora,
      color: "#7592ff",
    },
    {
      key: "fiduciario",
      label: `Fiduciario (${deducciones.fiduciario}%)`,
      sublabel: "Sobre percibido",
      amount: resumen.deduccionFiduciario,
      color: "#f59e0b",
    },
    {
      key: "servicios",
      label: `Servicios y Seguros (${deducciones.prestadoraServiciosSeguros}%)`,
      sublabel: "Sobre percibido",
      amount: resumen.deduccionServiciosSeguros,
      color: "#10b981",
    },
    {
      key: "gastos",
      label: "Gastos Extraordinarios",
      sublabel: "Comprobantes del mes",
      amount: resumen.gastosExtraordinarios,
      color: "#ef4444",
    },
  ];

  const sumSegments = segments.reduce((acc, s) => acc + s.amount, 0);
  const effectiveTotal = sumSegments > 0 ? sumSegments : 1;

  const radius = 64;
  const circumference = 2 * Math.PI * radius;

  let cumulativeFraction = 0;
  const arcs = segments.map((seg) => {
    const fraction = sumSegments > 0 ? seg.amount / effectiveTotal : 0;
    const strokeLength = fraction * circumference;
    const dashOffset = -cumulativeFraction * circumference;
    cumulativeFraction += fraction;
    return {
      ...seg,
      fraction,
      percent: baseTotal > 0 ? (seg.amount / baseTotal) * 100 : 0,
      strokeLength,
      dashOffset,
    };
  });

  const netoPct =
    baseTotal > 0
      ? Math.round((resumen.totalDistribuible / baseTotal) * 100)
      : 0;

  return (
    <Card className="flex flex-col">
      <CardHeader>
        <div>
          <CardTitle>Ingresos vs Deducciones</CardTitle>
          <p className="mt-0.5 text-xs text-[#667085]">
            Distribucion sobre cobrado percibido en {resumen.label}
          </p>
        </div>
        <span className="rounded-lg border border-[#e4e7ec] bg-[#f9fafb] px-2.5 py-1 text-xs font-medium text-[#344054]">
          Base: ${baseTotal.toLocaleString("es-AR")}
        </span>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col justify-between gap-6 sm:flex-row sm:items-center">
        {/* SVG Donut */}
        <div className="relative mx-auto flex h-44 w-44 shrink-0 items-center justify-center sm:mx-0">
          <svg
            viewBox="0 0 160 160"
            className="h-full w-full -rotate-90"
            role="img"
            aria-label="Distribucion de ingresos y deducciones del periodo"
          >
            <circle
              cx="80"
              cy="80"
              r={radius}
              fill="none"
              stroke="#f2f4f7"
              strokeWidth="20"
            />
            {sumSegments > 0 &&
              arcs.map((arc) =>
                arc.strokeLength > 0 ? (
                  <circle
                    key={arc.key}
                    cx="80"
                    cy="80"
                    r={radius}
                    fill="none"
                    stroke={arc.color}
                    strokeWidth="20"
                    strokeDasharray={`${arc.strokeLength} ${circumference}`}
                    strokeDashoffset={arc.dashOffset}
                    strokeLinecap="butt"
                  />
                ) : null,
              )}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-[11px] font-medium text-[#667085]">
              Neto Pool
            </span>
            <span className="font-heading text-xl font-semibold text-[#101828]">
              {netoPct}%
            </span>
            <span className="text-[11px] text-[#667085]">del percibido</span>
          </div>
        </div>

        {/* Breakdown Legend */}
        <div className="flex-1 space-y-2.5">
          {arcs.map((item) => (
            <div
              key={item.key}
              className="flex items-center justify-between gap-3 rounded-lg border border-[#e4e7ec] bg-[#f9fafb]/60 px-3 py-2"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: item.color }}
                />
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-[#101828]">
                    {item.label}
                  </p>
                  <p className="text-[11px] text-[#667085]">{item.sublabel}</p>
                </div>
              </div>
              <div className="shrink-0 text-right">
                <p className="text-xs font-medium text-[#101828]">
                  ${item.amount.toLocaleString("es-AR")}
                </p>
                <p className="text-[11px] text-[#667085]">
                  {item.percent.toFixed(1)}%
                </p>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
