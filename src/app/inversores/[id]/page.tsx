"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Bell,
  Building2,
  FileDown,
  FileText,
  Mail,
  Pencil,
  Plus,
  Trash2,
  User,
  Wallet,
  X,
} from "lucide-react";
import {
  calcularMontoGastoMes,
  gastoAplicaEnMes,
  getAlicuotaKey,
  PreferenciaNotificacion,
  ResumenPoolMes,
  useSurData,
} from "@/context/SurDataContext";
import {
  INITIAL_INVERSORES,
  INITIAL_INVERSORES_TORRE_2,
  InversorPool,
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
  FloatingToast,
  FloatingToastVariant,
  QuickNotifyModal,
  RowActionItem,
  RowActionsMenu,
  StatusBadge,
} from "@/components/ui";
import { ComprobanteModal } from "@/components/liquidacion/ComprobanteModal";
import { buildLiquidacionPdf } from "@/lib/generateLiquidacionPdf";
import {
  computeEffectivePoolPct,
  computeTotalSubscribedUnits,
  computeUnitShareInPool,
  matchesUnidadCode,
  parseInvestorUnidadParts,
} from "@/lib/pool-calculations";

interface LiquidacionMensualRow {
  mes: MesPool;
  label: string;
  resumen: ResumenPoolMes;
  totalDistribuible: number;
  porcentaje: number;
  montoLiquidar: number;
  pago: PagoInversorMes;
}

interface UnidadParticipacionRow {
  rowKey: string;
  entry: InversorPool;
  codigo: string;
  fractionPct: number;
  poolPct: number;
  hasLink: boolean;
}

interface DeptoDisponibleOption {
  codigo: string;
  disponible: number;
}

function getInvestorGroupKey(inv: Pick<InversorPool, "cuit" | "email" | "nombre">): string {
  const cuit = (inv.cuit ?? "").trim().toLowerCase();
  if (cuit.length > 0) return `cuit:${cuit}`;
  const email = (inv.email ?? "").trim().toLowerCase();
  if (email.length > 0) return `email:${email}`;
  return `nombre:${(inv.nombre ?? "").trim().toLowerCase()}`;
}

function formatArs(value: number): string {
  return `$${Math.round(value).toLocaleString("es-AR")}`;
}

function formatPeriodoMeses(labels: readonly string[]): string {
  if (labels.length === 0) return "los períodos del pool";
  if (labels.length === 1) return labels[0];
  return `${labels.slice(0, -1).join(", ")} y ${labels[labels.length - 1]}`;
}

