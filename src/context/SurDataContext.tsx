"use client";

import React, { createContext, useContext, useMemo, useState } from "react";
import {
  CategoriaGastoExtra,
  ConfiguracionDeducciones,
  DESARROLLOS,
  DesarrolloId,
  DesarrolloInfo,
  EstadoEtapaUnidad,
  EstadoPagoInversor,
  EstadoReserva,
  FrecuenciaGasto,
  GastoExtraordinario,
  INITIAL_CATEGORIAS_GASTO,
  INITIAL_DEDUCCIONES_POR_DESARROLLO,
  INITIAL_GASTOS_EXTRA,
  INITIAL_GASTOS_EXTRA_TORRE_2,
  INITIAL_INVERSORES,
  INITIAL_INVERSORES_TORRE_2,
  INITIAL_PAGOS_INVERSORES,
  INITIAL_PAGOS_INVERSORES_TORRE_2,
  INITIAL_RESERVAS,
  INITIAL_RESERVAS_TORRE_2,
  InversorLiquidacion,
  InversorPool,
  MESES_POOL,
  MesPool,
  ModalidadGasto,
  MonedaOperacion,
  PagoInversorMes,
  ReservaFactura,
  UnidadDetalle,
} from "@/data/sur-mock";

export interface ResumenPoolMes {
  mes: MesPool;
  label: string;
  totalReservas: number;
  reservasCobradas: number;
  reservasPendientes: number;
  facturadoTotal: number;
  cobradoNeto: number;
  pendienteCobrar: number;
  deduccionComercializadora: number;
  deduccionFiduciario: number;
  deduccionServiciosSeguros: number;
  totalDeduccionesPorcentaje: number;
  gastosExtraordinarios: number;
  totalDeducciones: number;
  totalDistribuible: number;
}

export interface NuevaReservaInput {
  mes: MesPool;
  empresa: string;
  huesped: string;
  depto: string;
  noches: number;
  moneda: MonedaOperacion;
  tarifaDiaria: number;
  tipoCambio: number;
  estado: EstadoReserva;
  origen?: "Administracion Neuquen" | "Portal Corporativo";
}

export interface NuevoGastoExtraInput {
  mes: MesPool;
  fecha: string;
  concepto: string;
  categoria: CategoriaGastoExtra;
  depto: string;
  monto: number;
  comprobante: string;
  responsable: string;
  frecuencia?: FrecuenciaGasto;
  modalidad?: ModalidadGasto;
}

export interface NuevaUnidadInput {
  codigo: string;
  piso: number;
  tipologia: string;
  m2: number;
  estadoEtapa: EstadoEtapaUnidad;
}

export type AgregarUnidadResult =
  | { ok: true; unidad: UnidadDetalle }
  | { ok: false; error: string };

export interface NuevoInversorInput {
  nombre: string;
  cuit: string;
  unidad: string;
  porcentaje: number;
  banco: string;
  cbu: string;
}

