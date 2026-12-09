"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  Calendar,
  CheckCircle2,
  ExternalLink,
  Layers,
  Maximize2,
  Pencil,
  Users,
  X,
} from "lucide-react";
import { useSurData } from "@/context/SurDataContext";
import {
  EstadoEtapaUnidad,
  MESES_POOL,
  ReservaFactura,
  UnidadDetalle,
} from "@/data/sur-mock";
import {
  ActionButton,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  DataTable,
  DataTableColumn,
  FilterBar,
  FilterBarSelectConfig,
  FilterBarTab,
  RowActionsMenu,
  StatusBadge,
} from "@/components/ui";

type EstadoTab = "Todas" | "Cobrado" | "Pendiente";

const PAGE_SIZE = 10;

const TIPOLOGIA_PRESETS = [
  "1 Ambiente",
  "2 Ambientes",
  "3 Ambientes",
] as const;

type TipologiaOption = (typeof TIPOLOGIA_PRESETS)[number] | "Custom";

interface InversorVinculado {
  id: string;
  nombre: string;
  fraccionLabel: string;
  porcentajeUnidadEnPool: number;
  porcentajeTotalInversor: number;
  banco: string;
}

function matchesUnidad(unidadText: string, depto: string): boolean {
  const escaped = depto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(`(^|[^A-Za-z0-9])${escaped}([^A-Za-z0-9]|$)`, "i");
  return regex.test(unidadText);
}

function extractFraccionLabel(unidadText: string): string {
  const pctMatch = unidadText.match(/(\d+(?:[.,]\d+)?%)/);
  if (pctMatch) {
    return `${pctMatch[1]} de la unidad`;
  }
  if (/completo/i.test(unidadText)) {
    return "100% de la unidad";
  }
  return "Titularidad compartida";
}

function extractPorcentajeUnidad(unidadText: string): number {
  const pctMatch = unidadText.match(/(\d+(?:[.,]\d+)?)\s*%/);
  if (pctMatch) {
    const parsed = Number(pctMatch[1].replace(",", "."));
    return Number.isFinite(parsed) ? parsed : 100;
  }
  return 100;
}

function parsePiso(depto: string): string {
  const match = depto.match(/^(\d+)/);
  return match ? `Piso ${match[1]}` : "Sin piso";
}

function formatArs(value: number): string {
  return `$${Math.round(value).toLocaleString("es-AR")}`;
}

