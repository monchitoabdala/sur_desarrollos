"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import {
  calcularMontoGastoMes,
  gastoAplicaEnMes,
  useSurData,
} from "@/context/SurDataContext";
import {
  EstadoReserva,
  MESES_POOL,
  MesPool,
  MonedaOperacion,
} from "@/data/sur-mock";
import { ActionButton } from "@/components/ui";

type ModoIngreso = "detallado" | "consolidado";

interface IngresoDraft {
  key: string;
  empresa: string;
  depto: string;
  moneda: MonedaOperacion;
  noches: string;
  tarifaDiaria: string;
  tipoCambio: string;
  estado: EstadoReserva;
}

interface GastoDraft {
  key: string;
  concepto: string;
  categoria: string;
  depto: string;
  monto: string;
}

const EMPRESAS_CORPORATIVAS = [
  "YPF / AESA",
  "Vista Energy",
  "Tecpetrol",
  "Chevron",
  "Techint",
  "YPF",
  "Pan American Energy",
];

function formatArs(value: number): string {
  return `$${Math.round(value).toLocaleString("es-AR")}`;
}

export default function NuevaLiquidacionPage() {
  const router = useRouter();
  const {
    selectedMes,
    setSelectedMes,
    desarrolloActual,
    deducciones,
    gastosExtra,
    categoriasGasto,
    getResumenMes,
    agregarReserva,
    agregarGastoExtra,
  } = useSurData();

  const defaultDepto = desarrolloActual.deptos[0] ?? "1A";
  const categoriasPuntuales = useMemo(
    () => categoriasGasto.filter((c) => c !== "Alicuotas del Pool"),
    [categoriasGasto],
  );
  const defaultCategoria = categoriasPuntuales[0] ?? "Mantenimiento Edilicio";

  const [mes, setMes] = useState<MesPool>(selectedMes);
  const [notaCierre, setNotaCierre] = useState("");
  const [modoIngreso, setModoIngreso] = useState<ModoIngreso>("detallado");

  const [ingresos, setIngresos] = useState<IngresoDraft[]>([
    {
      key: "ing-1",
      empresa: "YPF / AESA",
      depto: defaultDepto,
      moneda: "USD",
      noches: "12",
      tarifaDiaria: "115",
      tipoCambio: "1560",
      estado: "Cobrado",
    },
  ]);

  const [consolidadoOrigen, setConsolidadoOrigen] = useState(
    "Administracion Neuquen",
  );
  const [consolidadoMonto, setConsolidadoMonto] = useState("");
  const [consolidadoEstado, setConsolidadoEstado] =
    useState<EstadoReserva>("Cobrado");

  const [gastosPuntuales, setGastosPuntuales] = useState<GastoDraft[]>([]);
  const [rowCounter, setRowCounter] = useState(2);

  const resumenExistente = useMemo(() => getResumenMes(mes), [getResumenMes, mes]);

  const gastosEstructuralesMes = useMemo(
    () =>
      gastosExtra.filter(
        (g) =>
          g.categoria !== "Alicuotas del Pool" && gastoAplicaEnMes(g, mes),
      ),
    [gastosExtra, mes],
  );

  const ingresosEvaluados = useMemo(() => {
    if (modoIngreso === "consolidado") {
      const monto = Math.max(0, Math.round(Number(consolidadoMonto) || 0));
      return {
        validCount: monto > 0 && consolidadoOrigen.trim().length > 0 ? 1 : 0,
        cobradoNuevo: consolidadoEstado === "Cobrado" ? monto : 0,
        pendienteNuevo: consolidadoEstado === "Pendiente" ? monto : 0,
      };
    }

    let validCount = 0;
    let cobradoNuevo = 0;
    let pendienteNuevo = 0;

    for (const row of ingresos) {
      const noches = Math.max(0, Math.round(Number(row.noches) || 0));
      const tarifa = Math.max(0, Number(row.tarifaDiaria) || 0);
      const tc =
        row.moneda === "USD" ? Math.max(1, Number(row.tipoCambio) || 1) : 1;
      const ars = Math.round(noches * tarifa * tc);
      if (row.empresa.trim() && noches > 0 && tarifa > 0) {
        validCount += 1;
        if (row.estado === "Cobrado") cobradoNuevo += ars;
        else pendienteNuevo += ars;
      }
    }

    return { validCount, cobradoNuevo, pendienteNuevo };
  }, [
    modoIngreso,
    consolidadoMonto,
    consolidadoOrigen,
    consolidadoEstado,
    ingresos,
  ]);

  const gastosEvaluados = useMemo(() => {
    let validCount = 0;
    let totalNuevo = 0;
    for (const g of gastosPuntuales) {
      const monto = Math.max(0, Math.round(Number(g.monto) || 0));
      if (g.concepto.trim() && monto > 0) {
        validCount += 1;
        totalNuevo += monto;
      }
    }
    return { validCount, totalNuevo };
  }, [gastosPuntuales]);

  const cobradoProyectado =
    resumenExistente.cobradoNeto + ingresosEvaluados.cobradoNuevo;
  const dedComercializadora = Math.round(
    cobradoProyectado * (deducciones.comercializadoraMantenimiento / 100),
  );
  const dedFiduciario = Math.round(
    cobradoProyectado * (deducciones.fiduciario / 100),
  );
  const dedServicios = Math.round(
    cobradoProyectado * (deducciones.prestadoraServiciosSeguros / 100),
  );
  const gastosPreviosYRecurrentes = useMemo(() => {
    return gastosEstructuralesMes.reduce(
      (acc, g) => acc + calcularMontoGastoMes(g, cobradoProyectado),
      0,
    );
  }, [gastosEstructuralesMes, cobradoProyectado]);

  const totalDeduccionesProyectado =
    dedComercializadora +
    dedFiduciario +
    dedServicios +
    gastosPreviosYRecurrentes +
    gastosEvaluados.totalNuevo;
  const netoProyectado = Math.max(
    0,
    cobradoProyectado - totalDeduccionesProyectado,
  );
  const netoPct =
    cobradoProyectado > 0 ? (netoProyectado / cobradoProyectado) * 100 : 0;

  const canSubmit =
    ingresosEvaluados.validCount > 0 || gastosEvaluados.validCount > 0;

  const handleAddIngreso = () => {
    const nextId = rowCounter;
    setRowCounter((c) => c + 1);
    setIngresos((prev) => [
      ...prev,
      {
        key: `ing-${nextId}`,
        empresa: "Vista Energy",
        depto: defaultDepto,
        moneda: "USD",
        noches: "10",
        tarifaDiaria: "110",
        tipoCambio: "1560",
        estado: "Cobrado",
      },
    ]);
  };

  const handleUpdateIngreso = (
    key: string,
    patch: Partial<IngresoDraft>,
  ) => {
    setIngresos((prev) =>
      prev.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    );
  };

  const handleRemoveIngreso = (key: string) => {
    setIngresos((prev) =>
      prev.length > 1 ? prev.filter((row) => row.key !== key) : prev,
    );
  };

  const handleAddGasto = () => {
    const nextId = rowCounter;
    setRowCounter((c) => c + 1);
    setGastosPuntuales((prev) => [
      ...prev,
      {
        key: `gas-${nextId}`,
        concepto: "",
        categoria: defaultCategoria,
        depto: "Areas Comunes",
        monto: "",
      },
    ]);
  };

  const handleUpdateGasto = (key: string, patch: Partial<GastoDraft>) => {
    setGastosPuntuales((prev) =>
      prev.map((g) => (g.key === key ? { ...g, ...patch } : g)),
    );
  };

  const handleRemoveGasto = (key: string) => {
    setGastosPuntuales((prev) => prev.filter((g) => g.key !== key));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;

    if (modoIngreso === "consolidado") {
      const monto = Math.max(0, Math.round(Number(consolidadoMonto) || 0));
      if (monto > 0 && consolidadoOrigen.trim()) {
        agregarReserva({
          mes,
          empresa: consolidadoOrigen.trim(),
          huesped: notaCierre.trim() || "Liquidacion mensual consolidada",
          depto: defaultDepto,
          noches: 1,
          moneda: "ARS",
          tarifaDiaria: monto,
          tipoCambio: 1,
          estado: consolidadoEstado,
          origen: "Administracion Neuquen",
        });
      }
    } else {
      for (const row of ingresos) {
        const noches = Math.max(0, Math.round(Number(row.noches) || 0));
        const tarifa = Math.max(0, Number(row.tarifaDiaria) || 0);
        const tc =
          row.moneda === "USD" ? Math.max(1, Number(row.tipoCambio) || 1) : 1;
        if (row.empresa.trim() && noches > 0 && tarifa > 0) {
          agregarReserva({
            mes,
            empresa: row.empresa.trim(),
            huesped: notaCierre.trim() || "Personal Corporativo",
            depto: row.depto,
            noches,
            moneda: row.moneda,
            tarifaDiaria: tarifa,
            tipoCambio: tc,
            estado: row.estado,
            origen: "Administracion Neuquen",
          });
        }
      }
    }

    for (const g of gastosPuntuales) {
      const monto = Math.max(0, Math.round(Number(g.monto) || 0));
      if (g.concepto.trim() && monto > 0) {
        agregarGastoExtra({
          mes,
          fecha: `${mes}-15`,
          concepto: g.concepto.trim(),
          categoria: g.categoria,
          depto: g.depto,
          monto,
          frecuencia: "Unico",
          modalidad: "Fijo",
          comprobante: "Liquidacion Mensual",
          responsable: "Administracion Neuquen",
        });
      }
    }

    setSelectedMes(mes);
    router.push("/");
  };

  const mesLabel = MESES_POOL.find((m) => m.id === mes)?.label ?? mes;

  return (
    <form onSubmit={handleSubmit} className="w-full space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#e4e7ec] bg-white text-[#475467] transition-colors hover:bg-[#f9fafb] hover:text-[#101828]"
            aria-label="Volver al resumen"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="font-heading text-lg font-medium text-[#101828]">
              Cargar liquidacion mensual
            </h1>
            <p className="text-xs text-[#667085]">
              Registra ingresos del periodo y gastos puntuales de administracion
            </p>
          </div>
        </div>

        <span className="rounded-lg border border-[#e4e7ec] bg-white px-3 py-1.5 text-xs font-medium text-[#344054]">
          {desarrolloActual.nombre}
        </span>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left Column: Inputs */}
        <div className="space-y-6 lg:col-span-7">
          {/* Periodo y nota */}
          <section className="rounded-xl border border-[#e4e7ec] bg-white p-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#344054]">
                  Periodo a liquidar
                </label>
                <select
                  value={mes}
                  onChange={(e) => setMes(e.target.value as MesPool)}
                  className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828] outline-none focus:border-[#465fff]"
                >
                  {MESES_POOL.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#344054]">
                  Observacion de cierre (opcional)
                </label>
                <textarea
                  rows={2}
                  value={notaCierre}
                  onChange={(e) => setNotaCierre(e.target.value)}
                  placeholder="Ej. Rendicion de administracion recibida el dia 5..."
                  className="w-full resize-none rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828] placeholder:text-[#98a2b3] outline-none focus:border-[#465fff]"
                />
              </div>
            </div>
          </section>

          {/* Ingresos del mes */}
          <section className="rounded-xl border border-[#e4e7ec] bg-white p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-heading text-base font-medium text-[#101828]">
                  Ingresos del mes
                </h2>
                <p className="text-xs text-[#667085]">
                  Podes cargar el detalle por operadora o un monto unico consolidado
                </p>
              </div>

              <div className="inline-flex rounded-lg border border-[#e4e7ec] bg-[#f9fafb] p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setModoIngreso("detallado")}
                  className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                    modoIngreso === "detallado"
                      ? "bg-white text-[#101828] shadow-xs"
                      : "text-[#667085] hover:text-[#344054]"
                  }`}
                >
                  Por facturas
                </button>
                <button
                  type="button"
                  onClick={() => setModoIngreso("consolidado")}
                  className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                    modoIngreso === "consolidado"
                      ? "bg-white text-[#101828] shadow-xs"
                      : "text-[#667085] hover:text-[#344054]"
                  }`}
                >
                  Monto consolidado
                </button>
              </div>
            </div>

            {modoIngreso === "consolidado" ? (
              <div className="grid grid-cols-1 gap-4 rounded-xl border border-[#e4e7ec] bg-[#f9fafb]/50 p-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#344054]">
                    Origen / Concepto
                  </label>
                  <input
                    type="text"
                    value={consolidadoOrigen}
                    onChange={(e) => setConsolidadoOrigen(e.target.value)}
                    placeholder="Administracion Neuquen"
                    className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828] outline-none focus:border-[#465fff]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#344054]">
                    Monto total (ARS)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={consolidadoMonto}
                    onChange={(e) => setConsolidadoMonto(e.target.value)}
                    placeholder="Ej. 4850000"
                    className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm tabular-nums text-[#101828] outline-none focus:border-[#465fff]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#344054]">
                    Estado
                  </label>
                  <select
                    value={consolidadoEstado}
                    onChange={(e) =>
                      setConsolidadoEstado(e.target.value as EstadoReserva)
                    }
                    className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828] outline-none focus:border-[#465fff]"
                  >
                    <option value="Cobrado">Cobrado</option>
                    <option value="Pendiente">Pendiente</option>
                  </select>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {ingresos.map((row) => {
                  const noches = Math.max(0, Math.round(Number(row.noches) || 0));
                  const tarifa = Math.max(0, Number(row.tarifaDiaria) || 0);
                  const tc =
                    row.moneda === "USD"
                      ? Math.max(1, Number(row.tipoCambio) || 1)
                      : 1;
                  const subtotalArs = Math.round(noches * tarifa * tc);

                  return (
                    <div
                      key={row.key}
                      className="space-y-3 rounded-xl border border-[#e4e7ec] bg-[#f9fafb]/40 p-4"
                    >
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                        <div className="sm:col-span-5">
                          <label className="mb-1 block text-xs font-medium text-[#344054]">
                            Operadora / Empresa
                          </label>
                          <input
                            list="nueva-liq-empresas"
                            value={row.empresa}
                            onChange={(e) =>
                              handleUpdateIngreso(row.key, {
                                empresa: e.target.value,
                              })
                            }
                            placeholder="Ej. Vista Energy"
                            className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-1.5 text-sm text-[#101828] outline-none focus:border-[#465fff]"
                          />
                        </div>

                        <div className="sm:col-span-3">
                          <label className="mb-1 block text-xs font-medium text-[#344054]">
                            Depto
                          </label>
                          <select
                            value={row.depto}
                            onChange={(e) =>
                              handleUpdateIngreso(row.key, {
                                depto: e.target.value,
                              })
                            }
                            className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-1.5 text-sm text-[#101828] outline-none focus:border-[#465fff]"
                          >
                            {desarrolloActual.deptos.map((d) => (
                              <option key={d} value={d}>
                                {d}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="sm:col-span-3">
                          <label className="mb-1 block text-xs font-medium text-[#344054]">
                            Estado
                          </label>
                          <select
                            value={row.estado}
                            onChange={(e) =>
                              handleUpdateIngreso(row.key, {
                                estado: e.target.value as EstadoReserva,
                              })
                            }
                            className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-1.5 text-sm text-[#101828] outline-none focus:border-[#465fff]"
                          >
                            <option value="Cobrado">Cobrado</option>
                            <option value="Pendiente">Pendiente</option>
                          </select>
                        </div>

                        <div className="flex items-end justify-end sm:col-span-1">
                          <button
                            type="button"
                            onClick={() => handleRemoveIngreso(row.key)}
                            disabled={ingresos.length === 1}
                            aria-label="Quitar fila"
                            className="rounded-lg p-2 text-[#667085] transition-colors hover:bg-white hover:text-rose-600 disabled:opacity-30"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        <div>
                          <label className="mb-1 block text-xs font-medium text-[#344054]">
                            Moneda
                          </label>
                          <select
                            value={row.moneda}
                            onChange={(e) => {
                              const nextMoneda = e.target
                                .value as MonedaOperacion;
                              handleUpdateIngreso(row.key, {
                                moneda: nextMoneda,
                                tarifaDiaria:
                                  nextMoneda === "ARS" &&
                                  Number(row.tarifaDiaria) < 1000
                                    ? "135000"
                                    : nextMoneda === "USD" &&
                                        Number(row.tarifaDiaria) >= 1000
                                      ? "115"
                                      : row.tarifaDiaria,
                              });
                            }}
                            className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-1.5 text-sm text-[#101828] outline-none focus:border-[#465fff]"
                          >
                            <option value="USD">USD</option>
                            <option value="ARS">ARS</option>
                          </select>
                        </div>

                        <div>
                          <label className="mb-1 block text-xs font-medium text-[#344054]">
                            Noches
                          </label>
                          <input
                            type="number"
                            min={1}
                            value={row.noches}
                            onChange={(e) =>
                              handleUpdateIngreso(row.key, {
                                noches: e.target.value,
                              })
                            }
                            className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-1.5 text-sm tabular-nums text-[#101828] outline-none focus:border-[#465fff]"
                          />
                        </div>

                        <div>
                          <label className="mb-1 block text-xs font-medium text-[#344054]">
                            Tarifa / noche
                          </label>
                          <input
                            type="number"
                            min={1}
                            value={row.tarifaDiaria}
                            onChange={(e) =>
                              handleUpdateIngreso(row.key, {
                                tarifaDiaria: e.target.value,
                              })
                            }
                            className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-1.5 text-sm tabular-nums text-[#101828] outline-none focus:border-[#465fff]"
                          />
                        </div>

                        <div>
                          <label className="mb-1 block text-xs font-medium text-[#344054]">
                            {row.moneda === "USD" ? "Tipo de cambio" : "Subtotal"}
                          </label>
                          {row.moneda === "USD" ? (
                            <input
                              type="number"
                              min={1}
                              value={row.tipoCambio}
                              onChange={(e) =>
                                handleUpdateIngreso(row.key, {
                                  tipoCambio: e.target.value,
                                })
                              }
                              className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-1.5 text-sm tabular-nums text-[#101828] outline-none focus:border-[#465fff]"
                            />
                          ) : (
                            <div className="flex h-[34px] items-center rounded-lg border border-[#e4e7ec] bg-white px-3 text-sm font-medium tabular-nums text-[#101828]">
                              {formatArs(subtotalArs)}
                            </div>
                          )}
                        </div>
                      </div>

                      {row.moneda === "USD" && (
                        <div className="flex items-center justify-end text-xs text-[#667085]">
                          Subtotal estimado:{" "}
                          <span className="ml-1.5 font-medium tabular-nums text-[#101828]">
                            {formatArs(subtotalArs)}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}

                <datalist id="nueva-liq-empresas">
                  {EMPRESAS_CORPORATIVAS.map((emp) => (
                    <option key={emp} value={emp} />
                  ))}
                </datalist>

                <button
                  type="button"
                  onClick={handleAddIngreso}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-[#d0d5dd] bg-white px-3 py-2 text-xs font-medium text-[#344054] transition-colors hover:border-[#465fff] hover:text-[#465fff]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Agregar otro ingreso</span>
                </button>
              </div>
            )}
          </section>

          {/* Gastos puntuales de esta liquidacion */}
          <section className="rounded-xl border border-[#e4e7ec] bg-white p-5">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-heading text-base font-medium text-[#101828]">
                  Gastos puntuales del mes (opcional)
                </h2>
                <p className="mt-0.5 text-xs text-[#667085]">
                  Los porcentajes del pool y los gastos recurrentes de{" "}
                  <Link
                    href="/gastos"
                    className="font-medium text-[#465fff] hover:underline"
                  >
                    Gastos
                  </Link>{" "}
                  ya se aplican solos. Agrega aqui solo comprobantes puntuales de
                  esta rendicion.
                </p>
              </div>

              <button
                type="button"
                onClick={handleAddGasto}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#e4e7ec] bg-white px-3 py-1.5 text-xs font-medium text-[#344054] transition-colors hover:border-[#465fff] hover:text-[#465fff]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Agregar gasto puntual</span>
              </button>
            </div>

            {gastosPuntuales.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#e4e7ec] bg-[#f9fafb]/50 px-4 py-5 text-center text-xs text-[#667085]">
                Sin gastos extraordinarios puntuales agregados en esta carga.
              </div>
            ) : (
              <div className="space-y-3">
                {gastosPuntuales.map((g) => (
                  <div
                    key={g.key}
                    className="grid grid-cols-1 gap-3 rounded-xl border border-[#e4e7ec] bg-[#f9fafb]/40 p-3.5 sm:grid-cols-12"
                  >
                    <div className="sm:col-span-5">
                      <label className="mb-1 block text-xs font-medium text-[#344054]">
                        Concepto
                      </label>
                      <input
                        type="text"
                        value={g.concepto}
                        onChange={(e) =>
                          handleUpdateGasto(g.key, {
                            concepto: e.target.value,
                          })
                        }
                        placeholder="Ej. Reposicion cerradura 1B"
                        className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-1.5 text-sm text-[#101828] outline-none focus:border-[#465fff]"
                      />
                    </div>

                    <div className="sm:col-span-3">
                      <label className="mb-1 block text-xs font-medium text-[#344054]">
                        Categoria
                      </label>
                      <select
                        value={g.categoria}
                        onChange={(e) =>
                          handleUpdateGasto(g.key, {
                            categoria: e.target.value,
                          })
                        }
                        className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-1.5 text-sm text-[#101828] outline-none focus:border-[#465fff]"
                      >
                        {categoriasPuntuales.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-3">
                      <label className="mb-1 block text-xs font-medium text-[#344054]">
                        Monto (ARS)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={g.monto}
                        onChange={(e) =>
                          handleUpdateGasto(g.key, { monto: e.target.value })
                        }
                        placeholder="85000"
                        className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-1.5 text-sm tabular-nums text-[#101828] outline-none focus:border-[#465fff]"
                      />
                    </div>

                    <div className="flex items-end justify-end sm:col-span-1">
                      <button
                        type="button"
                        onClick={() => handleRemoveGasto(g.key)}
                        aria-label="Quitar gasto"
                        className="rounded-lg p-2 text-[#667085] transition-colors hover:bg-white hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Sticky Live Preview */}
        <aside className="overflow-hidden rounded-xl border border-[#e4e7ec] bg-white lg:sticky lg:top-[96px] lg:col-span-5">
          <div className="border-b border-[#e4e7ec] px-5 py-4">
            <h2 className="font-heading text-base font-medium text-[#101828]">
              Resumen en vivo
            </h2>
            <p className="mt-0.5 text-xs text-[#667085]">
              Proyeccion del cierre percibido para {mesLabel}
            </p>
          </div>

          <div className="divide-y divide-[#e4e7ec] text-sm">
            <div className="flex items-center justify-between px-5 py-3">
              <span className="text-[#667085]">Cobrado previo del mes</span>
              <span className="font-medium tabular-nums text-[#344054]">
                {formatArs(resumenExistente.cobradoNeto)}
              </span>
            </div>

            <div className="flex items-center justify-between px-5 py-3">
              <span className="text-[#667085]">Nuevo ingreso cobrado</span>
              <span className="font-medium tabular-nums text-emerald-700">
                + {formatArs(ingresosEvaluados.cobradoNuevo)}
              </span>
            </div>

            {ingresosEvaluados.pendienteNuevo > 0 && (
              <div className="flex items-center justify-between px-5 py-3">
                <span className="text-[#667085]">Pendiente (a cobrar)</span>
                <span className="font-medium tabular-nums text-amber-700">
                  {formatArs(ingresosEvaluados.pendienteNuevo)}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between bg-[#f9fafb]/70 px-5 py-3">
              <span className="font-medium text-[#101828]">
                Base percibida total
              </span>
              <span className="font-semibold tabular-nums text-[#101828]">
                {formatArs(cobradoProyectado)}
              </span>
            </div>

            <div className="space-y-2 px-5 py-3 text-xs">
              <div className="flex items-center justify-between text-[#667085]">
                <span>
                  Comercializadora y Mant. (
                  {deducciones.comercializadoraMantenimiento}%)
                </span>
                <span className="tabular-nums text-rose-700/80">
                  {formatArs(dedComercializadora)}
                </span>
              </div>
              <div className="flex items-center justify-between text-[#667085]">
                <span>Fiduciario ({deducciones.fiduciario}%)</span>
                <span className="tabular-nums text-rose-700/80">
                  {formatArs(dedFiduciario)}
                </span>
              </div>
              <div className="flex items-center justify-between text-[#667085]">
                <span>
                  Servicios y Seguros ({deducciones.prestadoraServiciosSeguros}%)
                </span>
                <span className="tabular-nums text-rose-700/80">
                  {formatArs(dedServicios)}
                </span>
              </div>
              <div className="flex items-center justify-between text-[#667085]">
                <span>Gastos recurrentes y previos</span>
                <span className="tabular-nums text-rose-700/80">
                  {formatArs(gastosPreviosYRecurrentes)}
                </span>
              </div>
              {gastosEvaluados.totalNuevo > 0 && (
                <div className="flex items-center justify-between text-[#667085]">
                  <span>Gastos puntuales nuevos</span>
                  <span className="tabular-nums text-rose-700/80">
                    {formatArs(gastosEvaluados.totalNuevo)}
                  </span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between bg-[#f9fafb] px-5 py-4">
              <div>
                <p className="font-semibold text-[#101828]">
                  Neto distribuible estimado
                </p>
                <p className="text-xs font-medium text-[#465fff]">
                  {netoPct.toFixed(1)}% del percibido
                </p>
              </div>
              <span className="font-heading text-lg font-semibold tabular-nums text-[#101828]">
                {formatArs(netoProyectado)}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-[#e4e7ec] px-5 py-4">
            <Link
              href="/"
              className="rounded-lg border border-[#e4e7ec] bg-white px-4 py-2 text-sm font-medium text-[#344054] transition-colors hover:bg-[#f9fafb]"
            >
              Cancelar
            </Link>
            <ActionButton
              type="submit"
              variant="primary"
              disabled={!canSubmit}
            >
              Guardar liquidacion
            </ActionButton>
          </div>
        </aside>
      </div>
    </form>
  );
}