interface SurDataContextValue {
  desarrollos: DesarrolloInfo[];
  selectedDesarrollo: DesarrolloId;
  setSelectedDesarrollo: (id: DesarrolloId) => void;
  desarrolloActual: DesarrolloInfo;
  unidadesDetalleActual: UnidadDetalle[];
  getUnidadDetalle: (codigo: string) => UnidadDetalle | undefined;
  selectedMes: MesPool;
  setSelectedMes: (mes: MesPool) => void;
  reservas: ReservaFactura[];
  reservasMes: ReservaFactura[];
  gastosExtra: GastoExtraordinario[];
  gastosExtraMes: GastoExtraordinario[];
  categoriasGasto: CategoriaGastoExtra[];
  deducciones: ConfiguracionDeducciones;
  inversores: InversorPool[];
  pagosInversores: Record<MesPool, Record<string, PagoInversorMes>>;
  resumenMes: ResumenPoolMes;
  resumenHistorico: ResumenPoolMes[];
  inversoresLiquidacion: InversorLiquidacion[];
  getResumenMes: (mes: MesPool) => ResumenPoolMes;
  marcarCobrado: (reservaId: string) => void;
  cambiarEstadoReserva: (reservaId: string, estado: EstadoReserva) => void;
  agregarReserva: (input: NuevaReservaInput) => ReservaFactura;
  agregarUnidad: (input: NuevaUnidadInput) => AgregarUnidadResult;
  cambiarEstadoUnidad: (codigo: string, estadoEtapa: EstadoEtapaUnidad) => void;
  actualizarUnidad: (
    codigo: string,
    patch: Partial<Omit<UnidadDetalle, "codigo">>,
  ) => void;
  agregarInversor: (input: NuevoInversorInput) => InversorPool;
  actualizarInversor: (
    inversorId: string,
    patch: Partial<Omit<InversorPool, "id" | "desarrolloId">>,
  ) => void;
  actualizarPorcentajeInversor: (
    inversorId: string,
    porcentaje: number,
  ) => void;
  registrarPagoInversor: (
    inversorId: string,
    codigoTxn?: string,
    mes?: MesPool,
  ) => void;
  cambiarEstadoPagoInversor: (
    inversorId: string,
    estadoPago: EstadoPagoInversor,
  ) => void;
  agregarGastoExtra: (input: NuevoGastoExtraInput) => void;
  agregarCategoriaGasto: (nombre: string) => void;
  cambiarCategoriaGasto: (gastoId: string, categoria: string) => void;
  actualizarMontoGasto: (gastoId: string, monto: number) => void;
  actualizarFrecuenciaGasto: (
    gastoId: string,
    frecuencia: FrecuenciaGasto,
  ) => void;
  actualizarPorcentajes: (
    porcentajes: Partial<ConfiguracionDeducciones>,
  ) => void;
}

const SurDataContext = createContext<SurDataContextValue | null>(null);

function parseMesPool(mes: MesPool): { year: number; month: number } {
  const [year, month] = mes.split("-").map(Number);
  return { year, month };
}

export function gastoAplicaEnMes(
  gasto: GastoExtraordinario,
  mes: MesPool,
): boolean {
  const frecuencia = gasto.frecuencia ?? "Unico";
  switch (frecuencia) {
    case "Mensual":
      return true;
    case "Trimestral": {
      const origin = parseMesPool(gasto.mes);
      const target = parseMesPool(mes);
      const diff =
        (target.year - origin.year) * 12 + (target.month - origin.month);
      return Math.abs(diff) % 3 === 0;
    }
    case "Anual":
      return parseMesPool(gasto.mes).month === parseMesPool(mes).month;
    case "Unico":
    default:
      return gasto.mes === mes;
  }
}

export function calcularMontoGastoMes(
  gasto: GastoExtraordinario,
  ingresosCobrados: number,
): number {
  const modalidad = gasto.modalidad ?? "Fijo";
  if (modalidad === "Porcentual") {
    return Math.round(ingresosCobrados * (gasto.monto / 100));
  }
  return gasto.monto;
}

function getAlicuotaKey(
  gasto: GastoExtraordinario,
): keyof ConfiguracionDeducciones | null {
  if (
    gasto.id === "alicuota-comercializadora" ||
    gasto.id === "t2-alicuota-comercializadora"
  ) {
    return "comercializadoraMantenimiento";
  }
  if (
    gasto.id === "alicuota-fiduciario" ||
    gasto.id === "t2-alicuota-fiduciario"
  ) {
    return "fiduciario";
  }
  if (
    gasto.id === "alicuota-prestadora" ||
    gasto.id === "t2-alicuota-prestadora"
  ) {
    return "prestadoraServiciosSeguros";
  }
  if (gasto.categoria === "Alicuotas del Pool") {
    const concepto = gasto.concepto.toLowerCase();
    if (concepto.includes("comercializadora")) {
      return "comercializadoraMantenimiento";
    }
    if (concepto.includes("fiduciario")) {
      return "fiduciario";
    }
    if (concepto.includes("prestadora")) {
      return "prestadoraServiciosSeguros";
    }
  }
  return null;
}

