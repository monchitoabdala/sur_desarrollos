"use client";

import React from "react";
import {
  CheckCircle2,
  Clock,
  FileText,
  Landmark,
} from "lucide-react";
import { ResumenPoolMes } from "@/context/SurDataContext";

interface KpiCardsProps {
  resumen: ResumenPoolMes;
  inversoresCount: number;
}

function formatArs(value: number): string {
  return `$${value.toLocaleString("es-AR")}`;
}

export function KpiCards({ resumen, inversoresCount }: KpiCardsProps) {
  const porcentajeCobrado =
    resumen.facturadoTotal > 0
      ? Math.round((resumen.cobradoNeto / resumen.facturadoTotal) * 100)
      : 0;

  const porcentajeDistribuible =
    resumen.cobradoNeto > 0
      ? Math.round((resumen.totalDistribuible / resumen.cobradoNeto) * 100)
      : 0;

  const isNetoPositivo = resumen.totalDistribuible >= 0;

  const cards = [
    {
      title: "Facturado Total",
      value: formatArs(resumen.facturadoTotal),
      subtitle: `${resumen.totalReservas} ${resumen.totalReservas === 1 ? "reserva emitida" : "reservas emitidas"} en ${resumen.label}`,
      icon: FileText,
      iconBg: "bg-[#f2f4f7]",
      iconColor: "text-[#344054]",
      badgeText: "Devengado",
      badgeClass: "border-[#e4e7ec] bg-[#f9fafb] text-[#475467]",
    },
    {
      title: "Cobrado Percibido",
      value: formatArs(resumen.cobradoNeto),
      subtitle: `${resumen.reservasCobradas} cobradas (${porcentajeCobrado}% del facturado)`,
      icon: CheckCircle2,
      iconBg: "bg-[#ecf3ff]",
      iconColor: "text-[#465fff]",
      badgeText: `${porcentajeCobrado}% cobrado`,
      badgeClass: "border-[#c2d6ff] bg-[#ecf3ff] text-[#465fff]",
    },
    {
      title: "Pendiente de Cobro a Operadoras",
      value: formatArs(resumen.pendienteCobrar),
      subtitle: `${resumen.reservasPendientes} ${resumen.reservasPendientes === 1 ? "factura pendiente" : "facturas pendientes"} de acreditacion`,
      icon: Clock,
      iconBg: "bg-amber-50",
      iconColor: "text-amber-600",
      badgeText:
        resumen.reservasPendientes > 0
          ? `${resumen.reservasPendientes} por cobrar`
          : "Al dia",
      badgeClass:
        resumen.reservasPendientes > 0
          ? "border-amber-200 bg-amber-50 text-amber-700"
          : "border-emerald-200 bg-emerald-50 text-emerald-700",
    },
    {
      title: "Total Distribuible a Inversores",
      value: formatArs(resumen.totalDistribuible),
      subtitle: `${porcentajeDistribuible}% neto sobre percibido · ${inversoresCount} inversores`,
      icon: Landmark,
      iconBg: isNetoPositivo ? "bg-emerald-50" : "bg-rose-50",
      iconColor: isNetoPositivo ? "text-emerald-600" : "text-rose-600",
      badgeText: "Neto Pool",
      badgeClass: isNetoPositivo
        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
        : "border-rose-200 bg-rose-50 text-rose-700",
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.title}
            className="rounded-xl border border-[#e4e7ec] bg-white p-5 transition-colors hover:border-[#d0d5dd]"
          >
            <div className="flex items-start justify-between gap-3">
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${card.iconBg}`}
              >
                <Icon className={`h-5 w-5 ${card.iconColor}`} />
              </div>
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap ${card.badgeClass}`}
              >
                {card.badgeText}
              </span>
            </div>

            <div className="mt-4">
              <p className="text-xs font-medium text-[#667085]">{card.title}</p>
              <p className="mt-1 font-heading text-2xl font-semibold tracking-tight text-[#101828]">
                {card.value}
              </p>
              <p className="mt-1.5 text-xs text-[#667085]">{card.subtitle}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