export default function UnidadDetallePage() {
  const params = useParams<{ codigo: string }>();
  const rawCodigo = decodeURIComponent(params?.codigo ?? "").trim();

  const {
    desarrolloActual,
    inversores,
    reservas,
    marcarCobrado,
    getUnidadDetalle,
    actualizarUnidad,
  } = useSurData();

  const [activeTab, setActiveTab] = useState<EstadoTab>("Todas");
  const [search, setSearch] = useState("");
  const [mesFilter, setMesFilter] = useState("");
  const [page, setPage] = useState(1);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [pisoInput, setPisoInput] = useState("");
  const [tipologiaOption, setTipologiaOption] =
    useState<TipologiaOption>("1 Ambiente");
  const [customTipologia, setCustomTipologia] = useState("");
  const [m2Input, setM2Input] = useState("");
  const [estadoInput, setEstadoInput] =
    useState<EstadoEtapaUnidad>("Activa en Pool");
  const [formError, setFormError] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  const resolvedCodigo = useMemo(
    () =>
      desarrolloActual.deptos.find(
        (d) => d.toLowerCase() === rawCodigo.toLowerCase(),
      ) ?? null,
    [desarrolloActual.deptos, rawCodigo],
  );

  const unitReservas = useMemo(() => {
    if (!resolvedCodigo) return [];
    return reservas
      .filter((r) => r.depto === resolvedCodigo)
      .sort((a, b) => b.fechaEmision.localeCompare(a.fechaEmision));
  }, [reservas, resolvedCodigo]);

  const unitSpecs = useMemo(() => {
    if (!resolvedCodigo) return null;
    const detalle: UnidadDetalle | undefined = getUnidadDetalle(resolvedCodigo);
    const tieneReservasHistoricas = unitReservas.length > 0;
    const estadoEtapa: EstadoEtapaUnidad = detalle
      ? detalle.estadoEtapa
      : desarrolloActual.estado === "Activo" || tieneReservasHistoricas
        ? "Activa en Pool"
        : "En construccion";

    const parsedPisoMatch = resolvedCodigo.match(/^(\d+)/);
    const pisoNumero = detalle
      ? detalle.piso
      : parsedPisoMatch
        ? Number(parsedPisoMatch[1])
        : 0;

    return {
      codigo: resolvedCodigo,
      piso: detalle ? `Piso ${detalle.piso}` : parsePiso(resolvedCodigo),
      pisoNumero,
      tipologia: detalle?.tipologia ?? "Departamento",
      m2: detalle?.m2 ?? 42,
      estadoEtapa,
    };
  }, [
    desarrolloActual.estado,
    getUnidadDetalle,
    resolvedCodigo,
    unitReservas.length,
  ]);

  const inversoresVinculados = useMemo<InversorVinculado[]>(() => {
    if (!resolvedCodigo) return [];
    const list: InversorVinculado[] = [];
    for (const inv of inversores) {
      if (!matchesUnidad(inv.unidad, resolvedCodigo)) continue;
      const deptosCubiertos = desarrolloActual.deptos.filter((d) =>
        matchesUnidad(inv.unidad, d),
      ).length;
      const divisor = Math.max(1, deptosCubiertos);
      const porcentajeUnidadEnPool = Number(
        (inv.porcentaje / divisor).toFixed(2),
      );
      list.push({
        id: inv.id,
        nombre: inv.nombre,
        fraccionLabel: extractFraccionLabel(inv.unidad),
        porcentajeUnidadEnPool,
        porcentajeTotalInversor: inv.porcentaje,
        banco: inv.banco,
      });
    }
    return list;
  }, [inversores, desarrolloActual.deptos, resolvedCodigo]);

  const totalPorcentajePool = useMemo(
    () =>
      Number(
        inversoresVinculados
          .reduce((acc, item) => acc + item.porcentajeUnidadEnPool, 0)
          .toFixed(2),
      ),
    [inversoresVinculados],
  );

  const { porcentajeComprado, tieneFideicomiso } = useMemo(() => {
    if (!resolvedCodigo) {
      return { porcentajeComprado: 0, tieneFideicomiso: false };
    }
    let sumComprado = 0;
    let fideicomiso = false;
    for (const inv of inversores) {
      if (!matchesUnidad(inv.unidad, resolvedCodigo)) continue;
      if (inv.nombre.trim().toLowerCase().startsWith("fideicomiso")) {
        fideicomiso = true;
      }
      sumComprado += extractPorcentajeUnidad(inv.unidad);
    }
    return {
      porcentajeComprado: Math.min(
        100,
        Math.max(0, Number(sumComprado.toFixed(1))),
      ),
      tieneFideicomiso: fideicomiso,
    };
  }, [inversores, resolvedCodigo]);

  const resumenUnidad = useMemo(() => {
    const totalNoches = unitReservas.reduce((acc, r) => acc + r.noches, 0);
    const totalFacturado = unitReservas.reduce(
      (acc, r) => acc + r.montoNetoArs,
      0,
    );
    const totalCobrado = unitReservas
      .filter((r) => r.estado === "Cobrado")
      .reduce((acc, r) => acc + r.montoNetoArs, 0);
    const pendientes = unitReservas.filter(
      (r) => r.estado === "Pendiente",
    ).length;
    return { totalNoches, totalFacturado, totalCobrado, pendientes };
  }, [unitReservas]);

  const tabs: FilterBarTab[] = useMemo(() => {
    const cobradas = unitReservas.filter((r) => r.estado === "Cobrado").length;
    const pendientes = unitReservas.filter(
      (r) => r.estado === "Pendiente",
    ).length;
    return [
      { key: "Todas", label: "Todas", count: unitReservas.length },
      { key: "Cobrado", label: "Cobrado", count: cobradas },
      { key: "Pendiente", label: "Pendiente", count: pendientes },
    ];
  }, [unitReservas]);

  const filters: FilterBarSelectConfig[] = [
    {
      key: "mes",
      label: "Periodo",
      value: mesFilter,
      onChange: (val) => {
        setMesFilter(val);
        setPage(1);
      },
      options: MESES_POOL.map((m) => ({ value: m.id, label: m.label })),
      allLabel: "Todos los meses",
    },
  ];

  const filteredReservas = useMemo(() => {
    const q = search.trim().toLowerCase();
    return unitReservas.filter((row) => {
      if (activeTab !== "Todas" && row.estado !== activeTab) return false;
      if (mesFilter && row.mes !== mesFilter) return false;
      if (q) {
        const haystack = [
          row.codigo,
          row.facturaNro,
          row.empresa,
          row.huesped,
          row.origen,
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [unitReservas, activeTab, mesFilter, search]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredReservas.length / PAGE_SIZE),
  );
  const safePage = Math.min(page, totalPages);

  const paginatedReservas = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredReservas.slice(start, start + PAGE_SIZE);
  }, [filteredReservas, safePage]);

  const handleMarcarCobrado = (row: ReservaFactura) => {
    marcarCobrado(row.id);
    showToast(
      `Factura ${row.facturaNro} (${row.empresa}) marcada como cobrada.`,
    );
  };

  const openEditModal = () => {
    if (!unitSpecs) return;
    setPisoInput(String(unitSpecs.pisoNumero));
    const matchedPreset = TIPOLOGIA_PRESETS.find(
      (preset) => preset.toLowerCase() === unitSpecs.tipologia.trim().toLowerCase(),
    );
    if (matchedPreset) {
      setTipologiaOption(matchedPreset);
      setCustomTipologia("");
    } else {
      setTipologiaOption("Custom");
      setCustomTipologia(unitSpecs.tipologia);
    }
    setM2Input(String(unitSpecs.m2));
    setEstadoInput(unitSpecs.estadoEtapa);
    setFormError(null);
    setEditModalOpen(true);
  };

  const closeEditModal = () => {
    setEditModalOpen(false);
    setFormError(null);
  };

  const handleSaveUnidad = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolvedCodigo) return;

    const parsedPiso = Number(pisoInput);
    if (!Number.isFinite(parsedPiso) || parsedPiso < 0) {
      setFormError("Ingresa un numero de piso valido (0 o mayor).");
      return;
    }

    const parsedM2 = Number(m2Input);
    if (!Number.isFinite(parsedM2) || parsedM2 < 1) {
      setFormError("Ingresa una superficie valida mayor a 0 m2.");
      return;
    }

    const resolvedTipologia =
      tipologiaOption === "Custom" ? customTipologia.trim() : tipologiaOption;
    if (!resolvedTipologia) {
      setFormError("Ingresa una tipologia personalizada.");
      return;
    }

    actualizarUnidad(resolvedCodigo, {
      piso: Math.round(parsedPiso),
      tipologia: resolvedTipologia,
      m2: Math.round(parsedM2),
      estadoEtapa: estadoInput,
    });
    closeEditModal();
    showToast(`Unidad ${resolvedCodigo} actualizada correctamente.`);
  };

  const columns: DataTableColumn<ReservaFactura>[] = [
    {
      key: "reserva",
      header: "Reserva / Factura",
      sortValue: (row) => row.codigo,
      render: (row) => {
        const mesLabel =
          MESES_POOL.find((m) => m.id === row.mes)?.shortLabel ?? row.mes;
        return (
          <div>
            <div className="flex items-center gap-2">
              <span className="font-medium text-[#101828]">{row.codigo}</span>
              <span className="text-xs text-[#667085]">{row.facturaNro}</span>
            </div>
            <p className="mt-0.5 text-xs text-[#667085]">
              {mesLabel} · Emision {row.fechaEmision}
            </p>
          </div>
        );
      },
    },
    {
      key: "empresa",
      header: "Operadora / Huesped",
      sortValue: (row) => row.empresa,
      render: (row) => (
        <div>
          <p className="font-medium text-[#101828]">{row.empresa}</p>
          <p className="mt-0.5 text-xs text-[#667085]">{row.huesped}</p>
        </div>
      ),
    },
    {
      key: "estadia",
      header: "Estadia / Origen",
      sortValue: (row) => row.noches,
      render: (row) => (
        <div>
          <p className="font-medium text-[#101828] tabular-nums">
            {row.noches} noches
          </p>
          <p className="mt-0.5 text-xs text-[#667085]">{row.origen}</p>
        </div>
      ),
    },
    {
      key: "monto",
      header: "Importe Neto",
      align: "left",
      sortValue: (row) => row.montoNetoArs,
      render: (row) => (
        <div className="text-left">
          <p className="font-medium text-[#101828] tabular-nums">
            {formatArs(row.montoNetoArs)}
          </p>
          {row.moneda === "USD" ? (
            <p className="mt-0.5 text-xs text-[#667085] tabular-nums">
              USD {row.montoOriginal.toLocaleString("es-AR")} · TC $
              {row.tipoCambio.toLocaleString("es-AR")}
            </p>
          ) : (
            <p className="mt-0.5 text-xs text-[#667085]">Moneda ARS</p>
          )}
        </div>
      ),
    },
    {
      key: "estado",
      header: "Estado",
      sortValue: (row) => row.estado,
      render: (row) => (
        <div>
          <StatusBadge status={row.estado} />
          {row.fechaCobro && (
            <p className="mt-1 text-xs text-[#667085]">
              Cobrado {row.fechaCobro}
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
          ariaLabel={`Acciones para reserva ${row.codigo}`}
          items={[
            ...(row.estado === "Pendiente"
              ? [
                  {
                    label: "Marcar cobrado",
                    icon: <CheckCircle2 className="h-3.5 w-3.5" />,
                    onClick: () => handleMarcarCobrado(row),
                    variant: "primary" as const,
                  },
                ]
              : []),
            {
              label: "Ver en facturacion",
              icon: <ExternalLink className="h-3.5 w-3.5" />,
              href: "/facturacion",
            },
          ]}
        />
      ),
    },
  ];

  if (!unitSpecs) {
    return (
      <div className="space-y-6">
        <Link
          href="/unidades"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#667085] transition-colors hover:text-[#101828]"
        >
          <ArrowLeft className="h-4 w-4" />
          Volver a Unidades
        </Link>

        <Card>
          <CardContent className="p-8 text-center">
            <h2 className="font-heading text-lg font-semibold text-[#101828]">
              Unidad no encontrada
            </h2>
            <p className="mt-2 text-sm text-[#667085]">
              No se encontro el departamento {rawCodigo || "-"} en{" "}
              {desarrolloActual.nombre}.
            </p>
            <div className="mt-5">
              <Link
                href="/unidades"
                className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#465fff] px-4 text-sm font-medium text-white transition-colors hover:bg-[#3641f5]"
              >
                <ArrowLeft className="h-4 w-4" />
                Ir al listado de unidades
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed right-6 bottom-6 z-50 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-white px-4 py-3 text-sm font-medium text-[#101828] shadow-theme-lg">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Unit Header & Specs Card */}
      <Card>
        <CardContent className="p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-4">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-[#c2d6ff] bg-[#ecf3ff] font-heading text-lg font-semibold text-[#465fff]">
                {unitSpecs.codigo}
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="font-heading text-xl font-semibold text-[#101828]">
                    {unitSpecs.codigo}
                  </h1>
                  <StatusBadge
                    status={unitSpecs.estadoEtapa}
                    variant={
                      unitSpecs.estadoEtapa === "Activa en Pool"
                        ? "success"
                        : "warning"
                    }
                  />
                  <ActionButton
                    variant="outline"
                    size="sm"
                    icon={<Pencil className="h-3.5 w-3.5" />}
                    onClick={openEditModal}
                  >
                    Editar unidad
                  </ActionButton>
                </div>
                <p className="mt-1 text-sm text-[#667085]">
                  {desarrolloActual.nombre} · {desarrolloActual.ubicacion}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-[#e4e7ec] bg-[#f9fafb] px-3.5 py-2.5">
                <p className="text-[11px] font-medium text-[#667085]">
                  Reservas Totales
                </p>
                <p className="mt-1 font-heading text-base font-semibold text-[#101828] tabular-nums">
                  {unitReservas.length}
                </p>
              </div>
              <div className="rounded-lg border border-[#e4e7ec] bg-[#f9fafb] px-3.5 py-2.5">
                <p className="text-[11px] font-medium text-[#667085]">
                  Noches Acumuladas
                </p>
                <p className="mt-1 font-heading text-base font-semibold text-[#101828] tabular-nums">
                  {resumenUnidad.totalNoches}
                </p>
              </div>
              <div className="rounded-lg border border-[#e4e7ec] bg-[#f9fafb] px-3.5 py-2.5">
                <p className="text-[11px] font-medium text-[#667085]">
                  Facturado Historico
                </p>
                <p className="mt-1 font-heading text-base font-semibold text-[#101828] tabular-nums">
                  {formatArs(resumenUnidad.totalFacturado)}
                </p>
              </div>
              <div className="rounded-lg border border-[#e4e7ec] bg-[#f9fafb] px-3.5 py-2.5">
                <p className="text-[11px] font-medium text-[#667085]">
                  Cobrado Neto
                </p>
                <p className="mt-1 font-heading text-base font-semibold text-emerald-700 tabular-nums">
                  {formatArs(resumenUnidad.totalCobrado)}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-4 border-t border-[#e4e7ec] pt-5 sm:grid-cols-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#e4e7ec] bg-[#f9fafb] text-[#465fff]">
                <Building2 className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs text-[#667085]">Codigo / Piso</p>
                <p className="text-sm font-medium text-[#101828]">
                  {unitSpecs.codigo} · {unitSpecs.piso}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#e4e7ec] bg-[#f9fafb] text-[#465fff]">
                <Layers className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs text-[#667085]">Tipologia</p>
                <p className="text-sm font-medium text-[#101828]">
                  {unitSpecs.tipologia}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#e4e7ec] bg-[#f9fafb] text-[#465fff]">
                <Maximize2 className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs text-[#667085]">Superficie</p>
                <p className="text-sm font-medium text-[#101828] tabular-nums">
                  {unitSpecs.m2} m²
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#e4e7ec] bg-[#f9fafb] text-[#465fff]">
                <Calendar className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs text-[#667085]">Pendientes de Cobro</p>
                <p className="text-sm font-medium text-[#101828] tabular-nums">
                  {resumenUnidad.pendientes}{" "}
                  {resumenUnidad.pendientes === 1 ? "factura" : "facturas"}
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Linked Investors Card */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-[#465fff]" />
            <CardTitle>Inversores Vinculados a la Unidad</CardTitle>
          </div>
          <span className="inline-flex items-center rounded-md border border-[#e4e7ec] bg-[#f9fafb] px-2.5 py-1 text-xs font-medium text-[#101828] tabular-nums">
            {totalPorcentajePool.toFixed(1)}% del pool asignado
          </span>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-xl border border-[#e4e7ec] bg-[#f9fafb] p-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#344054]">
                Inversion / Suscripcion
              </span>
              <span
                className={`text-xs font-medium tabular-nums ${
                  porcentajeComprado >= 100
                    ? "text-[#067647]"
                    : porcentajeComprado > 0
                      ? "text-[#344054]"
                      : "text-[#667085]"
                }`}
              >
                {porcentajeComprado >= 100
                  ? "100% · Completa"
                  : porcentajeComprado > 0
                    ? `${porcentajeComprado}% · Falta ${Number((100 - porcentajeComprado).toFixed(1))}%${tieneFideicomiso ? " · Fideicomiso" : ""}`
                    : `0% · Falta 100%${tieneFideicomiso ? " · Fideicomiso" : ""}`}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#f2f4f7]">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  porcentajeComprado >= 100
                    ? "bg-[#10b981]"
                    : porcentajeComprado > 0
                      ? "bg-[#465fff]"
                      : "bg-[#d0d5dd]"
                }`}
                style={{ width: `${porcentajeComprado}%` }}
              />
            </div>
          </div>

          {inversoresVinculados.length > 0 ? (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {inversoresVinculados.map((inv) => (
                <div
                  key={inv.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#e4e7ec] bg-[#f9fafb] p-4"
                >
                  <div className="min-w-0">
                    <Link
                      href={`/inversores/${inv.id}`}
                      className="inline-flex items-center gap-1.5 font-medium text-[#101828] transition-colors hover:text-[#465fff]"
                    >
                      <span className="truncate">{inv.nombre}</span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#465fff]" />
                    </Link>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                      <span className="rounded-md border border-[#e4e7ec] bg-white px-2 py-0.5 font-medium text-[#344054]">
                        {inv.fraccionLabel}
                      </span>
                      <span className="text-[#667085]">{inv.banco}</span>
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <p className="font-heading text-sm font-medium text-[#101828] tabular-nums">
                      {inv.porcentajeUnidadEnPool}% pool
                    </p>
                    <Link
                      href={`/inversores/${inv.id}`}
                      className="mt-1 inline-block text-xs font-medium text-[#465fff] hover:underline"
                    >
                      Ver inversor
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-[#667085]">
              Sin inversores individuales vinculados a esta unidad.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Reservas y Facturas across all months */}
      <div className="space-y-4">
        <div>
          <h2 className="font-heading text-base font-semibold text-[#101828]">
            Historial de Reservas y Facturas
          </h2>
          <p className="text-xs text-[#667085]">
            Todas las operaciones registradas para la unidad {unitSpecs.codigo}{" "}
            en todos los periodos del pool.
          </p>
        </div>

        <FilterBar
          tabs={tabs}
          activeTab={activeTab}
          onTabChange={(tab) => {
            setActiveTab(tab as EstadoTab);
            setPage(1);
          }}
          searchValue={search}
          onSearchChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          searchPlaceholder="Buscar por codigo, factura, operadora o huesped..."
          filters={filters}
          onClearFilters={() => {
            setActiveTab("Todas");
            setSearch("");
            setMesFilter("");
            setPage(1);
          }}
        />

        <DataTable
          columns={columns}
          data={paginatedReservas}
          rowKey={(row) => row.id}
          storageKey="unidad_reservas"
          selectable
          page={safePage}
          pageSize={PAGE_SIZE}
          totalItems={filteredReservas.length}
          onPageChange={setPage}
          emptyText={`No hay reservas ni facturas registradas para la unidad ${unitSpecs.codigo}.`}
        />
      </div>

      {editModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#101828]/50 p-4"
          onClick={closeEditModal}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="editar-unidad-title"
            className="w-full max-w-lg rounded-xl border border-[#e4e7ec] bg-[#ffffff] shadow-theme-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#e4e7ec] px-5 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#ecf3ff] text-[#465fff]">
                  <Pencil className="h-4 w-4" />
                </div>
                <div>
                  <h2
                    id="editar-unidad-title"
                    className="font-heading text-base font-semibold text-[#101828]"
                  >
                    Editar unidad {unitSpecs.codigo}
                  </h2>
                  <p className="text-xs text-[#667085]">
                    Actualiza las especificaciones en {desarrolloActual.nombreCorto}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeEditModal}
                className="rounded-lg p-1.5 text-[#667085] transition-colors hover:bg-[#f2f4f7] hover:text-[#101828]"
                aria-label="Cerrar modal de edicion de unidad"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveUnidad} className="space-y-4 p-5">
              {formError && (
                <div
                  role="alert"
                  className="rounded-lg border border-[#fecdca] bg-[#fef3f2] px-3.5 py-2.5 text-xs font-medium text-[#b42318]"
                >
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="edit-unidad-piso"
                    className="mb-1.5 block text-xs font-medium text-[#344054]"
                  >
                    Piso
                  </label>
                  <input
                    id="edit-unidad-piso"
                    type="number"
                    required
                    min={0}
                    step={1}
                    value={pisoInput}
                    onChange={(e) => setPisoInput(e.target.value)}
                    className="w-full rounded-lg border border-[#e4e7ec] bg-[#ffffff] px-3 py-2 text-sm text-[#101828] placeholder:text-[#98a2b3] focus:border-[#465fff] focus:outline-none focus:ring-2 focus:ring-[#465fff]/15"
                  />
                </div>

                <div>
                  <label
                    htmlFor="edit-unidad-m2"
                    className="mb-1.5 block text-xs font-medium text-[#344054]"
                  >
                    Superficie (m2)
                  </label>
                  <input
                    id="edit-unidad-m2"
                    type="number"
                    required
                    min={1}
                    step={1}
                    value={m2Input}
                    onChange={(e) => setM2Input(e.target.value)}
                    className="w-full rounded-lg border border-[#e4e7ec] bg-[#ffffff] px-3 py-2 text-sm text-[#101828] placeholder:text-[#98a2b3] focus:border-[#465fff] focus:outline-none focus:ring-2 focus:ring-[#465fff]/15"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="edit-unidad-tipologia"
                    className="mb-1.5 block text-xs font-medium text-[#344054]"
                  >
                    Tipologia
                  </label>
                  <select
                    id="edit-unidad-tipologia"
                    value={tipologiaOption}
                    onChange={(e) =>
                      setTipologiaOption(e.target.value as TipologiaOption)
                    }
                    className="w-full rounded-lg border border-[#e4e7ec] bg-[#ffffff] px-3 py-2 text-sm text-[#101828] focus:border-[#465fff] focus:outline-none focus:ring-2 focus:ring-[#465fff]/15"
                  >
                    <option value="1 Ambiente">1 Ambiente</option>
                    <option value="2 Ambientes">2 Ambientes</option>
                    <option value="3 Ambientes">3 Ambientes</option>
                    <option value="Custom">Personalizada</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="edit-unidad-estado"
                    className="mb-1.5 block text-xs font-medium text-[#344054]"
                  >
                    Estado de Etapa
                  </label>
                  <select
                    id="edit-unidad-estado"
                    value={estadoInput}
                    onChange={(e) =>
                      setEstadoInput(e.target.value as EstadoEtapaUnidad)
                    }
                    className="w-full rounded-lg border border-[#e4e7ec] bg-[#ffffff] px-3 py-2 text-sm text-[#101828] focus:border-[#465fff] focus:outline-none focus:ring-2 focus:ring-[#465fff]/15"
                  >
                    <option value="Activa en Pool">Activa en Pool</option>
                    <option value="En construccion">En construccion</option>
                  </select>
                </div>
              </div>

              {tipologiaOption === "Custom" && (
                <div>
                  <label
                    htmlFor="edit-unidad-tipologia-custom"
                    className="mb-1.5 block text-xs font-medium text-[#344054]"
                  >
                    Tipologia personalizada
                  </label>
                  <input
                    id="edit-unidad-tipologia-custom"
                    type="text"
                    required
                    placeholder="Ej: Duplex 2 Ambientes"
                    value={customTipologia}
                    onChange={(e) => setCustomTipologia(e.target.value)}
                    className="w-full rounded-lg border border-[#e4e7ec] bg-[#ffffff] px-3 py-2 text-sm text-[#101828] placeholder:text-[#98a2b3] focus:border-[#465fff] focus:outline-none focus:ring-2 focus:ring-[#465fff]/15"
                  />
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 border-t border-[#e4e7ec] pt-4">
                <button
                  type="button"
                  onClick={closeEditModal}
                  className="rounded-lg border border-[#e4e7ec] bg-[#ffffff] px-4 py-2 text-sm font-medium text-[#344054] transition-colors hover:bg-[#f9fafb]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#465fff] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#3641f5]"
                >
                  Guardar cambios
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
