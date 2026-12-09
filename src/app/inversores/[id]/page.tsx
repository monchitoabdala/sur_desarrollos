"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  CreditCard,
  FileText,
  Landmark,
  Pencil,
  Percent,
  User,
  Wallet,
  X,
} from "lucide-react";
import { ResumenPoolMes, useSurData } from "@/context/SurDataContext";
import {
  INITIAL_INVERSORES,
  INITIAL_INVERSORES_TORRE_2,
  MESES_POOL,
  MesPool,
  PagoInversorMes,
} from "@/data/sur-mock";
import {
  ActionButton,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CbuCopyButton,
  DataTable,
  DataTableColumn,
  RowActionItem,
  RowActionsMenu,
  StatusBadge,
} from "@/components/ui";
import { ComprobanteModal } from "@/components/liquidacion/ComprobanteModal";

interface LiquidacionMensualRow {
  mes: MesPool;
  label: string;
  resumen: ResumenPoolMes;
  totalDistribuible: number;
  porcentaje: number;
  montoLiquidar: number;
  pago: PagoInversorMes;
}

function formatArs(value: number): string {
  return `$${Math.round(value).toLocaleString("es-AR")}`;
}

export default function InversorDetailPage() {
  const params = useParams<{ id: string }>();
  const inversorId = params?.id ?? "";

  const {
    desarrolloActual,
    setSelectedDesarrollo,
    selectedMes,
    resumenMes,
    deducciones,
    inversores,
    pagosInversores,
    getResumenMes,
    registrarPagoInversor,
    actualizarInversor,
  } = useSurData();

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [pagoTarget, setPagoTarget] = useState<LiquidacionMensualRow | null>(
    null,
  );
  const [pagoBanco, setPagoBanco] = useState<string>("");
  const [pagoTxn, setPagoTxn] = useState<string>("");
  const [pagoFecha, setPagoFecha] = useState<string>(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [comprobanteTarget, setComprobanteTarget] =
    useState<LiquidacionMensualRow | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [editNombre, setEditNombre] = useState("");
  const [editCuit, setEditCuit] = useState("");
  const [editUnidad, setEditUnidad] = useState("");
  const [editPorcentaje, setEditPorcentaje] = useState("");
  const [editBanco, setEditBanco] = useState("");
  const [editCbu, setEditCbu] = useState("");

  const inversor = useMemo(
    () => inversores.find((item) => item.id === inversorId) ?? null,
    [inversores, inversorId],
  );

  const inversorEnOtroDesarrollo = useMemo(() => {
    if (inversor) return null;
    const todos = [
      ...INITIAL_INVERSORES.map((item) => ({
        ...item,
        desarrolloId: "rdls-1" as const,
      })),
      ...INITIAL_INVERSORES_TORRE_2,
    ];
    return todos.find((item) => item.id === inversorId) ?? null;
  }, [inversor, inversorId]);

  const otrasParticipaciones = useMemo(() => {
    if (!inversor) return [];
    return inversores.filter(
      (item) => item.nombre === inversor.nombre && item.id !== inversor.id,
    );
  }, [inversores, inversor]);

  const porcentajeTotalInversor = useMemo(() => {
    if (!inversor) return 0;
    return (
      inversor.porcentaje +
      otrasParticipaciones.reduce((acc, item) => acc + item.porcentaje, 0)
    );
  }, [inversor, otrasParticipaciones]);

  const historialMensual = useMemo<LiquidacionMensualRow[]>(() => {
    if (!inversor) return [];
    return MESES_POOL.map((mesOpt) => {
      const resumen = getResumenMes(mesOpt.id);
      const pago = pagosInversores[mesOpt.id]?.[inversor.id] ?? {
        estadoPago: "Pendiente",
        codigoTxn: null,
        fechaPago: null,
      };
      return {
        mes: mesOpt.id,
        label: mesOpt.label,
        resumen,
        totalDistribuible: resumen.totalDistribuible,
        porcentaje: inversor.porcentaje,
        montoLiquidar: Math.round(
          resumen.totalDistribuible * (inversor.porcentaje / 100),
        ),
        pago,
      };
    });
  }, [inversor, getResumenMes, pagosInversores]);

  const filaMesActual = useMemo(
    () => historialMensual.find((row) => row.mes === selectedMes) ?? null,
    [historialMensual, selectedMes],
  );

  const totalAcumuladoCobrado = useMemo(
    () =>
      historialMensual
        .filter((row) => row.pago.estadoPago === "Pagado")
        .reduce((acc, row) => acc + row.montoLiquidar, 0),
    [historialMensual],
  );

  const mesesTransferidosCount = useMemo(
    () =>
      historialMensual.filter((row) => row.pago.estadoPago === "Pagado").length,
    [historialMensual],
  );

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 4000);
  };

  const openPagoModal = (row: LiquidacionMensualRow) => {
    if (!inversor) return;
    setPagoTarget(row);
    setPagoBanco(inversor.banco);
    setPagoTxn(`TXN-${Math.floor(90000 + Math.random() * 9999)}`);
    setPagoFecha(new Date().toISOString().slice(0, 10));
  };

  const handleConfirmarPago = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inversor || !pagoTarget) return;
    const txnFinal =
      pagoTxn.trim() || `TXN-${Math.floor(90000 + Math.random() * 9999)}`;
    registrarPagoInversor(inversor.id, txnFinal, pagoTarget.mes);
    showToast(
      `Transferencia registrada para ${inversor.nombre} (${pagoTarget.label} · ${pagoBanco} · ${txnFinal}).`,
    );
    setPagoTarget(null);
  };

  const openEditModal = () => {
    if (!inversor) return;
    setEditNombre(inversor.nombre);
    setEditCuit(inversor.cuit);
    setEditUnidad(inversor.unidad);
    setEditPorcentaje(String(inversor.porcentaje));
    setEditBanco(inversor.banco);
    setEditCbu(inversor.cbu);
    setEditOpen(true);
  };

  const handleGuardarInversor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inversor) return;
    const parsedPorcentaje = Number(editPorcentaje);
    const porcentajeFinal = Number.isFinite(parsedPorcentaje)
      ? Math.max(0, Math.min(100, parsedPorcentaje))
      : inversor.porcentaje;

    const nombreTrim = editNombre.trim();
    actualizarInversor(inversor.id, {
      nombre: nombreTrim || inversor.nombre,
      cuit: editCuit.trim(),
      unidad: editUnidad.trim(),
      porcentaje: porcentajeFinal,
      banco: editBanco.trim(),
      cbu: editCbu.trim(),
    });
    showToast(
      `Datos del inversor ${nombreTrim || inversor.nombre} actualizados.`,
    );
    setEditOpen(false);
  };

  if (!inversor) {
    return (
      <div className="space-y-6">
        <Link
          href="/liquidacion"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#667085] transition-colors hover:text-[#465fff]"
        >
          <ArrowLeft className="h-4 w-4" />
          Volver a Liquidacion
        </Link>

        <Card>
          <CardContent className="flex flex-col items-start gap-4 p-6">
            <div>
              <h1 className="font-heading text-lg font-semibold text-[#101828]">
                {inversorEnOtroDesarrollo
                  ? "El inversor pertenece a otro desarrollo"
                  : "Inversor no encontrado"}
              </h1>
              <p className="mt-1 text-sm text-[#667085]">
                {inversorEnOtroDesarrollo
                  ? `La ficha de ${inversorEnOtroDesarrollo.nombre} (${inversorEnOtroDesarrollo.unidad}) corresponde a otro desarrollo del pool.`
                  : "No se encontro un inversor con ese identificador en el desarrollo actual."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {inversorEnOtroDesarrollo?.desarrolloId && (
                <ActionButton
                  variant="primary"
                  size="md"
                  onClick={() =>
                    setSelectedDesarrollo(
                      inversorEnOtroDesarrollo.desarrolloId ?? "rdls-1",
                    )
                  }
                >
                  Cambiar a su desarrollo
                </ActionButton>
              )}
              <Link
                href="/liquidacion"
                className="inline-flex h-9 items-center justify-center rounded-lg border border-[#e4e7ec] bg-white px-3.5 text-sm font-medium text-[#344054] transition-colors hover:bg-[#f9fafb] hover:text-[#101828]"
              >
                Ir a Liquidacion
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const columns: DataTableColumn<LiquidacionMensualRow>[] = [
    {
      key: "periodo",
      header: "Periodo",
      sortValue: (row) => row.mes,
      render: (row) => (
        <div className="flex items-center gap-2">
          <span className="font-medium text-[#101828]">{row.label}</span>
          {row.mes === selectedMes && (
            <StatusBadge status="Confirmado" label="Mes activo" />
          )}
        </div>
      ),
    },
    {
      key: "totalDistribuible",
      header: "Pool Distribuible",
      align: "left",
      sortValue: (row) => row.totalDistribuible,
      render: (row) => (
        <span className="text-[#344054]">
          {formatArs(row.totalDistribuible)}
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
      key: "montoLiquidar",
      header: "Monto Neto ARS",
      align: "left",
      sortValue: (row) => row.montoLiquidar,
      render: (row) => (
        <span className="font-heading font-medium text-[#101828]">
          {formatArs(row.montoLiquidar)}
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
          {row.pago.estadoPago === "Pagado" && row.pago.codigoTxn && (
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
      render: (row) => {
        const items: RowActionItem[] = [
          ...(row.pago.estadoPago === "Pendiente"
            ? [
                {
                  label: "Registrar pago",
                  icon: <Wallet className="h-3.5 w-3.5" />,
                  variant: "primary" as const,
                  onClick: () => openPagoModal(row),
                },
              ]
            : []),
          {
            label: "Ver comprobante",
            icon: <FileText className="h-3.5 w-3.5" />,
            onClick: () => setComprobanteTarget(row),
          },
        ];

        return (
          <div className="flex justify-end">
            <RowActionsMenu
              items={items}
              ariaLabel={`Acciones para ${row.label}`}
            />
          </div>
        );
      },
    },
  ];

  const estadoActual = filaMesActual?.pago.estadoPago ?? "Pendiente";

  return (
    <div className="space-y-6">
      {toastMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Perfil del Inversor */}
      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#c2d6ff] bg-[#ecf3ff] text-[#465fff]">
                <User className="h-5 w-5" />
              </div>
              <div>
                <CardTitle>{inversor.nombre}</CardTitle>
                <p className="mt-0.5 text-xs text-[#667085]">
                  CUIT {inversor.cuit} · Ficha de beneficiario del pool de rentas
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status="Confirmado" label={inversor.unidad} />
              <StatusBadge
                status="Activo"
                label={`${inversor.porcentaje}% Pool`}
              />
              <ActionButton
                variant="outline"
                size="sm"
                icon={<Pencil className="h-3.5 w-3.5" />}
                onClick={openEditModal}
              >
                Editar inversor
              </ActionButton>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-[#e4e7ec] bg-[#f9fafb] p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-medium text-[#667085]">
                <Building2 className="h-3.5 w-3.5 text-[#465fff]" />
                <span>Unidad Asignada</span>
              </div>
              <p className="mt-1 font-heading text-base font-semibold text-[#101828]">
                {inversor.unidad}
              </p>
              <p className="mt-0.5 text-[11px] text-[#667085]">
                {desarrolloActual.nombre}
              </p>
            </div>

            <div className="rounded-xl border border-[#e4e7ec] bg-[#f9fafb] p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-medium text-[#667085]">
                <Percent className="h-3.5 w-3.5 text-[#465fff]" />
                <span>Participacion en esta Ficha</span>
              </div>
              <p className="mt-1 font-heading text-base font-semibold text-[#101828]">
                {inversor.porcentaje}%
              </p>
              <p className="mt-0.5 text-[11px] text-[#667085]">
                Total en el desarrollo: {porcentajeTotalInversor}%
              </p>
            </div>

            <div className="rounded-xl border border-[#e4e7ec] bg-[#f9fafb] p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-medium text-[#667085]">
                <Landmark className="h-3.5 w-3.5 text-[#465fff]" />
                <span>Banco</span>
              </div>
              <p className="mt-1 font-heading text-base font-semibold text-[#101828]">
                {inversor.banco}
              </p>
              <p className="mt-0.5 text-[11px] text-[#667085]">
                Cuenta acreditacion rentas
              </p>
            </div>

            <div className="rounded-xl border border-[#e4e7ec] bg-[#f9fafb] p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-medium text-[#667085]">
                <CreditCard className="h-3.5 w-3.5 text-[#465fff]" />
                <span>CBU Informado</span>
              </div>
              <CbuCopyButton
                cbu={inversor.cbu}
                textClassName="text-sm font-semibold text-[#101828]"
                className="mt-1"
              />
              <p className="mt-0.5 text-[11px] text-[#667085]">
                CUIT {inversor.cuit}
              </p>
            </div>
          </div>

          {otrasParticipaciones.length > 0 && (
            <div className="flex flex-col gap-2 rounded-xl border border-[#e4e7ec] bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-medium text-[#101828]">
                  Otras participaciones de {inversor.nombre} en{" "}
                  {desarrolloActual.nombreCorto}
                </p>
                <p className="text-[11px] text-[#667085]">
                  Participacion consolidada en el fideicomiso:{" "}
                  {porcentajeTotalInversor}%
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {otrasParticipaciones.map((otra) => (
                  <Link
                    key={otra.id}
                    href={`/inversores/${otra.id}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#c2d6ff] bg-[#ecf3ff] px-3 py-1.5 text-xs font-medium text-[#465fff] transition-colors hover:bg-[#dce8ff]"
                  >
                    <span>{otra.unidad}</span>
                    <span>({otra.porcentaje}%)</span>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-[#c2d6ff] bg-[#ecf3ff] p-4">
          <p className="text-xs font-medium text-[#465fff]">
            Liquidacion mes actual ({resumenMes.label})
          </p>
          <p className="mt-1.5 font-heading text-2xl font-semibold text-[#101828]">
            {formatArs(filaMesActual?.montoLiquidar ?? 0)}
          </p>
          <p className="mt-1 text-xs text-[#344054]">
            {inversor.porcentaje}% sobre {formatArs(resumenMes.totalDistribuible)}{" "}
            distribuibles
          </p>
        </div>

        <div className="rounded-xl border border-[#e4e7ec] bg-white p-4">
          <p className="text-xs font-medium text-[#667085]">
            Total acumulado cobrado en el pool
          </p>
          <p className="mt-1.5 font-heading text-2xl font-semibold text-[#101828]">
            {formatArs(totalAcumuladoCobrado)}
          </p>
          <p className="mt-1 text-xs text-[#667085]">
            {mesesTransferidosCount} de {historialMensual.length} periodos
            transferidos
          </p>
        </div>

        <div className="rounded-xl border border-[#e4e7ec] bg-white p-4">
          <p className="text-xs font-medium text-[#667085]">
            Estado actual ({resumenMes.label})
          </p>
          <div className="mt-2 flex items-center gap-2">
            <StatusBadge
              status={estadoActual}
              label={
                estadoActual === "Pagado" ? "Transferido" : "Pendiente"
              }
            />
          </div>
          <p className="mt-2 text-xs text-[#667085]">
            {estadoActual === "Pagado" && filaMesActual?.pago.codigoTxn
              ? `${filaMesActual.pago.codigoTxn} · Acreditado el ${filaMesActual.pago.fechaPago ?? ""}`
              : "Pendiente de transferencia a CBU informada"}
          </p>
        </div>
      </div>

      {/* Historial Mensual de Liquidaciones */}
      <div className="space-y-3">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-heading text-base font-semibold text-[#101828]">
              Historial de Liquidaciones Mensuales
            </h2>
            <p className="text-xs text-[#667085]">
              Detalle de Agosto, Septiembre y Octubre 2026 bajo Criterio
              Percibido
            </p>
          </div>
        </div>

        <DataTable
          columns={columns}
          data={historialMensual}
          rowKey={(row) => row.mes}
          storageKey="inversor_liquidaciones"
          selectable
          emptyText="No hay liquidaciones registradas para este inversor."
        />
      </div>

      {/* Modal: Registrar Pago Inversor */}
      {pagoTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#101828]/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-[#e4e7ec] bg-white shadow-theme-lg">
            <div className="flex items-center justify-between border-b border-[#e4e7ec] px-5 py-4">
              <div>
                <h2 className="font-heading text-base font-semibold text-[#101828]">
                  Registrar Transferencia a Inversor
                </h2>
                <p className="text-xs text-[#667085]">
                  {inversor.nombre} · {inversor.unidad} · {pagoTarget.label}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPagoTarget(null)}
                className="rounded-lg p-1.5 text-[#667085] hover:bg-gray-100 hover:text-[#101828]"
                aria-label="Cerrar modal de pago"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmarPago} className="space-y-4 p-5">
              <div className="rounded-xl border border-[#e4e7ec] bg-[#f9fafb] p-3.5">
                <div className="flex items-center justify-between text-xs text-[#667085]">
                  <span>
                    Monto Neto a Transferir ({pagoTarget.porcentaje}%)
                  </span>
                  <span className="font-heading text-base font-semibold text-[#101828]">
                    {formatArs(pagoTarget.montoLiquidar)}
                  </span>
                </div>
                <p className="mt-1 font-mono text-xs text-[#344054]">
                  CBU destino: {inversor.cbu}
                </p>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#344054]">
                  Banco Emisor / Destino
                </label>
                <input
                  type="text"
                  value={pagoBanco}
                  onChange={(e) => setPagoBanco(e.target.value)}
                  required
                  className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828]"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#344054]">
                    Codigo de Transaccion (TXN)
                  </label>
                  <input
                    type="text"
                    value={pagoTxn}
                    onChange={(e) => setPagoTxn(e.target.value)}
                    placeholder="Ej. TXN-94501"
                    required
                    className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 font-mono text-sm text-[#101828]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#344054]">
                    Fecha de Transferencia
                  </label>
                  <input
                    type="date"
                    value={pagoFecha}
                    onChange={(e) => setPagoFecha(e.target.value)}
                    required
                    className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-[#e4e7ec] pt-4">
                <ActionButton
                  variant="outline"
                  size="md"
                  onClick={() => setPagoTarget(null)}
                >
                  Cancelar
                </ActionButton>
                <ActionButton type="submit" variant="primary" size="md">
                  Confirmar Transferencia
                </ActionButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Editar Inversor */}
      {editOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#101828]/50 p-4">
          <div className="w-full max-w-lg rounded-xl border border-[#e4e7ec] bg-white shadow-theme-lg">
            <div className="flex items-center justify-between border-b border-[#e4e7ec] px-5 py-4">
              <div>
                <h2 className="font-heading text-base font-semibold text-[#101828]">
                  Editar inversor
                </h2>
                <p className="text-xs text-[#667085]">
                  {inversor.nombre} · {desarrolloActual.nombreCorto}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="rounded-lg p-1.5 text-[#667085] transition-colors hover:bg-gray-100 hover:text-[#101828]"
                aria-label="Cerrar modal de edicion"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleGuardarInversor} className="space-y-4 p-5">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#344054]">
                  Nombre / Razon Social
                </label>
                <input
                  type="text"
                  value={editNombre}
                  onChange={(e) => setEditNombre(e.target.value)}
                  required
                  className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828] transition-colors focus:border-[#465fff] focus:outline-none focus:ring-2 focus:ring-[#465fff]/15"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#344054]">
                    CUIT / DNI
                  </label>
                  <input
                    type="text"
                    value={editCuit}
                    onChange={(e) => setEditCuit(e.target.value)}
                    required
                    className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 font-mono text-sm text-[#101828] transition-colors focus:border-[#465fff] focus:outline-none focus:ring-2 focus:ring-[#465fff]/15"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#344054]">
                    Unidad / Fraccion
                  </label>
                  <input
                    type="text"
                    value={editUnidad}
                    onChange={(e) => setEditUnidad(e.target.value)}
                    required
                    className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828] transition-colors focus:border-[#465fff] focus:outline-none focus:ring-2 focus:ring-[#465fff]/15"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#344054]">
                    % Participacion
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.01"
                    value={editPorcentaje}
                    onChange={(e) => setEditPorcentaje(e.target.value)}
                    required
                    className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828] transition-colors focus:border-[#465fff] focus:outline-none focus:ring-2 focus:ring-[#465fff]/15"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#344054]">
                    Banco
                  </label>
                  <input
                    type="text"
                    value={editBanco}
                    onChange={(e) => setEditBanco(e.target.value)}
                    required
                    className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828] transition-colors focus:border-[#465fff] focus:outline-none focus:ring-2 focus:ring-[#465fff]/15"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#344054]">
                  CBU / CVU
                </label>
                <input
                  type="text"
                  value={editCbu}
                  onChange={(e) => setEditCbu(e.target.value)}
                  required
                  className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 font-mono text-sm text-[#101828] transition-colors focus:border-[#465fff] focus:outline-none focus:ring-2 focus:ring-[#465fff]/15"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-[#e4e7ec] pt-4">
                <ActionButton
                  variant="outline"
                  size="md"
                  onClick={() => setEditOpen(false)}
                >
                  Cancelar
                </ActionButton>
                <ActionButton type="submit" variant="primary" size="md">
                  Guardar cambios
                </ActionButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Ver Comprobante */}
      <ComprobanteModal
        open={Boolean(comprobanteTarget)}
        onClose={() => setComprobanteTarget(null)}
        inversor={inversor}
        resumen={comprobanteTarget?.resumen ?? resumenMes}
        deducciones={deducciones}
        pago={
          comprobanteTarget?.pago ?? {
            estadoPago: "Pendiente",
            codigoTxn: null,
            fechaPago: null,
          }
        }
        montoLiquidar={comprobanteTarget?.montoLiquidar ?? 0}
      />
    </div>
  );
}
