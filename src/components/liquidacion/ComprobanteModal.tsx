"use client";

import React, { useMemo, useState } from "react";
import Image from "next/image";
import {
  CheckCircle2,
  Mail,
  MessageSquare,
  Printer,
  X,
} from "lucide-react";
import {
  ConfiguracionDeducciones,
  InversorPool,
  PagoInversorMes,
} from "@/data/sur-mock";
import {
  calcularMontoGastoMes,
  gastoAplicaEnMes,
  getAlicuotaKey,
  ResumenPoolMes,
  useSurData,
} from "@/context/SurDataContext";
import type { GastoExtraPdfItem } from "@/lib/generateLiquidacionPdf";
import { ActionButton, StatusBadge } from "@/components/ui";

export interface ComprobanteModalProps {
  open: boolean;
  onClose: () => void;
  inversor: InversorPool | null;
  resumen: ResumenPoolMes;
  deducciones: ConfiguracionDeducciones;
  pago: PagoInversorMes;
  montoLiquidar: number;
  gastosExtraItems?: GastoExtraPdfItem[];
}

function formatArs(value: number): string {
  return `$${Math.round(value).toLocaleString("es-AR")}`;
}

export function ComprobanteModal({
  open,
  onClose,
  inversor,
  resumen,
  deducciones,
  pago,
  montoLiquidar,
  gastosExtraItems,
}: ComprobanteModalProps) {
  const [enviadoMsg, setEnviadoMsg] = useState<string | null>(null);
  const { gastosExtra } = useSurData();

  const resolvedGastosExtraItems = useMemo<GastoExtraPdfItem[]>(() => {
    if (gastosExtraItems) return gastosExtraItems;
    return gastosExtra
      .filter(
        (g) =>
          gastoAplicaEnMes(g, resumen.mes) &&
          getAlicuotaKey(g) === null &&
          (g.frecuencia ?? "Unico") === "Unico",
      )
      .map((g) => ({
        concepto: g.concepto,
        categoria: g.categoria,
        depto: g.depto,
        monto: calcularMontoGastoMes(g, resumen.cobradoNeto),
      }));
  }, [gastosExtra, gastosExtraItems, resumen.cobradoNeto, resumen.mes]);

  if (!open || !inversor) return null;

  const isPagado = pago.estadoPago === "Pagado";
  const nroComprobante = `LIQ-${resumen.mes.replace("-", "")}-${inversor.id.toUpperCase()}`;

  const handlePrint = () => {
    window.print();
  };

  const handleEnviarSimulado = () => {
    setEnviadoMsg(
      `Comprobante ${nroComprobante} enviado por Email y WhatsApp a ${inversor.nombre}.`,
    );
    setTimeout(() => {
      setEnviadoMsg(null);
    }, 4500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#101828]/50 p-4">
      <style>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          #comprobante-imprimible,
          #comprobante-imprimible * {
            visibility: visible !important;
          }
          #comprobante-imprimible {
            position: fixed !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
            border: none !important;
            box-shadow: none !important;
            padding: 24px !important;
            background: #ffffff !important;
          }
        }
      `}</style>

      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-[#e4e7ec] bg-white shadow-theme-lg">
        {/* Modal Top Bar (no se imprime) */}
        <div className="flex items-center justify-between border-b border-[#e4e7ec] px-5 py-3.5 print:hidden">
          <div>
            <h2 className="font-heading text-base font-semibold text-[#101828]">
              Comprobante de Liquidacion
            </h2>
            <p className="text-xs text-[#667085]">
              Modelo oficial de liquidacion de rentas · {resumen.label}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#667085] hover:bg-gray-100 hover:text-[#101828]"
            aria-label="Cerrar comprobante"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Contenido Scrolleable + Imprimible */}
        <div className="custom-scrollbar flex-1 overflow-y-auto p-5 sm:p-6">
          {enviadoMsg && (
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800 print:hidden">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{enviadoMsg}</span>
            </div>
          )}

          <div
            id="comprobante-imprimible"
            className="space-y-5 rounded-xl border border-[#e4e7ec] bg-white p-6 text-[#101828]"
          >
            {/* Encabezado Documento */}
            <div className="flex flex-col justify-between gap-4 border-b border-[#e4e7ec] pb-4 sm:flex-row sm:items-start">
              <div className="flex items-start gap-4">
                <Image
                  src="/images/los-sauces-logo.png"
                  alt="Los Sauces"
                  width={317}
                  height={207}
                  className="h-12 w-auto shrink-0 object-contain"
                />
                <div>
                  <p className="text-xs font-semibold tracking-wider text-[#465fff] uppercase">
                    Sur Desarrollos · Administracion Pool de Rentas
                  </p>
                  <h3 className="mt-1 font-heading text-lg font-bold text-[#101828]">
                    COMPROBANTE DE LIQUIDACION DE RENTA
                  </h3>
                  <p className="text-xs text-[#667085]">
                    Fideicomiso RDLS 1 · Rincon de los Sauces, Neuquen
                  </p>
                </div>
              </div>
              <div className="text-left sm:text-right">
                <p className="text-xs font-medium text-[#667085]">
                  Comprobante Nro
                </p>
                <p className="font-mono text-sm font-semibold text-[#101828]">
                  {nroComprobante}
                </p>
                <div className="mt-1.5 flex sm:justify-end">
                  <StatusBadge
                    status={isPagado ? "Pagado" : "Pendiente"}
                    label={isPagado ? "Transferido" : "Pendiente"}
                  />
                </div>
              </div>
            </div>

            {/* Datos del Inversor y Periodo */}
            <div className="grid grid-cols-1 gap-4 rounded-xl border border-[#e4e7ec] bg-[#f9fafb] p-4 sm:grid-cols-2">
              <div className="space-y-1.5 text-xs">
                <p className="font-semibold tracking-wide text-[#667085] uppercase">
                  Datos del Beneficiario
                </p>
                <p className="text-sm font-semibold text-[#101828]">
                  {inversor.nombre}
                </p>
                <p className="text-[#344054]">CUIT: {inversor.cuit}</p>
                <p className="text-[#344054]">
                  Unidad Asignada: {inversor.unidad}
                </p>
                <p className="text-[#344054]">
                  Participacion en el Pool:{" "}
                  <span className="font-semibold text-[#101828]">
                    {inversor.porcentaje}%
                  </span>
                </p>
              </div>

              <div className="space-y-1.5 text-xs">
                <p className="font-semibold tracking-wide text-[#667085] uppercase">
                  Periodo y Datos Bancarios
                </p>
                <p className="text-sm font-semibold text-[#101828]">
                  Periodo: {resumen.label}
                </p>
                <p className="text-[#344054]">
                  Criterio Contable: Percibido (Cobranzas acreditadas)
                </p>
                <p className="text-[#344054]">Banco: {inversor.banco}</p>
                <p className="font-mono text-[#344054]">CBU: {inversor.cbu}</p>
                {isPagado && pago.codigoTxn && (
                  <p className="font-medium text-emerald-700">
                    TXN: {pago.codigoTxn} · Fecha: {pago.fechaPago}
                  </p>
                )}
              </div>
            </div>

            {/* Detalle del Pool RDLS 1 */}
            <div>
              <h4 className="mb-2.5 text-xs font-semibold tracking-wide text-[#667085] uppercase">
                Resumen del Pool RDLS 1 ({resumen.label})
              </h4>
              <div className="overflow-hidden rounded-xl border border-[#e4e7ec]">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="border-b border-[#e4e7ec] bg-[#f9fafb] text-xs font-medium text-[#667085]">
                    <tr>
                      <th className="px-4 py-2.5">Concepto</th>
                      <th className="px-4 py-2.5 text-right">Alicuota / Base</th>
                      <th className="px-4 py-2.5 text-right">Importe ARS</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e4e7ec]">
                    <tr>
                      <td className="px-4 py-2.5 font-medium text-[#101828]">
                        Ingresos Cobrados Netos (Criterio Percibido)
                      </td>
                      <td className="px-4 py-2.5 text-right text-[#667085]">
                        {resumen.reservasCobradas} operaciones cobradas
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold text-[#101828]">
                        {formatArs(resumen.cobradoNeto)}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-4 py-2.5 text-[#344054]">
                        Comercializadora y Mantenimiento
                      </td>
                      <td className="px-4 py-2.5 text-right text-[#667085]">
                        {deducciones.comercializadoraMantenimiento}%
                      </td>
                      <td className="px-4 py-2.5 text-right text-red-600">
                        ({formatArs(resumen.deduccionComercializadora)})
                      </td>
                    </tr>
                    <tr>
                      <td className="px-4 py-2.5 text-[#344054]">
                        Honorarios Fiduciario
                      </td>
                      <td className="px-4 py-2.5 text-right text-[#667085]">
                        {deducciones.fiduciario}%
                      </td>
                      <td className="px-4 py-2.5 text-right text-red-600">
                        ({formatArs(resumen.deduccionFiduciario)})
                      </td>
                    </tr>
                    <tr>
                      <td className="px-4 py-2.5 text-[#344054]">
                        Prestadora de Servicios y Seguros
                      </td>
                      <td className="px-4 py-2.5 text-right text-[#667085]">
                        {deducciones.prestadoraServiciosSeguros}%
                      </td>
                      <td className="px-4 py-2.5 text-right text-red-600">
                        ({formatArs(resumen.deduccionServiciosSeguros)})
                      </td>
                    </tr>
                    <tr>
                      <td className="px-4 py-2.5 text-[#344054]">
                        Gastos Fijos del Pool
                      </td>
                      <td className="px-4 py-2.5 text-right text-[#667085]">
                        Mensual / Recurrente
                      </td>
                      <td className="px-4 py-2.5 text-right text-red-600">
                        ({formatArs(resumen.gastosFijos)})
                      </td>
                    </tr>
                    <tr>
                      <td className="px-4 py-2.5 text-[#344054]">
                        Gastos Extraordinarios del Periodo
                      </td>
                      <td className="px-4 py-2.5 text-right text-[#667085]">
                        Comprobantes adjuntos
                      </td>
                      <td className="px-4 py-2.5 text-right text-red-600">
                        ({formatArs(resumen.gastosExtraordinariosUnicos)})
                      </td>
                    </tr>
                    {resolvedGastosExtraItems.map((item, idx) => (
                      <tr
                        key={`${item.concepto}-${idx}`}
                        className="bg-[#fcfcfd]"
                      >
                        <td className="py-1.5 pr-4 pl-8 text-xs text-[#667085]">
                          · {item.concepto}
                        </td>
                        <td className="px-4 py-1.5 text-right text-xs text-[#98a2b3]">
                          {[item.categoria, item.depto]
                            .filter(Boolean)
                            .join(" · ") || "Extraordinario"}
                        </td>
                        <td className="px-4 py-1.5 text-right text-xs text-red-500">
                          ({formatArs(item.monto)})
                        </td>
                      </tr>
                    ))}
                    <tr className="bg-[#f9fafb]">
                      <td className="px-4 py-3 font-semibold text-[#101828]">
                        Total Distribuible del Pool (100%)
                      </td>
                      <td className="px-4 py-3 text-right text-[#667085]">
                        Base de reparto
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-[#101828]">
                        {formatArs(resumen.totalDistribuible)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Cuadro Final Monto del Inversor */}
            <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#c2d6ff] bg-[#ecf3ff] p-4 sm:flex-row sm:items-center">
              <div>
                <p className="text-xs font-medium text-[#465fff]">
                  Liquidacion Neta Correspondiente ({inversor.porcentaje}% del
                  Pool)
                </p>
                <p className="mt-0.5 text-xs text-[#344054]">
                  {isPagado
                    ? `Transferencia acreditada el ${pago.fechaPago ?? ""} (${pago.codigoTxn ?? ""})`
                    : "Pendiente de transferencia bancaria a CBU informada"}
                </p>
              </div>
              <div className="text-left sm:text-right">
                <p className="font-heading text-2xl font-bold text-[#101828]">
                  {formatArs(montoLiquidar)}
                </p>
                <p className="text-[11px] text-[#667085]">Pesos Argentinos (ARS)</p>
              </div>
            </div>

            {/* Comentario adicional */}
            {pago.comentarioAdicional?.trim() && (
              <div className="rounded-lg border border-[#e4e7ec] bg-white px-4 py-3 text-xs text-[#344054]">
                <p className="mb-1 text-[11px] font-semibold tracking-wide text-[#667085] uppercase">
                  Comentario adicional
                </p>
                <p className="whitespace-pre-line leading-relaxed">
                  {pago.comentarioAdicional.trim()}
                </p>
              </div>
            )}

            {/* Nota Cuentas por Cobrar */}
            <div className="rounded-lg border border-[#e4e7ec] bg-[#f9fafb] px-4 py-3 text-xs text-[#667085]">
              <span className="font-semibold text-[#344054]">
                Nota de Cuentas por Cobrar:
              </span>{" "}
              Existen {resumen.reservasPendientes} facturas corporativas pendientes
              de cobro en {resumen.label} por{" "}
              <span className="font-medium text-[#101828]">
                {formatArs(resumen.pendienteCobrar)}
              </span>
              . Bajo el Criterio Percibido, dichos ingresos se incorporaran al
              pool distribuible en el mes de su efectiva acreditacion.
            </div>
          </div>
        </div>

        {/* Footer Acciones (no se imprime) */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e4e7ec] bg-white px-5 py-3.5 print:hidden">
          <ActionButton
            variant="outline"
            size="md"
            icon={<Mail className="h-4 w-4 text-[#465fff]" />}
            onClick={handleEnviarSimulado}
          >
            <span className="flex items-center gap-1.5">
              <span>Enviar por Email y WhatsApp</span>
              <MessageSquare className="h-3.5 w-3.5 text-emerald-600" />
            </span>
          </ActionButton>

          <div className="flex items-center gap-2">
            <ActionButton variant="outline" size="md" onClick={onClose}>
              Cerrar
            </ActionButton>
            <ActionButton
              variant="primary"
              size="md"
              icon={<Printer className="h-4 w-4" />}
              onClick={handlePrint}
            >
              Imprimir / PDF
            </ActionButton>
          </div>
        </div>
      </div>
    </div>
  );
}