function computeResumenMes(
  mes: MesPool,
  reservas: ReservaFactura[],
  gastosExtra: GastoExtraordinario[],
  deducciones: ConfiguracionDeducciones,
): ResumenPoolMes {
  const mesInfo = MESES_POOL.find((m) => m.id === mes);
  const reservasDelMes = reservas.filter((r) => r.mes === mes);
  const gastosDelMes = gastosExtra.filter((g) => gastoAplicaEnMes(g, mes));

  const cobradas = reservasDelMes.filter((r) => r.estado === "Cobrado");
  const pendientes = reservasDelMes.filter((r) => r.estado === "Pendiente");

  const facturadoTotal = reservasDelMes.reduce(
    (acc, r) => acc + r.montoNetoArs,
    0,
  );
  const cobradoNeto = cobradas.reduce((acc, r) => acc + r.montoNetoArs, 0);
  const pendienteCobrar = pendientes.reduce(
    (acc, r) => acc + r.montoNetoArs,
    0,
  );

  // Las 3 alicuotas del pool viven en gastosExtra y se excluyen de gastosExtraordinarios para evitar doble conteo
  const alicuotaComercializadora = gastosDelMes.find(
    (g) => getAlicuotaKey(g) === "comercializadoraMantenimiento",
  );
  const alicuotaFiduciario = gastosDelMes.find(
    (g) => getAlicuotaKey(g) === "fiduciario",
  );
  const alicuotaPrestadora = gastosDelMes.find(
    (g) => getAlicuotaKey(g) === "prestadoraServiciosSeguros",
  );

  const deduccionComercializadora = alicuotaComercializadora
    ? calcularMontoGastoMes(alicuotaComercializadora, cobradoNeto)
    : Math.round(
        cobradoNeto * (deducciones.comercializadoraMantenimiento / 100),
      );
  const deduccionFiduciario = alicuotaFiduciario
    ? calcularMontoGastoMes(alicuotaFiduciario, cobradoNeto)
    : Math.round(cobradoNeto * (deducciones.fiduciario / 100));
  const deduccionServiciosSeguros = alicuotaPrestadora
    ? calcularMontoGastoMes(alicuotaPrestadora, cobradoNeto)
    : Math.round(cobradoNeto * (deducciones.prestadoraServiciosSeguros / 100));

  const totalDeduccionesPorcentaje =
    deduccionComercializadora +
    deduccionFiduciario +
    deduccionServiciosSeguros;

  const gastosExtraordinarios = gastosDelMes
    .filter((g) => getAlicuotaKey(g) === null)
    .reduce((acc, g) => acc + calcularMontoGastoMes(g, cobradoNeto), 0);

  const totalDeducciones = totalDeduccionesPorcentaje + gastosExtraordinarios;
  const totalDistribuible = Math.max(0, cobradoNeto - totalDeducciones);

  return {
    mes,
    label: mesInfo?.label ?? mes,
    totalReservas: reservasDelMes.length,
    reservasCobradas: cobradas.length,
    reservasPendientes: pendientes.length,
    facturadoTotal,
    cobradoNeto,
    pendienteCobrar,
    deduccionComercializadora,
    deduccionFiduciario,
    deduccionServiciosSeguros,
    totalDeduccionesPorcentaje,
    gastosExtraordinarios,
    totalDeducciones,
    totalDistribuible,
  };
}

