"use client";

import React from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Receipt,
} from "lucide-react";
import {
  ActionButton,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  StatusBadge,
} from "@/components/ui";
import {
  InversorLiquidacion,
  MESES_POOL,
  ReservaFactura,
} from "@/data/sur-mock";
import { ResumenPoolMes } from "@/context/SurDataContext";

interface CuentasYAlertasProps {
  reservas: ReservaFactura[];
  reservasMes: ReservaFactura[];
  resumenMes: ResumenPoolMes;
  inversoresLiquidacion: InversorLiquidacion[];
  onMarcarCobrado: (id: string) => void;
}

export function CuentasYAlertas({
  reservas,
  reservasMes,
  resumenMes,
  inversoresLiquidacion,
  onMarcarCobrado,
}: CuentasYAlertasProps) {
  const pendientesMes = reservasMes.filter((r) => r.estado === "Pendiente");
  const todasPendientes = reservas.filter((r) => r.estado === "Pendiente");
  const totalPendienteGlobal = todasPendientes.reduce(
    (acc, r) => acc + r.montoNetoArs,
    0,
  );

  const inversoresPendientes = inversoresLiquidacion.filter(
    (inv) => inv.estadoPago === "Pendiente",
  );

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* Cuentas por Cobrar */}
      <Card className="flex flex-col">
        <CardHeader>
          <div>
            <CardTitle>Cuentas por Cobrar</CardTitle>
            <p className="mt-0.5 text-xs text-[#667085]">
              Facturas pendientes de operadoras en {resumenMes.label}
            </p>
          </div>
          <Link
            href="/facturacion"
            className="inline-flex items-center gap-1 text-xs font-medium text-[#465fff] hover:text-[#3641f5]"
          >
            <span>Ver todas</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </CardHeader>

        <CardContent className="flex flex-1 flex-col justify-between gap-4">
          {pendientesMes.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-[#e4e7ec] bg-[#f9fafb] px-4 py-8 text-center">
              <CheckCircle2 className="h-8 w-8 text-emerald-600" />
              <p className="mt-2 text-sm font-medium text-[#101828]">
                Sin saldos pendientes en {resumenMes.label}
              </p>
              <p className="mt-0.5 text-xs text-[#667085]">
                Todas las facturas emitidas a operadoras en el periodo fueron
                cobradas.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {pendientesMes.map((res) => (
                <div
                  key={res.id}
                  className="flex flex-col gap-3 rounded-xl border border-[#e4e7ec] bg-[#f9fafb]/70 p-3.5 sm:flex-row sm:items-center sm:justify-between"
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
                        USD {res.montoOriginal.toLocaleString("es-AR")} · TC $
                        {res.tipoCambio.toLocaleString("es-AR")}
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
                    <div className="text-left sm:text-right">
                      <p className="font-heading text-sm font-semibold text-[#101828]">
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

          <div className="flex items-center justify-between rounded-xl border border-[#e4e7ec] bg-[#f9fafb] px-4 py-3 text-xs">
            <span className="text-[#667085]">
              Total pendiente global del Pool ({todasPendientes.length}{" "}
              {todasPendientes.length === 1 ? "factura" : "facturas"})
            </span>
            <span className="font-heading text-sm font-semibold text-[#101828]">
              ${totalPendienteGlobal.toLocaleString("es-AR")}
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Alertas y Proximos Vencimientos */}
      <Card className="flex flex-col">
        <CardHeader>
          <div>
            <CardTitle>Alertas y Vencimientos</CardTitle>
            <p className="mt-0.5 text-xs text-[#667085]">
              Seguimiento operativo del fideicomiso RDLS 1
            </p>
          </div>
          <span className="rounded-full border border-[#e4e7ec] bg-[#f9fafb] px-2.5 py-0.5 text-xs font-medium text-[#344054]">
            {todasPendientes.length + (inversoresPendientes.length > 0 ? 1 : 0)}{" "}
            avisos
          </span>
        </CardHeader>

        <CardContent className="space-y-3">
          {todasPendientes.map((res) => {
            const mesLabel =
              MESES_POOL.find((m) => m.id === res.mes)?.shortLabel ?? res.mes;
            return (
              <div
                key={res.id}
                className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/50 p-3.5"
              >
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-[#101828]">
                      Cobro pendiente: {res.empresa} ({mesLabel})
                    </p>
                    <span className="text-xs font-medium text-amber-700">
                      ${res.montoNetoArs.toLocaleString("es-AR")}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-[#667085]">
                    {res.facturaNro} · Depto {res.depto} · Emision{" "}
                    {res.fechaEmision}. Al acreditarse se integra al criterio
                    percibido.
                  </p>
                </div>
              </div>
            );
          })}

          {inversoresPendientes.length > 0 ? (
            <div className="flex items-start gap-3 rounded-xl border border-[#c2d6ff] bg-[#ecf3ff]/60 p-3.5">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#465fff]" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-[#101828]">
                    Liquidacion a inversores pendiente ({resumenMes.label})
                  </p>
                  <Link
                    href="/liquidacion"
                    className="text-xs font-medium text-[#465fff] hover:underline"
                  >
                    Ir a Liquidacion
                  </Link>
                </div>
                <p className="mt-0.5 text-xs text-[#667085]">
                  Restan transferir {inversoresPendientes.length} de{" "}
                  {inversoresLiquidacion.length} inversores del pool en este
                  periodo.
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-[#101828]">
                  Inversores liquidados al 100% en {resumenMes.label}
                </p>
                <p className="mt-0.5 text-xs text-[#667085]">
                  Todas las transferencias del periodo cuentan con codigo de
                  transaccion registrado.
                </p>
              </div>
            </div>
          )}

          <div className="flex items-start gap-3 rounded-xl border border-[#e4e7ec] bg-[#f9fafb] p-3.5">
            <Receipt className="mt-0.5 h-4 w-4 shrink-0 text-[#667085]" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-[#101828]">
                  Gastos extraordinarios del periodo
                </p>
                <Link
                  href="/gastos"
                  className="text-xs font-medium text-[#465fff] hover:underline"
                >
                  Ver detalle
                </Link>
              </div>
              <p className="mt-0.5 text-xs text-[#667085]">
                Total deducido en {resumenMes.label}: $
                {resumenMes.gastosExtraordinarios.toLocaleString("es-AR")}.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