export default function InversorDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const inversorId = params?.id ?? "";

  const {
    desarrolloActual,
    setSelectedDesarrollo,
    selectedMes,
    resumenMes,
    deducciones,
    gastosExtra,
    inversores,
    pagosInversores,
    getResumenMes,
    registrarPagoInversor,
    agregarInversor,
    actualizarInversor,
    actualizarPreferenciaInversor,
    eliminarInversores,
  } = useSurData();

  const [toast, setToast] = useState<{
    message: string;
    variant: FloatingToastVariant;
  } | null>(null);
  const [savingPreferencia, setSavingPreferencia] = useState(false);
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
  const [quickNotifyChannel, setQuickNotifyChannel] = useState<
    "mail" | "whatsapp" | null
  >(null);

  const [editOpen, setEditOpen] = useState(false);
  const [editNombre, setEditNombre] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editCuit, setEditCuit] = useState("");
  const [editBanco, setEditBanco] = useState("");
  const [editCbu, setEditCbu] = useState("");

  const [isAddingUnidad, setIsAddingUnidad] = useState(false);
  const [selectedNewUnidad, setSelectedNewUnidad] = useState("");
  const [newFraccionInput, setNewFraccionInput] = useState("");
  const [addingUnidadLoading, setAddingUnidadLoading] = useState(false);
  const [confirmRemoveKey, setConfirmRemoveKey] = useState<string | null>(null);
  const [removingKey, setRemovingKey] = useState<string | null>(null);

  const showToast = useCallback(
    (message: string, variant: FloatingToastVariant = "success") => {
      setToast({ message, variant });
    },
    [],
  );

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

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

  const grupoInversor = useMemo(() => {
    if (!inversor) return [];
    const targetKey = getInvestorGroupKey(inversor);
    return inversores.filter((item) => getInvestorGroupKey(item) === targetKey);
  }, [inversores, inversor]);

  const inversorIdsGrupo = useMemo(
    () => grupoInversor.map((item) => item.id),
    [grupoInversor],
  );

  const unitCandidates = useMemo(
    () =>
      desarrolloActual.unidadesDetalle.length > 0
        ? desarrolloActual.unidadesDetalle
        : desarrolloActual.deptos.map((codigo) => ({ codigo })),
    [desarrolloActual.deptos, desarrolloActual.unidadesDetalle],
  );

  const knownUnitCodes = useMemo(
    () =>
      new Set(
        desarrolloActual.deptos.map((codigo) => codigo.trim().toUpperCase()),
      ),
    [desarrolloActual.deptos],
  );

  const totalSubscribedUnits = useMemo(
    () => computeTotalSubscribedUnits(inversores, unitCandidates),
    [inversores, unitCandidates],
  );

  const entriesWithPool = useMemo(
    () =>
      grupoInversor.map((entry) => {
        const pool = computeEffectivePoolPct(
          entry,
          unitCandidates,
          totalSubscribedUnits,
        );
        return {
          entry,
          exactPct: pool.exactPct,
          displayPct: pool.displayPct,
        };
      }),
    [grupoInversor, totalSubscribedUnits, unitCandidates],
  );

  const porcentajeTotalInversor = useMemo(
    () =>
      Math.round(
        entriesWithPool.reduce((acc, item) => acc + item.displayPct, 0) * 100,
      ) / 100,
    [entriesWithPool],
  );

  const participacionesUnidades = useMemo<UnidadParticipacionRow[]>(() => {
    const rows: UnidadParticipacionRow[] = [];
    for (const entry of grupoInversor) {
      const parts = parseInvestorUnidadParts(entry.unidad, unitCandidates);
      if (parts.length > 0) {
        parts.forEach((part, idx) => {
          rows.push({
            rowKey: `${entry.id}::${part.codigo}::${idx}`,
            entry,
            codigo: part.codigo,
            fractionPct: part.fractionPct,
            poolPct: computeUnitShareInPool(
              part.fractionPct,
              true,
              totalSubscribedUnits,
            ),
            hasLink: knownUnitCodes.has(part.codigo.trim().toUpperCase()),
          });
        });
      } else if (entry.unidad.trim()) {
        rows.push({
          rowKey: `${entry.id}::raw`,
          entry,
          codigo: entry.unidad.trim(),
          fractionPct: 100,
          poolPct: entry.porcentaje,
          hasLink: false,
        });
      }
    }
    return rows;
  }, [grupoInversor, knownUnitCodes, totalSubscribedUnits, unitCandidates]);

  const unidadesLabelList = useMemo(
    () =>
      participacionesUnidades.length > 0
        ? participacionesUnidades
            .map((p) => `${p.fractionPct}% ${p.codigo}`)
            .join(", ")
        : (inversor?.unidad ?? ""),
    [inversor?.unidad, participacionesUnidades],
  );

  const deptosDisponibles = useMemo<DeptoDisponibleOption[]>(() => {
    const ocupadoPorUnidad = new Map<string, number>();
    for (const inv of inversores) {
      const parts = parseInvestorUnidadParts(inv.unidad, unitCandidates);
      for (const part of parts) {
        const key = part.codigo.trim().toUpperCase();
        ocupadoPorUnidad.set(
          key,
          (ocupadoPorUnidad.get(key) ?? 0) + part.fractionPct,
        );
      }
    }

    return desarrolloActual.deptos
      .map((codigo) => {
        const ocupado =
          ocupadoPorUnidad.get(codigo.trim().toUpperCase()) ?? 0;
        const disponible = Math.max(0, Number((100 - ocupado).toFixed(2)));
        return { codigo, disponible };
      })
      .filter((item) => item.disponible > 0)
      .sort((a, b) =>
        a.codigo.localeCompare(b.codigo, undefined, {
          numeric: true,
          sensitivity: "base",
        }),
      );
  }, [desarrolloActual.deptos, inversores, unitCandidates]);

  const historialMensual = useMemo<LiquidacionMensualRow[]>(() => {
    if (!inversor) return [];
    return MESES_POOL.map((mesOpt) => {
      const resumen = getResumenMes(mesOpt.id);
      const mesPagos = pagosInversores[mesOpt.id] ?? {};
      const entryPagos = grupoInversor.map(
        (entry) =>
          mesPagos[entry.id] ?? {
            estadoPago: "Pendiente" as const,
            codigoTxn: null,
            fechaPago: null,
          },
      );
      const allPagado =
        entryPagos.length > 0 &&
        entryPagos.every((p) => p.estadoPago === "Pagado");
      const paidWithTxn = allPagado
        ? entryPagos.find((p) => p.codigoTxn)
        : undefined;

      const montoLiquidar = entriesWithPool.reduce(
        (sum, item) =>
          sum +
          Math.round(
            Math.max(0, resumen.totalDistribuible) * (item.exactPct / 100),
          ),
        0,
      );

      return {
        mes: mesOpt.id,
        label: mesOpt.label,
        resumen,
        totalDistribuible: resumen.totalDistribuible,
        porcentaje: porcentajeTotalInversor,
        montoLiquidar,
        pago: {
          estadoPago: allPagado ? "Pagado" : "Pendiente",
          codigoTxn: allPagado ? (paidWithTxn?.codigoTxn ?? null) : null,
          fechaPago: allPagado ? (paidWithTxn?.fechaPago ?? null) : null,
        },
      };
    });
  }, [
    entriesWithPool,
    getResumenMes,
    grupoInversor,
    inversor,
    pagosInversores,
    porcentajeTotalInversor,
  ]);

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

  const gastosExtraItemsMes = useMemo(
    () =>
      gastosExtra
        .filter(
          (g) =>
            gastoAplicaEnMes(g, resumenMes.mes) &&
            getAlicuotaKey(g) === null &&
            (g.frecuencia ?? "Unico") === "Unico",
        )
        .map((g) => ({
          concepto: g.concepto,
          categoria: g.categoria,
          depto: g.depto,
          monto: calcularMontoGastoMes(g, resumenMes.cobradoNeto),
        })),
    [gastosExtra, resumenMes.cobradoNeto, resumenMes.mes],
  );

  const subtituloHistorial = useMemo(
    () =>
      `Detalle de ${formatPeriodoMeses(MESES_POOL.map((m) => m.label))} bajo Criterio Percibido`,
    [],
  );

  const handleChangePreferencia = async (
    nuevaPreferencia: PreferenciaNotificacion,
  ) => {
    if (!inversor || savingPreferencia) return;
    const actual = inversor.preferenciaNotificacion ?? "ambos";
    if (actual === nuevaPreferencia) return;

    setSavingPreferencia(true);
    const res = await actualizarPreferenciaInversor(
      inversorIdsGrupo,
      nuevaPreferencia,
    );
    setSavingPreferencia(false);

    if (!res.ok) {
      showToast(res.error || "No se pudo guardar la preferencia.", "error");
      return;
    }

    const labelMap: Record<PreferenciaNotificacion, string> = {
      mail: "Mail",
      whatsapp: "WhatsApp",
      ambos: "Ambos",
    };
    showToast(`Preferencia actualizada a ${labelMap[nuevaPreferencia]}.`);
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
    for (const id of inversorIdsGrupo) {
      registrarPagoInversor(id, txnFinal, pagoTarget.mes);
    }
    showToast(
      `Transferencia registrada para ${inversor.nombre} (${pagoTarget.label} · ${pagoBanco} · ${txnFinal}).`,
    );
    setPagoTarget(null);
  };

  const openEditModal = () => {
    if (!inversor) return;
    setEditNombre(inversor.nombre);
    setEditEmail(inversor.email ?? "");
    setEditCuit(inversor.cuit);
    setEditBanco(inversor.banco);
    setEditCbu(inversor.cbu);
    setEditOpen(true);
  };

  const handleGuardarInversor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inversor) return;
    const nombreTrim = editNombre.trim() || inversor.nombre;
    const patch = {
      nombre: nombreTrim,
      email: editEmail.trim(),
      cuit: editCuit.trim(),
      banco: editBanco.trim(),
      cbu: editCbu.trim(),
    };
    for (const id of inversorIdsGrupo) {
      actualizarInversor(id, patch);
    }
    showToast(`Datos de ${nombreTrim} actualizados.`);
    setEditOpen(false);
  };

  const handleDownloadPdf = () => {
    if (!inversor) return;
    const estadoPagoActual = filaMesActual?.pago.estadoPago ?? "Pendiente";
    const { blob, fileName } = buildLiquidacionPdf({
      desarrolloNombre: desarrolloActual.nombre,
      fideicomiso: desarrolloActual.fideicomiso,
      ubicacion: desarrolloActual.ubicacion,
      resumen: resumenMes,
      deducciones,
      inversorNombre: inversor.nombre,
      inversorEmail: inversor.email ?? "",
      banco: inversor.banco,
      cbu: inversor.cbu,
      porcentajeTotal: porcentajeTotalInversor,
      unidadesLabel: unidadesLabelList,
      montoLiquidarTotal: filaMesActual?.montoLiquidar ?? 0,
      estadoPago: estadoPagoActual,
      mailType: estadoPagoActual === "Pagado" ? "cobro" : "liquidacion",
      gastosExtraItems: gastosExtraItemsMes,
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`PDF ${fileName} descargado.`);
  };

  const handleOpenAddUnidad = () => {
    const firstDepto = deptosDisponibles[0];
    setSelectedNewUnidad(firstDepto?.codigo ?? "");
    setNewFraccionInput(
      firstDepto ? String(Math.min(50, firstDepto.disponible)) : "",
    );
    setConfirmRemoveKey(null);
    setIsAddingUnidad(true);
  };

  const selectedDeptoOption = useMemo(
    () =>
      deptosDisponibles.find((d) => d.codigo === selectedNewUnidad) ?? null,
    [deptosDisponibles, selectedNewUnidad],
  );
  const maxDisponible = selectedDeptoOption?.disponible ?? 0;
  const minFraccion = maxDisponible > 0 && maxDisponible < 1 ? 0.01 : 1;
  const parsedFraccion = Number(newFraccionInput.replace(",", "."));
  const exceedsDisponible =
    Number.isFinite(parsedFraccion) && parsedFraccion > maxDisponible;
  const validFraccion =
    selectedDeptoOption !== null &&
    Number.isFinite(parsedFraccion) &&
    parsedFraccion >= minFraccion &&
    parsedFraccion <= maxDisponible;
  const clampedFraccion = validFraccion ? parsedFraccion : 0;
  const poolImpactPreview = computeUnitShareInPool(
    clampedFraccion,
    true,
    totalSubscribedUnits > 0
      ? totalSubscribedUnits + clampedFraccion / 100
      : unitCandidates.length,
  ).toFixed(2);

  const handleConfirmAddUnidad = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !inversor ||
      !selectedNewUnidad ||
      !validFraccion ||
      addingUnidadLoading
    ) {
      return;
    }

    setAddingUnidadLoading(true);
    const poolPct = computeUnitShareInPool(
      parsedFraccion,
      true,
      totalSubscribedUnits,
    );
    const res = await agregarInversor({
      nombre: inversor.nombre,
      email: inversor.email,
      cuit: inversor.cuit,
      banco: inversor.banco,
      cbu: inversor.cbu,
      unidad: `${parsedFraccion}% ${selectedNewUnidad}`,
      porcentaje: poolPct,
    });
    setAddingUnidadLoading(false);

    if (!res.ok) {
      showToast(res.error ?? "No se pudo agregar la unidad.", "error");
      return;
    }

    setIsAddingUnidad(false);
    showToast(
      `Unidad ${selectedNewUnidad} (${parsedFraccion}%) agregada a ${inversor.nombre}.`,
    );
  };

  const handleConfirmRemoveUnidad = async (row: UnidadParticipacionRow) => {
    setRemovingKey(row.rowKey);
    try {
      const segments = row.entry.unidad
        .split(/[+,;]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      const remainingSegments = segments.filter(
        (seg) => !matchesUnidadCode(seg, row.codigo),
      );

      if (remainingSegments.length === 0) {
        const res = await eliminarInversores([row.entry.id]);
        if (!res.ok) {
          showToast(
            res.error ??
              `No se pudo quitar la unidad ${row.codigo} de ${row.entry.nombre}.`,
            "error",
          );
          return;
        }
        showToast(`Unidad ${row.codigo} quitada de ${row.entry.nombre}.`);
        if (row.entry.id === inversor?.id) {
          const sibling = grupoInversor.find((e) => e.id !== row.entry.id);
          if (sibling) {
            router.replace(`/inversores/${sibling.id}`);
          } else {
            router.push("/liquidacion");
          }
        }
        return;
      }

      const nextUnidad = remainingSegments.join(" + ");
      const { displayPct } = computeEffectivePoolPct(
        { unidad: nextUnidad, porcentaje: row.entry.porcentaje },
        unitCandidates,
        totalSubscribedUnits,
      );

      actualizarInversor(row.entry.id, {
        unidad: nextUnidad,
        porcentaje: displayPct,
      });
      showToast(`Unidad ${row.codigo} quitada de ${row.entry.nombre}.`);
    } finally {
      setRemovingKey(null);
      setConfirmRemoveKey(null);
    }
  };

  if (!inversor) {
    return (
      <div className="space-y-6">
        <Link
          href="/liquidacion"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#667085] transition-colors hover:text-[#465fff]"
        >
          <ArrowLeft className="h-4 w-4" />
          Volver a Liquidación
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
                  : "No se encontró un inversor con ese identificador en el desarrollo actual."}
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
                Ir a Liquidación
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
      header: "Período",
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
      header: "% Participación",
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
  const pref = inversor.preferenciaNotificacion ?? "ambos";
  const isMailMuted = pref === "whatsapp";
  const isWhatsappMuted = pref === "mail";
  const prefLabel =
    pref === "mail"
      ? "Canal preferido: Mail"
      : pref === "whatsapp"
        ? "Canal preferido: WhatsApp"
        : "Canales preferidos: Mail y WhatsApp";

  const inversorComprobanteConsolidado: InversorPool = {
    ...inversor,
    unidad: unidadesLabelList,
    porcentaje: porcentajeTotalInversor,
  };

  return (
    <div className="space-y-6">
      <FloatingToast
        message={toast?.message ?? null}
        variant={toast?.variant ?? "success"}
        onClose={() => setToast(null)}
      />

      {/* Perfil del Inversor */}
      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#e4e7ec] bg-white text-[#465fff]">
                <User className="h-5 w-5" />
              </div>
              <div>
                <CardTitle>{inversor.nombre}</CardTitle>
                <p className="mt-0.5 text-xs text-[#667085]">
                  CUIT {inversor.cuit || "Sin informar"}
                  {inversor.email ? ` · ${inversor.email}` : ""}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setQuickNotifyChannel("mail")}
                title={`Enviar mail a ${inversor.nombre} · ${prefLabel}`}
                aria-label={`Notificar por mail a ${inversor.nombre}`}
                className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#e4e7ec] bg-white text-[#667085] transition-colors hover:border-[#d0d5dd] hover:text-[#101828] ${
                  isMailMuted ? "opacity-45 hover:opacity-100" : ""
                }`}
              >
                <Mail className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setQuickNotifyChannel("whatsapp")}
                title={`Enviar WhatsApp a ${inversor.nombre} · ${prefLabel}`}
                aria-label={`Notificar por WhatsApp a ${inversor.nombre}`}
                className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#e4e7ec] bg-white text-[#667085] transition-colors hover:border-emerald-200 hover:text-emerald-700 ${
                  isWhatsappMuted ? "opacity-45 hover:opacity-100" : ""
                }`}
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-3.5 w-3.5"
                  aria-hidden="true"
                >
                  <path d="M3 21l1.65-3.8a9 9 0 1 1 3.4 2.9L3 21" />
                  <path d="M9 10a.5.5 0 0 0 1 0V9a.5.5 0 0 0-1 0v1a5 5 0 0 0 5 5h1a.5.5 0 0 0 0-1h-1a.5.5 0 0 0 0 1" />
                </svg>
              </button>
              <ActionButton
                variant="outline"
                size="sm"
                icon={<FileDown className="h-3.5 w-3.5" />}
                onClick={handleDownloadPdf}
              >
                PDF
              </ActionButton>
              <ActionButton
                variant="outline"
                size="sm"
                icon={<Pencil className="h-3.5 w-3.5" />}
                onClick={openEditModal}
              >
                Editar
              </ActionButton>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          {/* Datos principales en superficie blanca con divisores 1px #e4e7ec */}
          <div className="grid grid-cols-1 divide-y divide-[#e4e7ec] rounded-xl border border-[#e4e7ec] bg-white sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
            <div className="p-3.5">
              <p className="text-xs font-medium text-[#667085]">Desarrollo</p>
              <p className="mt-1 font-heading text-sm font-semibold text-[#101828]">
                {desarrolloActual.nombre}
              </p>
              <p className="mt-0.5 text-[11px] text-[#667085]">
                {desarrolloActual.fideicomiso}
              </p>
            </div>

            <div className="p-3.5 sm:border-l sm:border-[#e4e7ec] lg:border-l-0">
              <p className="text-xs font-medium text-[#667085]">
                Participación en Pool
              </p>
              <p className="mt-1 font-heading text-sm font-semibold text-[#101828]">
                {porcentajeTotalInversor}%
              </p>
              <p className="mt-0.5 text-[11px] text-[#667085]">
                {participacionesUnidades.length}{" "}
                {participacionesUnidades.length === 1 ? "unidad" : "unidades"}{" "}
                asignadas
              </p>
            </div>

            <div className="p-3.5 sm:border-t sm:border-[#e4e7ec] lg:border-t-0">
              <p className="text-xs font-medium text-[#667085]">Banco</p>
              <p className="mt-1 font-heading text-sm font-semibold text-[#101828]">
                {inversor.banco || "Sin informar"}
              </p>
              <p className="mt-0.5 text-[11px] text-[#667085]">
                Cuenta acreditación rentas
              </p>
            </div>

            <div className="p-3.5 sm:border-t sm:border-l sm:border-[#e4e7ec] lg:border-t-0 lg:border-l-0">
              <p className="text-xs font-medium text-[#667085]">
                CBU Informado
              </p>
              <CbuCopyButton
                cbu={inversor.cbu}
                textClassName="text-sm font-semibold text-[#101828]"
                className="mt-1"
              />
              <p className="mt-0.5 text-[11px] text-[#667085]">
                CUIT {inversor.cuit || "Sin informar"}
              </p>
            </div>
          </div>

          {/* Unidades consolidadas */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-[#667085]" />
                <h3 className="text-xs font-semibold uppercase tracking-wide text-[#475467]">
                  Unidades del inversor
                </h3>
              </div>

              {!isAddingUnidad && (
                <ActionButton
                  variant="outline"
                  size="sm"
                  icon={<Plus className="h-3.5 w-3.5" />}
                  disabled={deptosDisponibles.length === 0}
                  onClick={handleOpenAddUnidad}
                >
                  Agregar unidad
                </ActionButton>
              )}
            </div>

            <div className="divide-y divide-[#e4e7ec] rounded-xl border border-[#e4e7ec] bg-white">
              {participacionesUnidades.length === 0 ? (
                <div className="px-4 py-3 text-xs text-[#667085]">
                  Este inversor no tiene unidades asignadas actualmente.
                </div>
              ) : (
                participacionesUnidades.map((item) => {
                  const isConfirming = confirmRemoveKey === item.rowKey;
                  const isRemoving = removingKey === item.rowKey;
                  return (
                    <div
                      key={item.rowKey}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5"
                    >
                      <div className="flex items-center gap-2.5">
                        {item.hasLink ? (
                          <Link
                            href={`/unidades/${encodeURIComponent(item.codigo)}`}
                            className="inline-flex items-center rounded-md border border-[#e4e7ec] bg-white px-2 py-0.5 font-heading text-xs font-semibold text-[#101828] transition-colors hover:border-[#465fff] hover:text-[#465fff]"
                          >
                            {item.codigo}
                          </Link>
                        ) : (
                          <span className="inline-flex items-center rounded-md border border-[#e4e7ec] bg-white px-2 py-0.5 font-heading text-xs font-semibold text-[#101828]">
                            {item.codigo}
                          </span>
                        )}
                        <span className="text-xs text-[#344054]">
                          {item.fractionPct}% de la unidad
                        </span>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="text-xs font-medium text-[#667085]">
                          {item.poolPct}% pool
                        </span>

                        {isConfirming ? (
                          <div className="flex items-center gap-1.5">
                            <span className="text-[11px] font-medium text-rose-600">
                              ¿Quitar?
                            </span>
                            <button
                              type="button"
                              disabled={isRemoving}
                              onClick={() => handleConfirmRemoveUnidad(item)}
                              className="cursor-pointer rounded-md border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-medium text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-50"
                            >
                              {isRemoving ? "Quitando..." : "Confirmar"}
                            </button>
                            <button
                              type="button"
                              disabled={isRemoving}
                              onClick={() => setConfirmRemoveKey(null)}
                              className="cursor-pointer rounded-md border border-[#e4e7ec] bg-white px-2 py-1 text-[11px] font-medium text-[#667085] transition-colors hover:text-[#101828]"
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmRemoveKey(item.rowKey)}
                            aria-label={`Quitar unidad ${item.codigo}`}
                            title={`Quitar unidad ${item.codigo}`}
                            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-transparent text-[#667085] transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}

              {isAddingUnidad && (
                <form
                  onSubmit={handleConfirmAddUnidad}
                  className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-end"
                >
                  <div className="flex-1">
                    <label className="mb-1 block text-[11px] font-medium text-[#344054]">
                      Unidad disponible
                    </label>
                    <select
                      value={selectedNewUnidad}
                      onChange={(e) => {
                        const nextCode = e.target.value;
                        setSelectedNewUnidad(nextCode);
                        const nextOpt = deptosDisponibles.find(
                          (d) => d.codigo === nextCode,
                        );
                        setNewFraccionInput(
                          nextOpt
                            ? String(Math.min(50, nextOpt.disponible))
                            : "",
                        );
                      }}
                      className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-1.5 text-xs text-[#101828] focus:border-[#465fff] focus:outline-none"
                    >
                      {deptosDisponibles.map((d) => (
                        <option key={d.codigo} value={d.codigo}>
                          {d.codigo} ({d.disponible}% disponible)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="w-full sm:w-40">
                    <label className="mb-1 block text-[11px] font-medium text-[#344054]">
                      % de la unidad (máx. {maxDisponible}%)
                    </label>
                    <input
                      type="number"
                      min={minFraccion}
                      max={maxDisponible}
                      step="0.01"
                      value={newFraccionInput}
                      onChange={(e) => setNewFraccionInput(e.target.value)}
                      required
                      className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-1.5 text-xs text-[#101828] focus:border-[#465fff] focus:outline-none"
                    />
                    {exceedsDisponible && (
                      <p className="mt-1 text-[11px] text-rose-600">
                        Máximo disponible: {maxDisponible}%
                      </p>
                    )}
                  </div>

                  <div className="text-[11px] text-[#667085] sm:pb-2">
                    Impacto pool:{" "}
                    <span className="font-medium text-[#101828]">
                      +{poolImpactPreview}%
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <ActionButton
                      type="submit"
                      variant="primary"
                      size="sm"
                      disabled={!validFraccion || addingUnidadLoading}
                    >
                      {addingUnidadLoading ? "Guardando..." : "Guardar"}
                    </ActionButton>
                    <ActionButton
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setIsAddingUnidad(false)}
                    >
                      Cancelar
                    </ActionButton>
                  </div>
                </form>
              )}
            </div>
          </div>

          {/* Preferencia de notificación */}
          <div className="flex flex-col gap-3 rounded-xl border border-[#e4e7ec] bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5">
              <Bell className="mt-0.5 h-4 w-4 shrink-0 text-[#667085]" />
              <div>
                <p className="text-xs font-medium text-[#101828]">
                  Preferencia de notificación
                </p>
                <p className="text-[11px] text-[#667085]">
                  Canal utilizado para enviar comprobantes y avisos de
                  liquidación
                  {grupoInversor.length > 1
                    ? ` (aplica a las ${inversorIdsGrupo.length} fichas de ${inversor.nombre})`
                    : ""}
                </p>
              </div>
            </div>

            <div
              role="radiogroup"
              aria-label="Preferencia de notificación"
              className="inline-flex self-start rounded-lg border border-[#e4e7ec] bg-white p-0.5 sm:self-auto"
            >
              {(
                [
                  { value: "mail", label: "Mail" },
                  { value: "whatsapp", label: "WhatsApp" },
                  { value: "ambos", label: "Ambos" },
                ] as const
              ).map((opt) => {
                const active =
                  (inversor.preferenciaNotificacion ?? "ambos") === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    disabled={savingPreferencia}
                    onClick={() => handleChangePreferencia(opt.value)}
                    className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? "bg-[#465fff] text-white"
                        : "text-[#667085] hover:bg-[#f9fafb] hover:text-[#101828]"
                    } disabled:cursor-not-allowed disabled:opacity-60`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-[#e4e7ec] bg-white p-4">
          <p className="text-xs font-medium text-[#667085]">
            Liquidación mes actual ({resumenMes.label})
          </p>
          <p className="mt-1.5 font-heading text-2xl font-semibold text-[#101828]">
            {formatArs(filaMesActual?.montoLiquidar ?? 0)}
          </p>
          <p className="mt-1 text-xs text-[#667085]">
            {porcentajeTotalInversor}% sobre{" "}
            {formatArs(resumenMes.totalDistribuible)} distribuibles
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
            {mesesTransferidosCount} de {historialMensual.length} períodos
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
              label={estadoActual === "Pagado" ? "Transferido" : "Pendiente"}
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
        <div>
          <h2 className="font-heading text-base font-semibold text-[#101828]">
            Historial de Liquidaciones Mensuales
          </h2>
          <p className="text-xs text-[#667085]">{subtituloHistorial}</p>
        </div>

        <DataTable
          columns={columns}
          data={historialMensual}
          rowKey={(row) => row.mes}
          storageKey="inversor_liquidaciones"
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
                  {inversor.nombre} · {unidadesLabelList} · {pagoTarget.label}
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
              <div className="rounded-xl border border-[#e4e7ec] bg-white p-3.5">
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
                    Código de Transacción (TXN)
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
                aria-label="Cerrar modal de edición"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleGuardarInversor} className="space-y-4 p-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#344054]">
                    Nombre / Razón Social
                  </label>
                  <input
                    type="text"
                    value={editNombre}
                    onChange={(e) => setEditNombre(e.target.value)}
                    required
                    className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828] transition-colors focus:border-[#465fff] focus:outline-none focus:ring-2 focus:ring-[#465fff]/15"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#344054]">
                    Email
                  </label>
                  <input
                    type="email"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828] transition-colors focus:border-[#465fff] focus:outline-none focus:ring-2 focus:ring-[#465fff]/15"
                  />
                </div>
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
        inversor={inversorComprobanteConsolidado}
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

      {/* Modal: Notificación Rápida */}
      <QuickNotifyModal
        open={Boolean(quickNotifyChannel)}
        channel={quickNotifyChannel ?? "mail"}
        recipients={[
          {
            id: inversor.id,
            nombre: inversor.nombre,
            email: inversor.email,
          },
        ]}
        contextLabel={`${desarrolloActual.nombreCorto} · ${resumenMes.label}`}
        defaultSubject={`Liquidación ${resumenMes.label} · ${desarrolloActual.nombreCorto}`}
        defaultMessage={`Hola ${inversor.nombre}, te compartimos el detalle de tu liquidación de ${resumenMes.label} para ${desarrolloActual.nombreCorto}. Cualquier consulta quedamos a disposición.`}
        onClose={() => setQuickNotifyChannel(null)}
        onSent={(summary) => {
          showToast(summary);
          setQuickNotifyChannel(null);
        }}
      />
    </div>
  );
}