export function SurDataProvider({ children }: { children: React.ReactNode }) {
  const [selectedDesarrollo, setSelectedDesarrollo] =
    useState<DesarrolloId>("rdls-1");
  const [selectedMes, setSelectedMes] = useState<MesPool>("2026-08");
  const [allReservas, setAllReservas] = useState<ReservaFactura[]>(() => [
    ...INITIAL_RESERVAS.map((r) => ({ ...r, desarrolloId: "rdls-1" as const })),
    ...INITIAL_RESERVAS_TORRE_2,
  ]);
  const [allGastosExtra, setAllGastosExtra] = useState<GastoExtraordinario[]>(
    () => [
      ...INITIAL_GASTOS_EXTRA.map((g) => ({
        ...g,
        desarrolloId: "rdls-1" as const,
      })),
      ...INITIAL_GASTOS_EXTRA_TORRE_2,
    ],
  );
  const [categoriasGasto, setCategoriasGasto] = useState<CategoriaGastoExtra[]>(
    () => [...INITIAL_CATEGORIAS_GASTO],
  );
  const [deduccionesByDesarrollo, setDeduccionesByDesarrollo] = useState<
    Record<DesarrolloId, ConfiguracionDeducciones>
  >(INITIAL_DEDUCCIONES_POR_DESARROLLO);
  const [desarrollos, setDesarrollos] = useState<DesarrolloInfo[]>(() =>
    DESARROLLOS.map((d) => ({
      ...d,
      deptos: [...d.deptos],
      unidadesDetalle: [...d.unidadesDetalle],
    })),
  );
  const [allInversores, setAllInversores] = useState<InversorPool[]>(() => [
    ...INITIAL_INVERSORES.map((inv) => ({
      ...inv,
      desarrolloId: "rdls-1" as const,
    })),
    ...INITIAL_INVERSORES_TORRE_2,
  ]);
  const [pagosByDesarrollo, setPagosByDesarrollo] = useState<
    Record<DesarrolloId, Record<MesPool, Record<string, PagoInversorMes>>>
  >({
    "rdls-1": INITIAL_PAGOS_INVERSORES,
    "torre-2-rdls": INITIAL_PAGOS_INVERSORES_TORRE_2,
  });

  const desarrolloActual = useMemo(
    () =>
      desarrollos.find((d) => d.id === selectedDesarrollo) ?? desarrollos[0],
    [desarrollos, selectedDesarrollo],
  );

  const unidadesDetalleActual = useMemo(
    () => desarrolloActual.unidadesDetalle,
    [desarrolloActual],
  );

  const getUnidadDetalle = (codigo: string): UnidadDetalle | undefined => {
    const normalized = codigo.trim().toLowerCase();
    if (!normalized) return undefined;
    return desarrolloActual.unidadesDetalle.find(
      (u) => u.codigo.toLowerCase() === normalized,
    );
  };

  const reservas = useMemo(
    () =>
      allReservas.filter(
        (r) => (r.desarrolloId ?? "rdls-1") === selectedDesarrollo,
      ),
    [allReservas, selectedDesarrollo],
  );

  const gastosExtra = useMemo(
    () =>
      allGastosExtra.filter(
        (g) => (g.desarrolloId ?? "rdls-1") === selectedDesarrollo,
      ),
    [allGastosExtra, selectedDesarrollo],
  );

  const inversores = useMemo(
    () =>
      allInversores.filter(
        (inv) => (inv.desarrolloId ?? "rdls-1") === selectedDesarrollo,
      ),
    [allInversores, selectedDesarrollo],
  );

  const baseDeducciones = deduccionesByDesarrollo[selectedDesarrollo];
  const deducciones = useMemo<ConfiguracionDeducciones>(() => {
    const comercializadoraRow = gastosExtra.find(
      (g) => getAlicuotaKey(g) === "comercializadoraMantenimiento",
    );
    const fiduciarioRow = gastosExtra.find(
      (g) => getAlicuotaKey(g) === "fiduciario",
    );
    const prestadoraRow = gastosExtra.find(
      (g) => getAlicuotaKey(g) === "prestadoraServiciosSeguros",
    );

    return {
      comercializadoraMantenimiento:
        comercializadoraRow &&
        (comercializadoraRow.modalidad ?? "Fijo") === "Porcentual"
          ? comercializadoraRow.monto
          : baseDeducciones.comercializadoraMantenimiento,
      fiduciario:
        fiduciarioRow && (fiduciarioRow.modalidad ?? "Fijo") === "Porcentual"
          ? fiduciarioRow.monto
          : baseDeducciones.fiduciario,
      prestadoraServiciosSeguros:
        prestadoraRow && (prestadoraRow.modalidad ?? "Fijo") === "Porcentual"
          ? prestadoraRow.monto
          : baseDeducciones.prestadoraServiciosSeguros,
    };
  }, [gastosExtra, baseDeducciones]);
  const pagosInversores = pagosByDesarrollo[selectedDesarrollo];

  const getResumenMes = (mes: MesPool) =>
    computeResumenMes(mes, reservas, gastosExtra, deducciones);

  const resumenMes = useMemo(
    () => computeResumenMes(selectedMes, reservas, gastosExtra, deducciones),
    [selectedMes, reservas, gastosExtra, deducciones],
  );

  const resumenHistorico = useMemo(
    () =>
      MESES_POOL.map((m) =>
        computeResumenMes(m.id, reservas, gastosExtra, deducciones),
      ),
    [reservas, gastosExtra, deducciones],
  );

  const reservasMes = useMemo(
    () => reservas.filter((r) => r.mes === selectedMes),
    [reservas, selectedMes],
  );

  const gastosExtraMes = useMemo(
    () => gastosExtra.filter((g) => gastoAplicaEnMes(g, selectedMes)),
    [gastosExtra, selectedMes],
  );

  const inversoresLiquidacion = useMemo<InversorLiquidacion[]>(() => {
    const pagosDelMes = pagosInversores[selectedMes] ?? {};
    return inversores.map((inv) => {
      const pago = pagosDelMes[inv.id] ?? {
        estadoPago: "Pendiente",
        codigoTxn: null,
        fechaPago: null,
      };
      return {
        ...inv,
        estadoPago: pago.estadoPago,
        codigoTxn: pago.codigoTxn,
        fechaPago: pago.fechaPago,
        montoLiquidar: Math.round(
          resumenMes.totalDistribuible * (inv.porcentaje / 100),
        ),
      };
    });
  }, [inversores, pagosInversores, selectedMes, resumenMes.totalDistribuible]);

  const marcarCobrado = (reservaId: string) => {
    const today = new Date().toISOString().slice(0, 10);
    setAllReservas((prev) =>
      prev.map((r) =>
        r.id === reservaId
          ? {
              ...r,
              estado: "Cobrado",
              fechaCobro: r.fechaCobro ?? today,
            }
          : r,
      ),
    );
  };

  const cambiarEstadoReserva = (reservaId: string, estado: EstadoReserva) => {
    const today = new Date().toISOString().slice(0, 10);
    setAllReservas((prev) =>
      prev.map((r) =>
        r.id === reservaId
          ? {
              ...r,
              estado,
              fechaCobro: estado === "Cobrado" ? (r.fechaCobro ?? today) : null,
            }
          : r,
      ),
    );
  };

  const agregarReserva = (input: NuevaReservaInput): ReservaFactura => {
    const nextNum = 101 + reservas.length;
    const prefix = selectedDesarrollo === "torre-2-rdls" ? "T2" : "R";
    const codigo = `${prefix}-${nextNum}`;
    const tc = input.moneda === "USD" ? Math.max(1, input.tipoCambio) : 1;
    const montoOriginal = Math.round(input.noches * input.tarifaDiaria);
    const montoNetoArs = Math.round(montoOriginal * tc);
    const today = new Date().toISOString().slice(0, 10);
    const facturaSeq = String(1841 + allReservas.length).padStart(8, "0");

    const nueva: ReservaFactura = {
      id: `res-${Date.now()}`,
      desarrolloId: selectedDesarrollo,
      codigo,
      mes: input.mes,
      fechaEmision: `${input.mes}-15`,
      empresa: input.empresa.trim(),
      huesped: input.huesped.trim() || "Personal Corporativo",
      depto: input.depto,
      noches: input.noches,
      moneda: input.moneda,
      tarifaDiaria: input.tarifaDiaria,
      tipoCambio: tc,
      montoOriginal,
      montoNetoArs,
      facturaNro: `FC-A 0004-${facturaSeq}`,
      estado: input.estado,
      fechaCobro: input.estado === "Cobrado" ? today : null,
      origen: input.origen ?? "Administracion Neuquen",
    };

    setAllReservas((prev) => [nueva, ...prev]);
    return nueva;
  };

  const agregarUnidad = (input: NuevaUnidadInput): AgregarUnidadResult => {
    const codigo = input.codigo.trim().toUpperCase();
    if (!codigo) {
      return { ok: false, error: "El codigo de unidad es obligatorio." };
    }

    const exists = desarrolloActual.deptos.some(
      (d) => d.toLowerCase() === codigo.toLowerCase(),
    );
    if (exists) {
      return {
        ok: false,
        error: `Ya existe la unidad ${codigo} en ${desarrolloActual.nombreCorto}.`,
      };
    }

    const nuevaUnidad: UnidadDetalle = {
      codigo,
      piso: Math.max(0, Math.round(Number(input.piso) || 0)),
      tipologia: input.tipologia.trim() || "1 Ambiente",
      m2: Math.max(1, Math.round(Number(input.m2) || 1)),
      estadoEtapa: input.estadoEtapa,
    };

    setDesarrollos((prev) =>
      prev.map((d) =>
        d.id === selectedDesarrollo
          ? {
              ...d,
              deptos: [...d.deptos, codigo],
              unidadesDetalle: [...d.unidadesDetalle, nuevaUnidad],
              unidadesTotales: d.unidadesDetalle.length + 1,
            }
          : d,
      ),
    );

    return { ok: true, unidad: nuevaUnidad };
  };

  const cambiarEstadoUnidad = (
    codigo: string,
    estadoEtapa: EstadoEtapaUnidad,
  ) => {
    const normalized = codigo.trim().toLowerCase();
    if (!normalized) return;

    setDesarrollos((prev) =>
      prev.map((d) =>
        d.id === selectedDesarrollo
          ? {
              ...d,
              unidadesDetalle: d.unidadesDetalle.map((u) =>
                u.codigo.toLowerCase() === normalized
                  ? { ...u, estadoEtapa }
                  : u,
              ),
            }
          : d,
      ),
    );
  };

  const actualizarUnidad = (
    codigo: string,
    patch: Partial<Omit<UnidadDetalle, "codigo">>,
  ) => {
    const normalized = codigo.trim().toLowerCase();
    if (!normalized) return;

    setDesarrollos((prev) =>
      prev.map((d) =>
        d.id === selectedDesarrollo
          ? {
              ...d,
              unidadesDetalle: d.unidadesDetalle.map((u) => {
                if (u.codigo.toLowerCase() !== normalized) return u;
                const nextPiso =
                  patch.piso !== undefined &&
                  Number.isFinite(Number(patch.piso))
                    ? Math.max(0, Math.round(Number(patch.piso)))
                    : u.piso;
                const nextM2 =
                  patch.m2 !== undefined && Number.isFinite(Number(patch.m2))
                    ? Math.max(1, Math.round(Number(patch.m2)))
                    : u.m2;
                const nextTipologia =
                  patch.tipologia !== undefined
                    ? patch.tipologia.trim() || u.tipologia
                    : u.tipologia;
                return {
                  ...u,
                  piso: nextPiso,
                  tipologia: nextTipologia,
                  m2: nextM2,
                  estadoEtapa: patch.estadoEtapa ?? u.estadoEtapa,
                };
              }),
            }
          : d,
      ),
    );
  };

  const agregarInversor = (input: NuevoInversorInput): InversorPool => {
    const prefix = selectedDesarrollo === "torre-2-rdls" ? "t2-inv" : "inv";
    const id = `${prefix}-${Date.now()}`;

    const nuevo: InversorPool = {
      id,
      desarrolloId: selectedDesarrollo,
      nombre: input.nombre.trim(),
      cuit: input.cuit.trim(),
      unidad: input.unidad.trim(),
      porcentaje: Number(input.porcentaje),
      banco: input.banco.trim(),
      cbu: input.cbu.trim(),
    };

    setAllInversores((prev) => [...prev, nuevo]);

    setPagosByDesarrollo((prev) => {
      const currentDesPagos = prev[selectedDesarrollo];
      const updatedDesPagos = { ...currentDesPagos };
      for (const mesOpt of MESES_POOL) {
        updatedDesPagos[mesOpt.id] = {
          ...(currentDesPagos?.[mesOpt.id] ?? {}),
          [id]: {
            estadoPago: "Pendiente",
            codigoTxn: null,
            fechaPago: null,
          },
        };
      }
      return {
        ...prev,
        [selectedDesarrollo]: updatedDesPagos,
      };
    });

    return nuevo;
  };

  const actualizarInversor = (
    inversorId: string,
    patch: Partial<Omit<InversorPool, "id" | "desarrolloId">>,
  ) => {
    setAllInversores((prev) =>
      prev.map((inv) => {
        if (inv.id !== inversorId) return inv;
        const nextPorcentaje =
          patch.porcentaje !== undefined && Number.isFinite(patch.porcentaje)
            ? Math.max(0, Math.min(100, patch.porcentaje))
            : inv.porcentaje;
        return {
          ...inv,
          nombre:
            patch.nombre !== undefined ? patch.nombre.trim() : inv.nombre,
          cuit: patch.cuit !== undefined ? patch.cuit.trim() : inv.cuit,
          unidad:
            patch.unidad !== undefined ? patch.unidad.trim() : inv.unidad,
          porcentaje: nextPorcentaje,
          banco: patch.banco !== undefined ? patch.banco.trim() : inv.banco,
          cbu: patch.cbu !== undefined ? patch.cbu.trim() : inv.cbu,
        };
      }),
    );
  };

  const actualizarPorcentajeInversor = (
    inversorId: string,
    porcentaje: number,
  ) => {
    if (!Number.isFinite(porcentaje)) return;
    const clamped = Math.max(0, Math.min(100, porcentaje));
    setAllInversores((prev) =>
      prev.map((inv) =>
        inv.id === inversorId ? { ...inv, porcentaje: clamped } : inv,
      ),
    );
  };

  const registrarPagoInversor = (
    inversorId: string,
    codigoTxn?: string,
    mes: MesPool = selectedMes,
  ) => {
    const today = new Date().toISOString().slice(0, 10);
    const generatedTxn =
      codigoTxn?.trim() ||
      `TXN-${Math.floor(90000 + Math.random() * 9999)}`;

    setPagosByDesarrollo((prev) => ({
      ...prev,
      [selectedDesarrollo]: {
        ...prev[selectedDesarrollo],
        [mes]: {
          ...(prev[selectedDesarrollo]?.[mes] ?? {}),
          [inversorId]: {
            estadoPago: "Pagado",
            codigoTxn: generatedTxn,
            fechaPago: today,
          },
        },
      },
    }));
  };

  const cambiarEstadoPagoInversor = (
    inversorId: string,
    estadoPago: EstadoPagoInversor,
  ) => {
    const today = new Date().toISOString().slice(0, 10);
    setPagosByDesarrollo((prev) => {
      const currentPago = prev[selectedDesarrollo]?.[selectedMes]?.[inversorId];
      const nextPago: PagoInversorMes =
        estadoPago === "Pagado"
          ? {
              estadoPago: "Pagado",
              codigoTxn:
                currentPago?.codigoTxn ??
                `TXN-${Math.floor(90000 + Math.random() * 9999)}`,
              fechaPago: currentPago?.fechaPago ?? today,
            }
          : {
              estadoPago: "Pendiente",
              codigoTxn: null,
              fechaPago: null,
            };

      return {
        ...prev,
        [selectedDesarrollo]: {
          ...prev[selectedDesarrollo],
          [selectedMes]: {
            ...(prev[selectedDesarrollo]?.[selectedMes] ?? {}),
            [inversorId]: nextPago,
          },
        },
      };
    });
  };

  const agregarGastoExtra = (input: NuevoGastoExtraInput) => {
    const frecuencia = input.frecuencia ?? "Unico";
    const modalidad = input.modalidad ?? "Fijo";
    const nuevo: GastoExtraordinario = {
      id: `ge-${Date.now()}`,
      desarrolloId: selectedDesarrollo,
      mes: input.mes,
      fecha: input.fecha,
      concepto: input.concepto.trim(),
      categoria: input.categoria,
      depto: input.depto,
      monto:
        modalidad === "Porcentual"
          ? Number(input.monto)
          : Math.round(input.monto),
      frecuencia,
      modalidad,
      comprobante: input.comprobante.trim() || "FC-C S/N",
      responsable: input.responsable.trim() || "Administracion Neuquen",
    };
    setAllGastosExtra((prev) => [nuevo, ...prev]);
  };

  const agregarCategoriaGasto = (nombre: string) => {
    const trimmed = nombre.trim();
    if (!trimmed) return;
    setCategoriasGasto((prev) => {
      if (prev.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
        return prev;
      }
      return [...prev, trimmed];
    });
  };

  const cambiarCategoriaGasto = (gastoId: string, categoria: string) => {
    const trimmed = categoria.trim();
    if (!trimmed) return;
    setAllGastosExtra((prev) =>
      prev.map((g) => (g.id === gastoId ? { ...g, categoria: trimmed } : g)),
    );
  };

  const actualizarMontoGasto = (gastoId: string, monto: number) => {
    if (!Number.isFinite(monto)) return;
    setAllGastosExtra((prev) =>
      prev.map((g) => {
        if (g.id !== gastoId) return g;
        const isPorcentual = (g.modalidad ?? "Fijo") === "Porcentual";
        const clamped = isPorcentual
          ? Math.max(0, Math.min(100, monto))
          : Math.max(0, monto);
        return { ...g, monto: clamped };
      }),
    );
  };

  const actualizarFrecuenciaGasto = (
    gastoId: string,
    frecuencia: FrecuenciaGasto,
  ) => {
    setAllGastosExtra((prev) =>
      prev.map((g) => (g.id === gastoId ? { ...g, frecuencia } : g)),
    );
  };

  const actualizarPorcentajes = (
    porcentajes: Partial<ConfiguracionDeducciones>,
  ) => {
    const nextComercializadora =
      porcentajes.comercializadoraMantenimiento !== undefined
        ? Math.max(0, Math.min(100, porcentajes.comercializadoraMantenimiento))
        : undefined;
    const nextFiduciario =
      porcentajes.fiduciario !== undefined
        ? Math.max(0, Math.min(100, porcentajes.fiduciario))
        : undefined;
    const nextPrestadora =
      porcentajes.prestadoraServiciosSeguros !== undefined
        ? Math.max(0, Math.min(100, porcentajes.prestadoraServiciosSeguros))
        : undefined;

    setDeduccionesByDesarrollo((prev) => {
      const current = prev[selectedDesarrollo];
      return {
        ...prev,
        [selectedDesarrollo]: {
          comercializadoraMantenimiento:
            nextComercializadora ?? current.comercializadoraMantenimiento,
          fiduciario: nextFiduciario ?? current.fiduciario,
          prestadoraServiciosSeguros:
            nextPrestadora ?? current.prestadoraServiciosSeguros,
        },
      };
    });

    setAllGastosExtra((prev) =>
      prev.map((g) => {
        if ((g.desarrolloId ?? "rdls-1") !== selectedDesarrollo) return g;
        const key = getAlicuotaKey(g);
        if (
          key === "comercializadoraMantenimiento" &&
          nextComercializadora !== undefined
        ) {
          return { ...g, monto: nextComercializadora };
        }
        if (key === "fiduciario" && nextFiduciario !== undefined) {
          return { ...g, monto: nextFiduciario };
        }
        if (
          key === "prestadoraServiciosSeguros" &&
          nextPrestadora !== undefined
        ) {
          return { ...g, monto: nextPrestadora };
        }
        return g;
      }),
    );
  };

  return (
    <SurDataContext.Provider
      value={{
        desarrollos,
        selectedDesarrollo,
        setSelectedDesarrollo,
        desarrolloActual,
        unidadesDetalleActual,
        getUnidadDetalle,
        selectedMes,
        setSelectedMes,
        reservas,
        reservasMes,
        gastosExtra,
        gastosExtraMes,
        categoriasGasto,
        deducciones,
        inversores,
        pagosInversores,
        resumenMes,
        resumenHistorico,
        inversoresLiquidacion,
        getResumenMes,
        marcarCobrado,
        cambiarEstadoReserva,
        agregarReserva,
        agregarUnidad,
        cambiarEstadoUnidad,
        actualizarUnidad,
        agregarInversor,
        actualizarInversor,
        actualizarPorcentajeInversor,
        registrarPagoInversor,
        cambiarEstadoPagoInversor,
        agregarGastoExtra,
        agregarCategoriaGasto,
        cambiarCategoriaGasto,
        actualizarMontoGasto,
        actualizarFrecuenciaGasto,
        actualizarPorcentajes,
      }}
    >
      {children}
    </SurDataContext.Provider>
  );
}

export function useSurData() {
  const ctx = useContext(SurDataContext);
  if (!ctx) {
    throw new Error("useSurData debe usarse dentro de SurDataProvider");
  }
  return ctx;
}
