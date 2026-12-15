"use client";

import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  Building2,
  Calendar,
  Download,
  Landmark,
  TrendingUp,
  UserCheck,
} from "lucide-react";
import { useSurData, ResumenPoolMes } from "@/context/SurDataContext";
import { MESES_POOL, MesPool, PagoInversorMes } from "@/data/sur-mock";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  DataTable,
  DataTableColumn,
  RowActionsMenu,
  StatusBadge,
} from "@/components/ui";
import { ComprobanteModal } from "@/components/liquidacion/ComprobanteModal";

interface LiquidacionMensualInversor {
  mes: MesPool;
  label: string;
  shortLabel: string;
  resumen: ResumenPoolMes;
  porcentaje: number;
  montoNeto: number;
  pago: PagoInversorMes;
}

function formatArs(value: number): string {
  return `$${Math.round(value).toLocaleString("es-AR")}`;
}

export default function PortalInversorPage() {
  const {
    selectedMes,
    inversores,
    pagosInversores,
    resumenMes,
    resumenHistorico,
    deducciones,
    reservas,
  } = useSurData();

  const [selectedInversorId, setSelectedInversorId] = useState<string>(
    inversores[0]?.id ?? "inv-01",
  );
  const [comprobanteRow, setComprobanteRow] =
    useState<LiquidacionMensualInversor | null>(null);

  const inversor = useMemo(
    () =>
      inversores.find((i) => i.id === selectedInversorId) ?? inversores[0],
    [inversores, selectedInversorId],
  );

  const liquidacionesMensuales = useMemo<LiquidacionMensualInversor[]>(() => {
    if (!inversor) return [];
    return MESES_POOL.map((m) => {
      const resumen =
        resumenHistorico.find((r) => r.mes === m.id) ?? resumenMes;
      const pago = pagosInversores[m.id]?.[inversor.id] ?? {
        estadoPago: "Pendiente",
        codigoTxn: null,
        fechaPago: null,
      };
      const montoNeto = Math.round(
        resumen.totalDistribuible * (inversor.porcentaje / 100),
      );
      return {
        mes: m.id,
        label: m.label,
        shortLabel: m.shortLabel,
        resumen,
        porcentaje: inversor.porcentaje,
        montoNeto,
        pago,
      };
    });
  }, [inversor, pagosInversores, resumenHistorico, resumenMes]);

  const metrics = useMemo(() => {
    const actual =
      liquidacionesMensuales.find((l) => l.mes === selectedMes) ??
      liquidacionesMensuales[0];
    const acumuladoTrimestre = liquidacionesMensuales.reduce(
      (acc, l) => acc + l.montoNeto,
      0,
    );
    const promedioMensual =
      liquidacionesMensuales.length > 0
        ? acumuladoTrimestre / liquidacionesMensuales.length
        : 0;
    const proyeccionSemestral = Math.round(promedioMensual * 6);
    const proyeccionAnual = Math.round(promedioMensual * 12);

    const cobradoAcumulado = liquidacionesMensuales
      .filter((l) => l.pago.estadoPago === "Pagado")
      .reduce((acc, l) => acc + l.montoNeto, 0);

    return {
      rentaPeriodoActual: actual?.montoNeto ?? 0,
      estadoPeriodoActual: actual?.pago.estadoPago ?? "Pendiente",
      txnPeriodoActual: actual?.pago.codigoTxn ?? null,
      acumuladoTrimestre,
      cobradoAcumulado,
      proyeccionSemestral,
      proyeccionAnual,
    };
  }, [liquidacionesMensuales, selectedMes]);

  // Cuentas por cobrar del pool para transparencia del inversor
  const facturasPendientesMes = useMemo(
    () =>
      reservas.filter(
        (r) => r.mes === selectedMes && r.estado === "Pendiente",
      ),
    [reservas, selectedMes],
  );

  const factorNetoEstimado = Math.max(
    0,
    1 -
      (deducciones.comercializadoraMantenimiento +
        deducciones.fiduciario +
        deducciones.prestadoraServiciosSeguros) /
        100,
  );

  // SVG Bar Chart geometry
  const maxBarValue = Math.max(
    1,
    ...liquidacionesMensuales.map((l) => l.montoNeto),
  );

  // SVG Donut Chart segments for current period pool distribution
  const donutSegments = useMemo(() => {
    const base = Math.max(1, resumenMes.cobradoNeto);
    const items = [
      {
        label: "Neto Distribuible Pool",
        value: resumenMes.totalDistribuible,
        color: "#465fff",
      },
      {
        label: `Comercializadora (${deducciones.comercializadoraMantenimiento}%)`,
        value: resumenMes.deduccionComercializadora,
        color: "#64748b",
      },
      {
        label: `Fiduciario (${deducciones.fiduciario}%)`,
        value: resumenMes.deduccionFiduciario,
        color: "#94a3b8",
      },
      {
        label: `Prestadora / Seguros (${deducciones.prestadoraServiciosSeguros}%)`,
        value: resumenMes.deduccionServiciosSeguros,
        color: "#cbd5e1",
      },
      {
        label: "Gastos Extraordinarios",
        value: resumenMes.gastosExtraordinarios,
        color: "#f59e0b",
      },
    ];

    const circumference = 2 * Math.PI * 42;
    let offset = 0;

    return items.map((item) => {
      const pct = item.value / base;
      const dash = pct * circumference;
      const currentOffset = offset;
      offset += dash;
      return {
        ...item,
        pct: Math.round(pct * 100),
        dash,
        circumference,
        offset: currentOffset,
      };
    });
  }, [resumenMes, deducciones]);

  const columns: DataTableColumn<LiquidacionMensualInversor>[] = [
    {
      key: "periodo",
      header: "Periodo",
      sortValue: (row) => row.mes,
      render: (row) => (
        <div>
          <p className="font-medium text-[#101828]">{row.label}</p>
          <p className="text-xs text-[#667085]">
            {row.resumen.reservasCobradas} cobros acreditados
          </p>
        </div>
      ),
    },
    {
      key: "cobradoPool",
      header: "Ingresos Pool",
      align: "left",
      sortValue: (row) => row.resumen.cobradoNeto,
      render: (row) => (
        <span className="text-[#344054]">
          {formatArs(row.resumen.cobradoNeto)}
        </span>
      ),
    },
    {
      key: "distribuiblePool",
      header: "Distribuible Pool",
      align: "left",
      sortValue: (row) => row.resumen.totalDistribuible,
      render: (row) => (
        <span className="text-[#344054]">
          {formatArs(row.resumen.totalDistribuible)}
        </span>
      ),
    },
    {
      key: "porcentaje",
      header: "% Participacion",
      align: "left",
      sortValue: (row) => row.porcentaje,
      render: (row) => (
        <span className="font-medium text-[#101828]">{row.porcentaje}%</span>
      ),
    },
    {
      key: "montoNeto",
      header: "Mi Renta Neta (ARS)",
      align: "left",
      sortValue: (row) => row.montoNeto,
      render: (row) => (
        <span className="font-heading font-medium text-[#101828]">
          {formatArs(row.montoNeto)}
        </span>
      ),
    },
    {
      key: "estado",
      header: "Estado",
      sortValue: (row) => row.pago.estadoPago,
      render: (row) => (
        <div className="space-y-0.5">
          <StatusBadge
            status={row.pago.estadoPago}
            label={
              row.pago.estadoPago === "Pagado" ? "Transferido" : "Pendiente"
            }
          />
          {row.pago.codigoTxn && (
            <p className="text-[11px] text-[#667085]">
              {row.pago.codigoTxn} · {row.pago.fechaPago}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "acciones",
      header: "Acciones",
      align: "right",
      stickyRight: true,
      draggable: false,
      render: (row) => (
        <RowActionsMenu
          ariaLabel={`Acciones para liquidacion ${row.label}`}
          items={[
            {
              label: "Descargar comprobante",
              icon: <Download className="h-3.5 w-3.5" />,
              onClick: () => setComprobanteRow(row),
              variant: "primary",
            },
            {
              label: "Ver liquidacion del pool",
              icon: <TrendingUp className="h-3.5 w-3.5" />,
              href: "/liquidacion",
            },
          ]}
        />
      ),
    },
  ];

  if (!inversor) return null;

  return (
    <div className="space-y-6">
      {/* Banner Selector Vista Demo Inversor */}
      <Card>
        <CardContent className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#ecf3ff] text-[#465fff]">
              <UserCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-heading text-base font-semibold text-[#101828]">
                  Vista Demo Portal del Inversor
                </h2>
                <StatusBadge status="Confirmado" label="Modo Previsualizacion" />
              </div>
              <p className="mt-0.5 text-xs text-[#667085]">
                Simula el acceso privado de cada inversor para consultar
                rendimientos, cuentas por cobrar y comprobantes oficiales
              </p>
            </div>
          </div>

          <div className="w-full sm:w-72">
            <label
              htmlFor="selector-inversor"
              className="mb-1 block text-xs font-medium text-[#667085]"
            >
              Previsualizar como inversor
            </label>
            <select
              id="selector-inversor"
              value={inversor.id}
              onChange={(e) => setSelectedInversorId(e.target.value)}
              className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm font-medium text-[#101828]"
            >
              {inversores.map((inv) => (
                <option key={inv.id} value={inv.id}>
                  {inv.nombre} ({inv.porcentaje}% · {inv.unidad})
                </option>
              ))}
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Participacion + 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Tarjeta de Participacion del Inversor */}
        <Card className="lg:col-span-4">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Mi Participacion RDLS 1</CardTitle>
              <StatusBadge
                status={metrics.estadoPeriodoActual}
                label={
                  metrics.estadoPeriodoActual === "Pagado"
                    ? "Transferido"
                    : "Pendiente"
                }
              />
            </div>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="flex items-center justify-between border-b border-[#e4e7ec] pb-3">
              <div>
                <p className="text-sm font-medium text-[#101828]">
                  {inversor.nombre}
                </p>
                <p className="text-[#667085]">CUIT {inversor.cuit}</p>
              </div>
              <div className="rounded-lg border border-[#c2d6ff] bg-[#ecf3ff] px-3 py-1.5 text-right">
                <p className="text-[11px] font-medium text-[#465fff]">Cuotaparte</p>
                <p className="font-heading text-base font-semibold text-[#101828]">
                  {inversor.porcentaje}%
                </p>
              </div>
            </div>

            <div className="space-y-2 text-[#344054]">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[#667085]">
                  <Building2 className="h-3.5 w-3.5" />
                  Unidad asignada
                </span>
                <span className="font-medium text-[#101828]">
                  {inversor.unidad}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[#667085]">
                  <Landmark className="h-3.5 w-3.5" />
                  Banco destino
                </span>
                <span className="font-medium text-[#101828]">
                  {inversor.banco}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#667085]">CBU</span>
                <span className="font-mono text-[#101828]">{inversor.cbu}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Resumen Rendimientos Semestral / Anual */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-8">
          <Card>
            <CardContent className="flex h-full flex-col justify-between">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-[#667085]">
                  Renta Neta · {resumenMes.label}
                </p>
                <Calendar className="h-4 w-4 text-[#465fff]" />
              </div>
              <div className="mt-3">
                <p className="font-heading text-2xl font-semibold text-[#101828]">
                  {formatArs(metrics.rentaPeriodoActual)}
                </p>
                <p className="mt-1 text-xs text-[#667085]">
                  {metrics.txnPeriodoActual
                    ? `Acreditado via ${metrics.txnPeriodoActual}`
                    : "Liquidacion en curso bajo Criterio Percibido"}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex h-full flex-col justify-between">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-[#667085]">
                  Acumulado Trimestre (Ago a Oct 2026)
                </p>
                <TrendingUp className="h-4 w-4 text-emerald-600" />
              </div>
              <div className="mt-3">
                <p className="font-heading text-2xl font-semibold text-[#101828]">
                  {formatArs(metrics.acumuladoTrimestre)}
                </p>
                <p className="mt-1 text-xs text-emerald-700">
                  Cobrado efectivo: {formatArs(metrics.cobradoAcumulado)}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex h-full flex-col justify-between">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-[#667085]">
                  Proyeccion Semestral Estimada
                </p>
                <span className="rounded-md bg-[#ecf3ff] px-2 py-0.5 text-[11px] font-medium text-[#465fff]">
                  6 meses
                </span>
              </div>
              <div className="mt-3">
                <p className="font-heading text-2xl font-semibold text-[#101828]">
                  {formatArs(metrics.proyeccionSemestral)}
                </p>
                <p className="mt-1 text-xs text-[#667085]">
                  Estimado segun promedio mensual percibido
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex h-full flex-col justify-between">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-[#667085]">
                  Proyeccion Anual Estimada
                </p>
                <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                  12 meses
                </span>
              </div>
              <div className="mt-3">
                <p className="font-heading text-2xl font-semibold text-[#101828]">
                  {formatArs(metrics.proyeccionAnual)}
                </p>
                <p className="mt-1 text-xs text-[#667085]">
                  Base {inversor.porcentaje}% sobre ocupacion corporativa RDLS 1
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Graficos SVG: Evolucion Mensual del Inversor + Composicion del Pool */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Bar Chart Evolucion Mensual */}
        <Card className="lg:col-span-7">
          <CardHeader>
            <div>
              <CardTitle>Evolucion Mensual de Renta Neta (ARS)</CardTitle>
              <p className="mt-0.5 text-xs text-[#667085]">
                Rendimiento neto acreditado y pendiente para {inversor.nombre}
              </p>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <svg
                viewBox="0 0 480 210"
                className="h-52 w-full"
                role="img"
                aria-label="Grafico de barras de renta mensual del inversor"
              >
                {/* Lineas guia horizontales */}
                {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
                  const y = 165 - ratio * 130;
                  return (
                    <line
                      key={idx}
                      x1="40"
                      y1={y}
                      x2="455"
                      y2={y}
                      stroke="#e4e7ec"
                      strokeDasharray={ratio === 0 ? undefined : "3 3"}
                    />
                  );
                })}

                {liquidacionesMensuales.map((item, idx) => {
                  const barWidth = 68;
                  const gap = 58;
                  const x = 85 + idx * (barWidth + gap);
                  const height = Math.max(
                    8,
                    Math.round((item.montoNeto / maxBarValue) * 128),
                  );
                  const y = 165 - height;
                  const isPaid = item.pago.estadoPago === "Pagado";
                  const isCurrent = item.mes === selectedMes;

                  return (
                    <g key={item.mes}>
                      <rect
                        x={x}
                        y={y}
                        width={barWidth}
                        height={height}
                        rx="6"
                        fill={isPaid ? "#465fff" : "#9cb9ff"}
                        stroke={isCurrent ? "#101828" : "none"}
                        strokeWidth={isCurrent ? 1.5 : 0}
                      />
                      <text
                        x={x + barWidth / 2}
                        y={y - 8}
                        textAnchor="middle"
                        className="fill-[#101828] text-[11px] font-medium"
                      >
                        {formatArs(item.montoNeto)}
                      </text>
                      <text
                        x={x + barWidth / 2}
                        y="186"
                        textAnchor="middle"
                        className="fill-[#344054] text-[11px] font-medium"
                      >
                        {item.shortLabel}
                      </text>
                      <text
                        x={x + barWidth / 2}
                        y="200"
                        textAnchor="middle"
                        className="fill-[#667085] text-[10px]"
                      >
                        {isPaid ? "Transferido" : "Pendiente"}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </CardContent>
        </Card>

        {/* Donut Chart Composicion del Pool */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <div>
              <CardTitle>Distribucion del Pool · {resumenMes.label}</CardTitle>
              <p className="mt-0.5 text-xs text-[#667085]">
                Transparencia sobre ingresos percibidos ({formatArs(resumenMes.cobradoNeto)})
              </p>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col items-center gap-5 sm:flex-row">
            <div className="relative flex shrink-0 items-center justify-center">
              <svg
                width="132"
                height="132"
                viewBox="0 0 112 112"
                role="img"
                aria-label="Grafico circular de distribucion del pool"
              >
                <circle
                  cx="56"
                  cy="56"
                  r="42"
                  fill="none"
                  stroke="#f2f4f7"
                  strokeWidth="14"
                />
                {donutSegments.map((seg) => (
                  <circle
                    key={seg.label}
                    cx="56"
                    cy="56"
                    r="42"
                    fill="none"
                    stroke={seg.color}
                    strokeWidth="14"
                    strokeDasharray={`${seg.dash} ${seg.circumference}`}
                    strokeDashoffset={-seg.offset}
                    transform="rotate(-90 56 56)"
                  />
                ))}
              </svg>
              <div className="absolute text-center">
                <p className="text-[10px] text-[#667085]">Distribuible</p>
                <p className="font-heading text-xs font-semibold text-[#101828]">
                  {resumenMes.cobradoNeto > 0
                    ? `${Math.round((resumenMes.totalDistribuible / resumenMes.cobradoNeto) * 100)}%`
                    : "0%"}
                </p>
              </div>
            </div>

            <div className="w-full space-y-2 text-xs">
              {donutSegments.map((seg) => (
                <div
                  key={seg.label}
                  className="flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: seg.color }}
                    />
                    <span className="text-[#344054]">{seg.label}</span>
                  </div>
                  <span className="font-medium text-[#101828]">
                    {seg.pct}%
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Transparencia Cuentas por Cobrar */}
      <Card>
        <CardHeader>
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-amber-600" />
              <CardTitle>
                Transparencia Cuentas por Cobrar · {resumenMes.label}
              </CardTitle>
            </div>
            <span className="text-xs font-medium text-[#667085]">
              Total pendiente operadoras: {formatArs(resumenMes.pendienteCobrar)}
            </span>
          </div>
        </CardHeader>
        <CardContent>
          {facturasPendientesMes.length === 0 ? (
            <p className="text-xs text-[#667085]">
              Todas las facturas corporativas de {resumenMes.label} se
              encuentran cobradas y liquidadas.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {facturasPendientesMes.map((f) => {
                const cuotaEstimadaInversor = Math.round(
                  f.montoNetoArs *
                    factorNetoEstimado *
                    (inversor.porcentaje / 100),
                );
                return (
                  <div
                    key={f.id}
                    className="flex items-center justify-between rounded-xl border border-[#e4e7ec] bg-[#f9fafb] p-3.5 text-xs"
                  >
                    <div>
                      <p className="font-medium text-[#101828]">
                        {f.empresa} · {f.depto}
                      </p>
                      <p className="mt-0.5 text-[#667085]">
                        {f.facturaNro} · {f.noches} noches ({f.codigo})
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-medium text-[#101828]">
                        {formatArs(f.montoNetoArs)}
                      </p>
                      <p className="mt-0.5 text-[11px] text-amber-700">
                        Tu cuota estimada: {formatArs(cuotaEstimadaInversor)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Tabla de Liquidaciones Mensuales del Inversor */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-heading text-base font-semibold text-[#101828]">
            Historial de Liquidaciones Mensuales
          </h3>
          <span className="text-xs text-[#667085]">
            {inversor.nombre} · {inversor.porcentaje}% del Pool
          </span>
        </div>

        <DataTable
          columns={columns}
          data={liquidacionesMensuales}
          rowKey={(row) => row.mes}
          storageKey="portal_liquidaciones"
          selectable={true}
        />
      </div>

      {/* Modal Comprobante */}
      <ComprobanteModal
        open={Boolean(comprobanteRow)}
        onClose={() => setComprobanteRow(null)}
        inversor={inversor}
        resumen={comprobanteRow?.resumen ?? resumenMes}
        deducciones={deducciones}
        pago={
          comprobanteRow?.pago ?? {
            estadoPago: "Pendiente",
            codigoTxn: null,
            fechaPago: null,
          }
        }
        montoLiquidar={comprobanteRow?.montoNeto ?? 0}
      />
    </div>
  );
}
