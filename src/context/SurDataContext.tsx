"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import {
  CategoriaGastoExtra,
  ConfiguracionDeducciones,
  DESARROLLOS,
  DesarrolloId,
  DesarrolloInfo,
  EstadoEtapaUnidad,
  EstadoPagoInversor,
  EstadoReserva,
  EstadoUsuario,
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
  INITIAL_USUARIOS,
  InversorLiquidacion,
  InversorPool,
  MESES_POOL,
  MesPool,
  ModalidadGasto,
  MonedaOperacion,
  PagoInversorMes,
  PreferenciaNotificacion,
  ReservaFactura,
  RolUsuario,
  UnidadDetalle,
  UsuarioSistema,
} from "@/data/sur-mock";

export type { PreferenciaNotificacion };
import {
  computeEffectivePoolPct,
  computeTotalSubscribedUnits,
} from "@/lib/pool-calculations";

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
  gastosFijos: number;
  gastosExtraordinariosUnicos: number;
  gastosExtraordinarios: number;
  totalDeducciones: number;
  netoFacturado: number;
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
  email?: string;
  cuit?: string;
  unidad: string;
  porcentaje: number;
  banco?: string;
  cbu?: string;
}

export type AgregarInversorResult =
  | { ok: true; inversor: InversorPool }
  | { ok: false; error: string };

export interface GuardarResumenInlineInput {
  mes: MesPool;
  facturadoTotal?: number;
  cobradoNeto: number;
  comercializadoraMantenimiento: number;
  fiduciario: number;
  prestadoraServiciosSeguros: number;
  gastosExtraordinarios: number;
}

export interface NuevoUsuarioInput {
  nombre: string;
  email: string;
  rol: RolUsuario;
  alcance: string;
  estado?: EstadoUsuario;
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
  cambiarEstadoUnidad: (
    codigo: string,
    estadoEtapa: EstadoEtapaUnidad,
  ) => Promise<{ ok: boolean; error?: string }>;
  cambiarEstadoUnidades: (
    codigos: string[],
    estadoEtapa: EstadoEtapaUnidad,
  ) => Promise<{ ok: boolean; failed: string[]; error?: string }>;
  actualizarUnidad: (
    codigo: string,
    patch: Partial<Omit<UnidadDetalle, "codigo">>,
  ) => void;
  agregarInversor: (input: NuevoInversorInput) => Promise<AgregarInversorResult>;
  actualizarInversor: (
    inversorId: string,
    patch: Partial<Omit<InversorPool, "id" | "desarrolloId">>,
  ) => void;
  actualizarPorcentajeInversor: (
    inversorId: string,
    porcentaje: number,
  ) => void;
  actualizarPreferenciaInversor: (
    inversorIds: string[],
    preferencia: PreferenciaNotificacion,
  ) => Promise<{ ok: boolean; error?: string }>;
  eliminarInversores: (
    inversorIds: string[],
  ) => Promise<{ ok: boolean; failed: string[]; error?: string }>;
  registrarPagoInversor: (
    inversorId: string,
    codigoTxn?: string,
    mes?: MesPool,
  ) => void;
  cambiarEstadoPagoInversor: (
    inversorId: string,
    estadoPago: EstadoPagoInversor,
  ) => void;
  marcarMailEnviadoMes: (mes?: MesPool, inversorIds?: string[]) => void;
  agregarGastoExtra: (input: NuevoGastoExtraInput) => void;
  editarGastoExtra: (
    gastoId: string,
    patch: { concepto?: string; monto?: number; categoria?: string },
  ) => void;
  eliminarGastoExtra: (gastoId: string) => void;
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
  guardarResumenInlineMes: (input: GuardarResumenInlineInput) => void;
  usuarios: UsuarioSistema[];
  agregarUsuario: (input: NuevoUsuarioInput) => UsuarioSistema;
  actualizarUsuario: (
    id: string,
    patch: Partial<Omit<UsuarioSistema, "id">>,
  ) => void;
  cambiarEstadoUsuario: (id: string, estado: EstadoUsuario) => void;
  eliminarUsuario: (id: string) => void;
}

const SurDataContext = createContext<SurDataContextValue | null>(null);
let localRecordSeq = 0;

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

export function getAlicuotaKey(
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
  overrides?: {
    facturadoTotal?: number;
    cobradoNeto?: number;
    gastosExtraordinarios?: number;
    deducciones?: ConfiguracionDeducciones;
  },
): ResumenPoolMes {
  const mesInfo = MESES_POOL.find((m) => m.id === mes);
  const reservasDelMes = reservas.filter((r) => r.mes === mes);
  const gastosDelMes = gastosExtra.filter((g) => gastoAplicaEnMes(g, mes));

  const cobradas = reservasDelMes.filter((r) => r.estado === "Cobrado");
  const pendientes = reservasDelMes.filter((r) => r.estado === "Pendiente");

  const naturalFacturado = reservasDelMes.reduce(
    (acc, r) => acc + r.montoNetoArs,
    0,
  );
  const facturadoTotal =
    overrides?.facturadoTotal !== undefined
      ? Math.max(0, Math.round(overrides.facturadoTotal))
      : naturalFacturado;
  const cobradoNeto =
    overrides?.cobradoNeto !== undefined
      ? Math.max(0, Math.round(overrides.cobradoNeto))
      : cobradas.reduce((acc, r) => acc + r.montoNetoArs, 0);
  const hasIngresoOverride =
    overrides?.facturadoTotal !== undefined ||
    overrides?.cobradoNeto !== undefined;
  const pendienteCobrar = hasIngresoOverride
    ? Math.max(0, facturadoTotal - cobradoNeto)
    : pendientes.reduce((acc, r) => acc + r.montoNetoArs, 0);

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

  const deduccionComercializadora = overrides?.deducciones
    ? Math.round(
        cobradoNeto *
          (overrides.deducciones.comercializadoraMantenimiento / 100),
      )
    : alicuotaComercializadora
      ? calcularMontoGastoMes(alicuotaComercializadora, cobradoNeto)
      : Math.round(
          cobradoNeto * (deducciones.comercializadoraMantenimiento / 100),
        );
  const deduccionFiduciario = overrides?.deducciones
    ? Math.round(cobradoNeto * (overrides.deducciones.fiduciario / 100))
    : alicuotaFiduciario
      ? calcularMontoGastoMes(alicuotaFiduciario, cobradoNeto)
      : Math.round(cobradoNeto * (deducciones.fiduciario / 100));
  const deduccionServiciosSeguros = overrides?.deducciones
    ? Math.round(
        cobradoNeto *
          (overrides.deducciones.prestadoraServiciosSeguros / 100),
      )
    : alicuotaPrestadora
      ? calcularMontoGastoMes(alicuotaPrestadora, cobradoNeto)
      : Math.round(
          cobradoNeto * (deducciones.prestadoraServiciosSeguros / 100),
        );

  const totalDeduccionesPorcentaje =
    deduccionComercializadora +
    deduccionFiduciario +
    deduccionServiciosSeguros;

  const gastosFijos = gastosDelMes
    .filter(
      (g) =>
        getAlicuotaKey(g) === null && (g.frecuencia ?? "Unico") !== "Unico",
    )
    .reduce((acc, g) => acc + calcularMontoGastoMes(g, cobradoNeto), 0);

  const gastosExtraordinariosUnicosCalculado = gastosDelMes
    .filter(
      (g) =>
        getAlicuotaKey(g) === null && (g.frecuencia ?? "Unico") === "Unico",
    )
    .reduce((acc, g) => acc + calcularMontoGastoMes(g, cobradoNeto), 0);

  const gastosExtraordinarios =
    overrides?.gastosExtraordinarios !== undefined
      ? Math.max(0, Math.round(overrides.gastosExtraordinarios))
      : gastosFijos + gastosExtraordinariosUnicosCalculado;

  const gastosExtraordinariosUnicos =
    overrides?.gastosExtraordinarios !== undefined
      ? Math.max(
          0,
          Math.round(overrides.gastosExtraordinarios) - gastosFijos,
        )
      : gastosExtraordinariosUnicosCalculado;

  const totalDeducciones = totalDeduccionesPorcentaje + gastosExtraordinarios;
  const netoFacturado = facturadoTotal - totalDeducciones;
  const totalDistribuible = cobradoNeto - totalDeducciones;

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
    gastosFijos,
    gastosExtraordinariosUnicos,
    gastosExtraordinarios,
    totalDeducciones,
    netoFacturado,
    totalDistribuible,
  };
}

function getDefaultMesPool(): MesPool {
  const now = new Date();
  const currentKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const matched = MESES_POOL.find((m) => m.id === currentKey);
  return matched ? matched.id : "2026-12";
}

const SELECTED_DESARROLLO_STORAGE_KEY = "sur_selected_desarrollo";
const desarrolloListeners = new Set<() => void>();

function subscribeSelectedDesarrollo(callback: () => void) {
  desarrolloListeners.add(callback);
  const handleStorage = (event: StorageEvent) => {
    if (event.key === SELECTED_DESARROLLO_STORAGE_KEY) {
      callback();
    }
  };
  window.addEventListener("storage", handleStorage);
  return () => {
    desarrolloListeners.delete(callback);
    window.removeEventListener("storage", handleStorage);
  };
}

function getSelectedDesarrolloSnapshot(): DesarrolloId {
  try {
    const saved = window.localStorage.getItem(SELECTED_DESARROLLO_STORAGE_KEY);
    if (saved === "rdls-1" || saved === "torre-2-rdls") {
      return saved;
    }
  } catch {
    // Ignorar errores de acceso a localStorage
  }
  return "rdls-1";
}

function getSelectedDesarrolloServerSnapshot(): DesarrolloId {
  return "rdls-1";
}

export function SurDataProvider({ children }: { children: React.ReactNode }) {
  const selectedDesarrollo = useSyncExternalStore(
    subscribeSelectedDesarrollo,
    getSelectedDesarrolloSnapshot,
    getSelectedDesarrolloServerSnapshot,
  );

  const setSelectedDesarrollo = (id: DesarrolloId) => {
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(SELECTED_DESARROLLO_STORAGE_KEY, id);
      } catch {
        // Ignorar errores de acceso a localStorage
      }
      for (const listener of desarrolloListeners) {
        listener();
      }
    }
  };
  const [selectedMes, setSelectedMes] = useState<MesPool>(getDefaultMesPool);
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
  const [facturadoOverrideByKey, setFacturadoOverrideByKey] = useState<
    Record<string, number>
  >({});
  const [cobradoOverrideByKey, setCobradoOverrideByKey] = useState<
    Record<string, number>
  >({});
  const [gastosExtraOverrideByKey, setGastosExtraOverrideByKey] = useState<
    Record<string, number>
  >({});
  const [deduccionesOverrideByKey, setDeduccionesOverrideByKey] = useState<
    Record<string, ConfiguracionDeducciones>
  >({});
  const [usuarios, setUsuarios] = useState<UsuarioSistema[]>(INITIAL_USUARIOS);

  const persistRequest = (url: string, init: RequestInit) => {
    void fetch(url, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(init.headers ?? {}),
      },
    })
      .then(async (res) => {
        if (!res.ok) {
          const text = await res.text().catch(() => "");
          console.error(
            "[SurDataContext] Error HTTP persistiendo en API:",
            url,
            res.status,
            text,
          );
        }
      })
      .catch((err) => {
        console.error("[SurDataContext] Error persistiendo en API:", url, err);
      });
  };

  useEffect(() => {
    let cancelled = false;
    async function hydrateFromDb() {
      try {
        const res = await fetch("/api/pool", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as {
          ok?: boolean;
          desarrollos?: DesarrolloInfo[];
          reservas?: ReservaFactura[];
          gastosExtra?: GastoExtraordinario[];
          categoriasGasto?: CategoriaGastoExtra[];
          deducciones?: Array<{
            desarrolloId: DesarrolloId;
            mes: string;
            comercializadoraMantenimiento: number;
            fiduciario: number;
            prestadoraServiciosSeguros: number;
            facturadoOverride: number | null;
            cobradoOverride: number | null;
            gastosExtraOverride: number | null;
          }>;
          inversores?: InversorPool[];
          pagosInversores?: Array<{
            desarrolloId: DesarrolloId;
            mes: MesPool;
            inversorId: string;
            estadoPago: EstadoPagoInversor;
            codigoTxn: string | null;
            fechaPago: string | null;
            mailEnviado: boolean;
            fechaMailEnviado: string | null;
            comentarioAdicional?: string | null;
          }>;
          usuarios?: UsuarioSistema[];
        };
        if (cancelled || !data.ok) return;

        if (Array.isArray(data.desarrollos) && data.desarrollos.length > 0) {
          setDesarrollos(data.desarrollos);
        }
        if (Array.isArray(data.reservas)) {
          setAllReservas(data.reservas);
        }
        if (Array.isArray(data.gastosExtra)) {
          setAllGastosExtra(data.gastosExtra);
        }
        if (
          Array.isArray(data.categoriasGasto) &&
          data.categoriasGasto.length > 0
        ) {
          setCategoriasGasto(data.categoriasGasto);
        }
        if (Array.isArray(data.inversores)) {
          setAllInversores(data.inversores);
        }
        if (Array.isArray(data.usuarios) && data.usuarios.length > 0) {
          setUsuarios(data.usuarios);
        }

        if (Array.isArray(data.deducciones)) {
          const nextBase: Record<DesarrolloId, ConfiguracionDeducciones> = {
            ...INITIAL_DEDUCCIONES_POR_DESARROLLO,
          };
          const nextDedOverrides: Record<string, ConfiguracionDeducciones> = {};
          const nextFactOverrides: Record<string, number> = {};
          const nextCobOverrides: Record<string, number> = {};
          const nextGastosOverrides: Record<string, number> = {};

          for (const row of data.deducciones) {
            if (!row.mes) {
              nextBase[row.desarrolloId] = {
                comercializadoraMantenimiento:
                  row.comercializadoraMantenimiento,
                fiduciario: row.fiduciario,
                prestadoraServiciosSeguros: row.prestadoraServiciosSeguros,
              };
            } else {
              const key = `${row.desarrolloId}:${row.mes}`;
              nextDedOverrides[key] = {
                comercializadoraMantenimiento:
                  row.comercializadoraMantenimiento,
                fiduciario: row.fiduciario,
                prestadoraServiciosSeguros: row.prestadoraServiciosSeguros,
              };
              if (row.facturadoOverride !== null) {
                nextFactOverrides[key] = row.facturadoOverride;
              }
              if (row.cobradoOverride !== null) {
                nextCobOverrides[key] = row.cobradoOverride;
              }
              if (row.gastosExtraOverride !== null) {
                nextGastosOverrides[key] = row.gastosExtraOverride;
              }
            }
          }
          setDeduccionesByDesarrollo(nextBase);
          setDeduccionesOverrideByKey(nextDedOverrides);
          setFacturadoOverrideByKey(nextFactOverrides);
          setCobradoOverrideByKey(nextCobOverrides);
          setGastosExtraOverrideByKey(nextGastosOverrides);
        }

        if (Array.isArray(data.pagosInversores)) {
          const nextPagos: Record<
            DesarrolloId,
            Record<MesPool, Record<string, PagoInversorMes>>
          > = {
            "rdls-1": {} as Record<MesPool, Record<string, PagoInversorMes>>,
            "torre-2-rdls": {} as Record<
              MesPool,
              Record<string, PagoInversorMes>
            >,
          };
          for (const row of data.pagosInversores) {
            const devMap = nextPagos[row.desarrolloId] ?? {};
            const mesMap = devMap[row.mes] ?? {};
            mesMap[row.inversorId] = {
              estadoPago: row.estadoPago,
              codigoTxn: row.codigoTxn,
              fechaPago: row.fechaPago,
              mailEnviado: Boolean(row.mailEnviado),
              fechaMailEnviado: row.fechaMailEnviado ?? null,
              comentarioAdicional: row.comentarioAdicional ?? null,
            };
            devMap[row.mes] = mesMap;
            nextPagos[row.desarrolloId] = devMap;
          }
          setPagosByDesarrollo(nextPagos);
        }
      } catch {
        // Fallback silencioso a datos iniciales si la API no esta disponible
      }
    }
    void hydrateFromDb();
    return () => {
      cancelled = true;
    };
  }, []);

  const clearOverrideForKeys = (
    setter: React.Dispatch<React.SetStateAction<Record<string, number>>>,
    keys: string[],
  ) => {
    if (keys.length === 0) return;
    setter((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const key of keys) {
        if (key in next) {
          delete next[key];
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  };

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
  const globalDeducciones = useMemo<ConfiguracionDeducciones>(() => {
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

  const getDeduccionesMes = (mes: MesPool): ConfiguracionDeducciones =>
    deduccionesOverrideByKey[`${selectedDesarrollo}:${mes}`] ??
    globalDeducciones;

  const deducciones = useMemo(
    () =>
      deduccionesOverrideByKey[`${selectedDesarrollo}:${selectedMes}`] ??
      globalDeducciones,
    [
      deduccionesOverrideByKey,
      selectedDesarrollo,
      selectedMes,
      globalDeducciones,
    ],
  );
  const pagosInversores = pagosByDesarrollo[selectedDesarrollo];

  const getResumenMes = (mes: MesPool) => {
    const overrideKey = `${selectedDesarrollo}:${mes}`;
    return computeResumenMes(
      mes,
      reservas,
      gastosExtra,
      getDeduccionesMes(mes),
      {
        facturadoTotal: facturadoOverrideByKey[overrideKey],
        cobradoNeto: cobradoOverrideByKey[overrideKey],
        gastosExtraordinarios: gastosExtraOverrideByKey[overrideKey],
        deducciones: deduccionesOverrideByKey[overrideKey],
      },
    );
  };

  const resumenMes = useMemo(() => {
    const overrideKey = `${selectedDesarrollo}:${selectedMes}`;
    return computeResumenMes(
      selectedMes,
      reservas,
      gastosExtra,
      globalDeducciones,
      {
        facturadoTotal: facturadoOverrideByKey[overrideKey],
        cobradoNeto: cobradoOverrideByKey[overrideKey],
        gastosExtraordinarios: gastosExtraOverrideByKey[overrideKey],
        deducciones: deduccionesOverrideByKey[overrideKey],
      },
    );
  }, [
    selectedDesarrollo,
    selectedMes,
    reservas,
    gastosExtra,
    globalDeducciones,
    facturadoOverrideByKey,
    cobradoOverrideByKey,
    gastosExtraOverrideByKey,
    deduccionesOverrideByKey,
  ]);

  const resumenHistorico = useMemo(
    () =>
      MESES_POOL.map((m) => {
        const overrideKey = `${selectedDesarrollo}:${m.id}`;
        return computeResumenMes(
          m.id,
          reservas,
          gastosExtra,
          globalDeducciones,
          {
            facturadoTotal: facturadoOverrideByKey[overrideKey],
            cobradoNeto: cobradoOverrideByKey[overrideKey],
            gastosExtraordinarios: gastosExtraOverrideByKey[overrideKey],
            deducciones: deduccionesOverrideByKey[overrideKey],
          },
        );
      }),
    [
      selectedDesarrollo,
      reservas,
      gastosExtra,
      globalDeducciones,
      facturadoOverrideByKey,
      cobradoOverrideByKey,
      gastosExtraOverrideByKey,
      deduccionesOverrideByKey,
    ],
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
    const totalSubscribedUnits = computeTotalSubscribedUnits(
      inversores,
      desarrolloActual.unidadesDetalle,
    );
    return inversores.map((inv) => {
      const pago = pagosDelMes[inv.id] ?? {
        estadoPago: "Pendiente",
        codigoTxn: null,
        fechaPago: null,
      };
      const { exactPct, displayPct } = computeEffectivePoolPct(
        inv,
        desarrolloActual.unidadesDetalle,
        totalSubscribedUnits,
      );
      return {
        ...inv,
        preferenciaNotificacion: inv.preferenciaNotificacion ?? "ambos",
        porcentaje: displayPct,
        estadoPago: pago.estadoPago,
        codigoTxn: pago.codigoTxn,
        fechaPago: pago.fechaPago,
        mailEnviado: Boolean(pago.mailEnviado),
        fechaMailEnviado: pago.fechaMailEnviado ?? null,
        comentarioAdicional: pago.comentarioAdicional ?? null,
        montoLiquidar: Math.round(
          Math.max(0, resumenMes.totalDistribuible) * (exactPct / 100),
        ),
      };
    });
  }, [
    inversores,
    pagosInversores,
    selectedMes,
    resumenMes.totalDistribuible,
    desarrolloActual.unidadesDetalle,
  ]);

  const marcarCobrado = (reservaId: string) => {
    const today = new Date().toISOString().slice(0, 10);
    const target = allReservas.find((r) => r.id === reservaId);
    if (target) {
      const devId = target.desarrolloId ?? "rdls-1";
      clearOverrideForKeys(setCobradoOverrideByKey, [`${devId}:${target.mes}`]);
    }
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
    persistRequest(`/api/reservas/${encodeURIComponent(reservaId)}`, {
      method: "PATCH",
      body: JSON.stringify({
        estado: "Cobrado",
        fechaCobro: target?.fechaCobro ?? today,
      }),
    });
  };

  const cambiarEstadoReserva = (reservaId: string, estado: EstadoReserva) => {
    const today = new Date().toISOString().slice(0, 10);
    const target = allReservas.find((r) => r.id === reservaId);
    if (target) {
      const devId = target.desarrolloId ?? "rdls-1";
      clearOverrideForKeys(setCobradoOverrideByKey, [`${devId}:${target.mes}`]);
    }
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
    persistRequest(`/api/reservas/${encodeURIComponent(reservaId)}`, {
      method: "PATCH",
      body: JSON.stringify({
        estado,
        fechaCobro:
          estado === "Cobrado" ? (target?.fechaCobro ?? today) : null,
      }),
    });
  };

  const agregarReserva = (input: NuevaReservaInput): ReservaFactura => {
    const seq = ++localRecordSeq;
    const nextNum = 101 + reservas.length + seq;
    const prefix = selectedDesarrollo === "torre-2-rdls" ? "T2" : "R";
    const codigo = `${prefix}-${nextNum}`;
    const tc = input.moneda === "USD" ? Math.max(1, input.tipoCambio) : 1;
    const montoOriginal = Math.round(input.noches * input.tarifaDiaria);
    const montoNetoArs = Math.round(montoOriginal * tc);
    const today = new Date().toISOString().slice(0, 10);
    const facturaSeq = String(1841 + allReservas.length + seq).padStart(8, "0");

    const nueva: ReservaFactura = {
      id: `res-${Date.now()}-${seq}`,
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
    clearOverrideForKeys(setFacturadoOverrideByKey, [
      `${selectedDesarrollo}:${input.mes}`,
    ]);
    clearOverrideForKeys(setCobradoOverrideByKey, [
      `${selectedDesarrollo}:${input.mes}`,
    ]);
    persistRequest("/api/reservas", {
      method: "POST",
      body: JSON.stringify(nueva),
    });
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

    persistRequest("/api/unidades", {
      method: "POST",
      body: JSON.stringify({
        desarrolloId: selectedDesarrollo,
        ...nuevaUnidad,
      }),
    });

    return { ok: true, unidad: nuevaUnidad };
  };

  const cambiarEstadoUnidad = async (
    codigo: string,
    estadoEtapa: EstadoEtapaUnidad,
  ): Promise<{ ok: boolean; error?: string }> => {
    const normalized = codigo.trim().toLowerCase();
    if (!normalized) {
      return { ok: false, error: "Codigo de unidad invalido." };
    }

    const targetDesarrollo = selectedDesarrollo;
    const previousEstado = desarrolloActual.unidadesDetalle.find(
      (u) => u.codigo.toLowerCase() === normalized,
    )?.estadoEtapa;

    const applyEstado = (nextEstado: EstadoEtapaUnidad) => {
      setDesarrollos((prev) =>
        prev.map((d) =>
          d.id === targetDesarrollo
            ? {
                ...d,
                unidadesDetalle: d.unidadesDetalle.map((u) =>
                  u.codigo.toLowerCase() === normalized
                    ? { ...u, estadoEtapa: nextEstado }
                    : u,
                ),
              }
            : d,
        ),
      );
    };

    applyEstado(estadoEtapa);

    try {
      const res = await fetch(
        `/api/unidades/${encodeURIComponent(codigo.trim())}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            desarrolloId: targetDesarrollo,
            estadoEtapa,
          }),
        },
      );

      if (!res.ok) {
        const bodyText = await res.text().catch(() => "");
        let errorMsg = `No se pudo guardar el estado de ${codigo.trim()} (${res.status}).`;
        try {
          const parsed = JSON.parse(bodyText) as { error?: string };
          if (parsed?.error) errorMsg = parsed.error;
        } catch {
          // Usar mensaje por defecto
        }
        console.error(
          "[SurDataContext] Error persistiendo estadoEtapa:",
          res.status,
          bodyText,
        );
        if (previousEstado) {
          applyEstado(previousEstado);
        }
        return { ok: false, error: errorMsg };
      }

      return { ok: true };
    } catch (err) {
      console.error(
        "[SurDataContext] Error de red persistiendo estadoEtapa:",
        err,
      );
      if (previousEstado) {
        applyEstado(previousEstado);
      }
      return {
        ok: false,
        error: `No se pudo guardar el estado de ${codigo.trim()} en la base de datos.`,
      };
    }
  };

  const cambiarEstadoUnidades = async (
    codigos: string[],
    estadoEtapa: EstadoEtapaUnidad,
  ): Promise<{ ok: boolean; failed: string[]; error?: string }> => {
    const uniqueEntries: Array<{ raw: string; normalized: string }> = [];
    const seen = new Set<string>();
    for (const codigo of codigos) {
      const raw = codigo.trim();
      const normalized = raw.toLowerCase();
      if (!normalized || seen.has(normalized)) continue;
      seen.add(normalized);
      uniqueEntries.push({ raw, normalized });
    }

    if (uniqueEntries.length === 0) {
      return { ok: true, failed: [] };
    }

    const targetDesarrollo = selectedDesarrollo;
    const previousEstados = new Map<string, EstadoEtapaUnidad>();
    for (const u of desarrolloActual.unidadesDetalle) {
      const norm = u.codigo.toLowerCase();
      if (seen.has(norm)) {
        previousEstados.set(norm, u.estadoEtapa);
      }
    }

    setDesarrollos((prev) =>
      prev.map((d) =>
        d.id === targetDesarrollo
          ? {
              ...d,
              unidadesDetalle: d.unidadesDetalle.map((u) =>
                seen.has(u.codigo.toLowerCase())
                  ? { ...u, estadoEtapa }
                  : u,
              ),
            }
          : d,
      ),
    );

    const results = await Promise.all(
      uniqueEntries.map(async ({ raw, normalized }) => {
        try {
          const res = await fetch(
            `/api/unidades/${encodeURIComponent(raw)}`,
            {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                desarrolloId: targetDesarrollo,
                estadoEtapa,
              }),
            },
          );

          if (!res.ok) {
            const bodyText = await res.text().catch(() => "");
            let errorMsg = `No se pudo guardar el estado de ${raw} (${res.status}).`;
            try {
              const parsed = JSON.parse(bodyText) as { error?: string };
              if (parsed?.error) errorMsg = parsed.error;
            } catch {
              // Usar mensaje por defecto
            }
            console.error(
              "[SurDataContext] Error persistiendo estadoEtapa en lote:",
              raw,
              res.status,
              bodyText,
            );
            return { raw, normalized, ok: false as const, error: errorMsg };
          }

          return { raw, normalized, ok: true as const };
        } catch (err) {
          console.error(
            "[SurDataContext] Error de red persistiendo estadoEtapa en lote:",
            raw,
            err,
          );
          return {
            raw,
            normalized,
            ok: false as const,
            error: `No se pudo guardar el estado de ${raw} en la base de datos.`,
          };
        }
      }),
    );

    const failedResults = results.filter((r) => !r.ok);
    if (failedResults.length > 0) {
      const failedSet = new Set(failedResults.map((r) => r.normalized));
      setDesarrollos((prev) =>
        prev.map((d) =>
          d.id === targetDesarrollo
            ? {
                ...d,
                unidadesDetalle: d.unidadesDetalle.map((u) => {
                  const norm = u.codigo.toLowerCase();
                  if (!failedSet.has(norm)) return u;
                  const prevEstado = previousEstados.get(norm);
                  return prevEstado ? { ...u, estadoEtapa: prevEstado } : u;
                }),
              }
            : d,
        ),
      );

      const failedCodigos = failedResults.map((r) => r.raw);
      const firstError = failedResults[0]?.error;
      const summaryError =
        failedCodigos.length === uniqueEntries.length
          ? firstError ?? "No se pudo actualizar el estado de las unidades."
          : `No se pudo actualizar ${failedCodigos.length} de ${uniqueEntries.length} unidades (${failedCodigos.join(", ")}).`;

      return {
        ok: false,
        failed: failedCodigos,
        error: summaryError,
      };
    }

    return { ok: true, failed: [] };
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

    persistRequest(`/api/unidades/${encodeURIComponent(codigo.trim())}`, {
      method: "PATCH",
      body: JSON.stringify({
        desarrolloId: selectedDesarrollo,
        ...patch,
      }),
    });
  };

  const agregarInversor = async (
    input: NuevoInversorInput,
  ): Promise<AgregarInversorResult> => {
    const prefix = selectedDesarrollo === "torre-2-rdls" ? "t2-inv" : "inv";
    const id = `${prefix}-${Date.now()}`;

    const nuevo: InversorPool = {
      id,
      desarrolloId: selectedDesarrollo,
      nombre: input.nombre.trim(),
      email: input.email?.trim() ?? "",
      cuit: input.cuit?.trim() ?? "",
      unidad: input.unidad.trim(),
      porcentaje: Number(input.porcentaje),
      banco: input.banco?.trim() ?? "",
      cbu: input.cbu?.trim() ?? "",
    };

    const desarrolloTarget = selectedDesarrollo;
    setAllInversores((prev) => [...prev, nuevo]);

    setPagosByDesarrollo((prev) => {
      const currentDesPagos = prev[desarrolloTarget];
      const updatedDesPagos = { ...currentDesPagos };
      for (const mesOpt of MESES_POOL) {
        updatedDesPagos[mesOpt.id] = {
          ...(currentDesPagos?.[mesOpt.id] ?? {}),
          [id]: {
            estadoPago: "Pendiente",
            codigoTxn: null,
            fechaPago: null,
            mailEnviado: false,
            fechaMailEnviado: null,
          },
        };
      }
      return {
        ...prev,
        [desarrolloTarget]: updatedDesPagos,
      };
    });

    const revertOptimisticInsert = () => {
      setAllInversores((prev) => prev.filter((inv) => inv.id !== id));
      setPagosByDesarrollo((prev) => {
        const currentDesPagos = prev[desarrolloTarget];
        if (!currentDesPagos) return prev;
        const updatedDesPagos = { ...currentDesPagos };
        for (const mesOpt of MESES_POOL) {
          const mesPagos = currentDesPagos[mesOpt.id];
          if (mesPagos && id in mesPagos) {
            const rest = { ...mesPagos };
            delete rest[id];
            updatedDesPagos[mesOpt.id] = rest;
          }
        }
        return {
          ...prev,
          [desarrolloTarget]: updatedDesPagos,
        };
      });
    };

    try {
      const res = await fetch("/api/inversores", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(nuevo),
      });

      if (!res.ok) {
        const bodyText = await res.text().catch(() => "");
        let errorMsg = `No se pudo crear el inversor (${res.status}).`;
        try {
          const parsed = JSON.parse(bodyText) as { error?: string };
          if (parsed?.error) errorMsg = parsed.error;
        } catch {
          // Usar mensaje por defecto
        }
        revertOptimisticInsert();
        return { ok: false, error: errorMsg };
      }

      return { ok: true, inversor: nuevo };
    } catch (err) {
      console.error("[SurDataContext] Error creando inversor:", err);
      revertOptimisticInsert();
      return {
        ok: false,
        error: "Error de red al guardar el inversor.",
      };
    }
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
          email: patch.email !== undefined ? patch.email.trim() : inv.email,
          cuit: patch.cuit !== undefined ? patch.cuit.trim() : inv.cuit,
          unidad:
            patch.unidad !== undefined ? patch.unidad.trim() : inv.unidad,
          porcentaje: nextPorcentaje,
          banco: patch.banco !== undefined ? patch.banco.trim() : inv.banco,
          cbu: patch.cbu !== undefined ? patch.cbu.trim() : inv.cbu,
        };
      }),
    );

    persistRequest(`/api/inversores/${encodeURIComponent(inversorId)}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    });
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
    persistRequest(`/api/inversores/${encodeURIComponent(inversorId)}`, {
      method: "PATCH",
      body: JSON.stringify({ porcentaje: clamped }),
    });
  };

  const actualizarPreferenciaInversor = async (
    inversorIds: string[],
    preferencia: PreferenciaNotificacion,
  ): Promise<{ ok: boolean; error?: string }> => {
    const uniqueIds = Array.from(
      new Set(inversorIds.map((id) => id.trim()).filter(Boolean)),
    );
    if (uniqueIds.length === 0) {
      return { ok: true };
    }

    const idSet = new Set(uniqueIds);
    const previousById = new Map<string, PreferenciaNotificacion | undefined>();
    for (const inv of allInversores) {
      if (idSet.has(inv.id)) {
        previousById.set(inv.id, inv.preferenciaNotificacion);
      }
    }

    setAllInversores((prev) =>
      prev.map((inv) =>
        idSet.has(inv.id)
          ? { ...inv, preferenciaNotificacion: preferencia }
          : inv,
      ),
    );

    try {
      const results = await Promise.all(
        uniqueIds.map(async (id) => {
          const res = await fetch(
            `/api/inversores/${encodeURIComponent(id)}`,
            {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ preferenciaNotificacion: preferencia }),
            },
          );
          if (!res.ok) {
            const bodyText = await res.text().catch(() => "");
            let errorMsg = `No se pudo actualizar la preferencia (${res.status}).`;
            try {
              const parsed = JSON.parse(bodyText) as { error?: string };
              if (parsed?.error) errorMsg = parsed.error;
            } catch {
              // Usar mensaje por defecto
            }
            return { ok: false as const, error: errorMsg };
          }
          return { ok: true as const };
        }),
      );

      const failed = results.find((r) => !r.ok);
      if (failed && !failed.ok) {
        setAllInversores((prev) =>
          prev.map((inv) =>
            idSet.has(inv.id)
              ? { ...inv, preferenciaNotificacion: previousById.get(inv.id) }
              : inv,
          ),
        );
        return { ok: false, error: failed.error };
      }

      return { ok: true };
    } catch (err) {
      console.error(
        "[SurDataContext] Error persistiendo preferenciaNotificacion:",
        err,
      );
      setAllInversores((prev) =>
        prev.map((inv) =>
          idSet.has(inv.id)
            ? { ...inv, preferenciaNotificacion: previousById.get(inv.id) }
            : inv,
        ),
      );
      return {
        ok: false,
        error: "Error de red al guardar preferencia de notificación.",
      };
    }
  };

  const eliminarInversores = async (
    inversorIds: string[],
  ): Promise<{ ok: boolean; failed: string[]; error?: string }> => {
    const uniqueIds = Array.from(
      new Set(inversorIds.map((id) => id.trim()).filter(Boolean)),
    );
    if (uniqueIds.length === 0) {
      return { ok: true, failed: [] };
    }

    const idSet = new Set(uniqueIds);
    const removedById = new Map<string, InversorPool>();
    for (const inv of allInversores) {
      if (idSet.has(inv.id)) {
        removedById.set(inv.id, inv);
      }
    }

    setAllInversores((prev) => prev.filter((inv) => !idSet.has(inv.id)));

    const results = await Promise.all(
      uniqueIds.map(async (id) => {
        try {
          const res = await fetch(
            `/api/inversores/${encodeURIComponent(id)}`,
            {
              method: "DELETE",
            },
          );
          if (!res.ok) {
            const bodyText = await res.text().catch(() => "");
            let errorMsg = `No se pudo eliminar el inversor (${res.status}).`;
            try {
              const parsed = JSON.parse(bodyText) as { error?: string };
              if (parsed?.error) errorMsg = parsed.error;
            } catch {
              // Usar mensaje por defecto
            }
            console.error(
              "[SurDataContext] Error eliminando inversor:",
              id,
              res.status,
              bodyText,
            );
            return { id, ok: false as const, error: errorMsg };
          }
          return { id, ok: true as const };
        } catch (err) {
          console.error(
            "[SurDataContext] Error de red eliminando inversor:",
            id,
            err,
          );
          return {
            id,
            ok: false as const,
            error: "Error de red al eliminar inversor.",
          };
        }
      }),
    );

    const failedResults = results.filter((r) => !r.ok);
    if (failedResults.length > 0) {
      const failedIds = failedResults.map((r) => r.id);
      const toRestore = failedIds
        .map((id) => removedById.get(id))
        .filter((inv): inv is InversorPool => inv !== undefined);
      if (toRestore.length > 0) {
        setAllInversores((prev) => {
          const existingIds = new Set(prev.map((inv) => inv.id));
          return [
            ...prev,
            ...toRestore.filter((inv) => !existingIds.has(inv.id)),
          ];
        });
      }
      const firstError = failedResults[0]?.error;
      const summaryError =
        failedIds.length === uniqueIds.length
          ? (firstError ?? "No se pudieron eliminar los inversores.")
          : `No se pudieron eliminar ${failedIds.length} de ${uniqueIds.length} inversores.`;
      return { ok: false, failed: failedIds, error: summaryError };
    }

    return { ok: true, failed: [] };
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
            comentarioAdicional:
              prev[selectedDesarrollo]?.[mes]?.[inversorId]
                ?.comentarioAdicional ?? null,
          },
        },
      },
    }));

    persistRequest("/api/pagos", {
      method: "POST",
      body: JSON.stringify({
        desarrolloId: selectedDesarrollo,
        mes,
        inversorId,
        estadoPago: "Pagado",
        codigoTxn: generatedTxn,
        fechaPago: today,
      }),
    });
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
              comentarioAdicional: currentPago?.comentarioAdicional ?? null,
            }
          : {
              estadoPago: "Pendiente",
              codigoTxn: null,
              fechaPago: null,
              comentarioAdicional: currentPago?.comentarioAdicional ?? null,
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

    persistRequest("/api/pagos", {
      method: "PATCH",
      body: JSON.stringify({
        desarrolloId: selectedDesarrollo,
        mes: selectedMes,
        inversorId,
        estadoPago,
      }),
    });
  };

  const marcarMailEnviadoMes = (mes?: MesPool, inversorIds?: string[]) => {
    const targetMes = mes ?? selectedMes;
    const today = new Date().toISOString().slice(0, 10);
    const targetIds = inversorIds ?? inversores.map((inv) => inv.id);

    setPagosByDesarrollo((prev) => {
      const currentMesPagos = prev[selectedDesarrollo]?.[targetMes] ?? {};
      const nextMesPagos: Record<string, PagoInversorMes> = {
        ...currentMesPagos,
      };

      for (const id of targetIds) {
        const existing = currentMesPagos[id];
        nextMesPagos[id] = {
          estadoPago: existing?.estadoPago ?? "Pendiente",
          codigoTxn: existing?.codigoTxn ?? null,
          fechaPago: existing?.fechaPago ?? null,
          mailEnviado: true,
          fechaMailEnviado: existing?.fechaMailEnviado ?? today,
          comentarioAdicional: existing?.comentarioAdicional ?? null,
        };
      }

      return {
        ...prev,
        [selectedDesarrollo]: {
          ...prev[selectedDesarrollo],
          [targetMes]: nextMesPagos,
        },
      };
    });

    persistRequest("/api/pagos", {
      method: "PATCH",
      body: JSON.stringify({
        desarrolloId: selectedDesarrollo,
        mes: targetMes,
        inversorIds: targetIds,
        mailEnviado: true,
        fechaMailEnviado: today,
      }),
    });
  };

  const agregarGastoExtra = (input: NuevoGastoExtraInput) => {
    const seq = ++localRecordSeq;
    const frecuencia = input.frecuencia ?? "Unico";
    const modalidad = input.modalidad ?? "Fijo";
    const nuevo: GastoExtraordinario = {
      id: `ge-${Date.now()}-${seq}`,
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
    const affectedKeys = MESES_POOL.filter((m) =>
      gastoAplicaEnMes(nuevo, m.id),
    ).map((m) => `${selectedDesarrollo}:${m.id}`);
    clearOverrideForKeys(setGastosExtraOverrideByKey, affectedKeys);
    persistRequest("/api/gastos", {
      method: "POST",
      body: JSON.stringify(nuevo),
    });
  };

  const editarGastoExtra = (
    gastoId: string,
    patch: { concepto?: string; monto?: number; categoria?: string },
  ) => {
    const target = allGastosExtra.find((g) => g.id === gastoId);
    if (!target) return;

    const nextConcepto =
      patch.concepto !== undefined ? patch.concepto.trim() : undefined;
    const nextCategoria =
      patch.categoria !== undefined ? patch.categoria.trim() : undefined;
    const isPorcentual = (target.modalidad ?? "Fijo") === "Porcentual";
    const nextMonto =
      patch.monto !== undefined && Number.isFinite(patch.monto)
        ? isPorcentual
          ? Math.max(0, Math.min(100, patch.monto))
          : Math.max(0, patch.monto)
        : undefined;

    if (
      nextMonto !== undefined &&
      getAlicuotaKey(target) === null
    ) {
      const devId = target.desarrolloId ?? "rdls-1";
      const affectedKeys = MESES_POOL.filter((m) =>
        gastoAplicaEnMes(target, m.id),
      ).map((m) => `${devId}:${m.id}`);
      clearOverrideForKeys(setGastosExtraOverrideByKey, affectedKeys);
    }

    const body: Record<string, unknown> = {};
    if (nextConcepto) body.concepto = nextConcepto;
    if (nextCategoria) body.categoria = nextCategoria;
    if (nextMonto !== undefined) body.monto = nextMonto;
    if (Object.keys(body).length === 0) return;

    setAllGastosExtra((prev) =>
      prev.map((g) =>
        g.id === gastoId
          ? {
              ...g,
              ...(nextConcepto ? { concepto: nextConcepto } : {}),
              ...(nextCategoria ? { categoria: nextCategoria } : {}),
              ...(nextMonto !== undefined ? { monto: nextMonto } : {}),
            }
          : g,
      ),
    );

    persistRequest(`/api/gastos/${encodeURIComponent(gastoId)}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    });
  };

  const eliminarGastoExtra = (gastoId: string) => {
    const target = allGastosExtra.find((g) => g.id === gastoId);
    if (target && getAlicuotaKey(target) === null) {
      const devId = target.desarrolloId ?? "rdls-1";
      const affectedKeys = MESES_POOL.filter((m) =>
        gastoAplicaEnMes(target, m.id),
      ).map((m) => `${devId}:${m.id}`);
      clearOverrideForKeys(setGastosExtraOverrideByKey, affectedKeys);
    }
    setAllGastosExtra((prev) => prev.filter((g) => g.id !== gastoId));
    persistRequest(`/api/gastos/${encodeURIComponent(gastoId)}`, {
      method: "DELETE",
    });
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
    persistRequest("/api/gastos/categorias", {
      method: "POST",
      body: JSON.stringify({ nombre: trimmed }),
    });
  };

  const cambiarCategoriaGasto = (gastoId: string, categoria: string) => {
    const trimmed = categoria.trim();
    if (!trimmed) return;
    setAllGastosExtra((prev) =>
      prev.map((g) => (g.id === gastoId ? { ...g, categoria: trimmed } : g)),
    );
    persistRequest(`/api/gastos/${encodeURIComponent(gastoId)}`, {
      method: "PATCH",
      body: JSON.stringify({ categoria: trimmed }),
    });
  };

  const actualizarMontoGasto = (gastoId: string, monto: number) => {
    if (!Number.isFinite(monto)) return;
    const target = allGastosExtra.find((g) => g.id === gastoId);
    if (target && getAlicuotaKey(target) === null) {
      const devId = target.desarrolloId ?? "rdls-1";
      const affectedKeys = MESES_POOL.filter((m) =>
        gastoAplicaEnMes(target, m.id),
      ).map((m) => `${devId}:${m.id}`);
      clearOverrideForKeys(setGastosExtraOverrideByKey, affectedKeys);
    }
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
    const isPorcentual = (target?.modalidad ?? "Fijo") === "Porcentual";
    const clamped = isPorcentual
      ? Math.max(0, Math.min(100, monto))
      : Math.max(0, monto);
    persistRequest(`/api/gastos/${encodeURIComponent(gastoId)}`, {
      method: "PATCH",
      body: JSON.stringify({ monto: clamped }),
    });
  };

  const actualizarFrecuenciaGasto = (
    gastoId: string,
    frecuencia: FrecuenciaGasto,
  ) => {
    setAllGastosExtra((prev) =>
      prev.map((g) => (g.id === gastoId ? { ...g, frecuencia } : g)),
    );
    persistRequest(`/api/gastos/${encodeURIComponent(gastoId)}`, {
      method: "PATCH",
      body: JSON.stringify({ frecuencia }),
    });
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

    persistRequest("/api/deducciones", {
      method: "PUT",
      body: JSON.stringify({
        desarrolloId: selectedDesarrollo,
        mes: "",
        ...(nextComercializadora !== undefined
          ? { comercializadoraMantenimiento: nextComercializadora }
          : {}),
        ...(nextFiduciario !== undefined ? { fiduciario: nextFiduciario } : {}),
        ...(nextPrestadora !== undefined
          ? { prestadoraServiciosSeguros: nextPrestadora }
          : {}),
      }),
    });
  };

  const guardarResumenInlineMes = (input: GuardarResumenInlineInput) => {
    const overrideKey = `${selectedDesarrollo}:${input.mes}`;
    setDeduccionesOverrideByKey((prev) => ({
      ...prev,
      [overrideKey]: {
        comercializadoraMantenimiento: Math.max(
          0,
          Math.min(100, input.comercializadoraMantenimiento),
        ),
        fiduciario: Math.max(0, Math.min(100, input.fiduciario)),
        prestadoraServiciosSeguros: Math.max(
          0,
          Math.min(100, input.prestadoraServiciosSeguros),
        ),
      },
    }));

    if (input.facturadoTotal !== undefined) {
      const nextFacturado = Math.max(0, Math.round(input.facturadoTotal));
      const naturalFacturado = reservas
        .filter((r) => r.mes === input.mes)
        .reduce((acc, r) => acc + r.montoNetoArs, 0);

      setFacturadoOverrideByKey((prev) => {
        if (nextFacturado === naturalFacturado) {
          if (!(overrideKey in prev)) return prev;
          const next = { ...prev };
          delete next[overrideKey];
          return next;
        }
        return { ...prev, [overrideKey]: nextFacturado };
      });
    }

    const nextCobrado = Math.max(0, Math.round(input.cobradoNeto));
    const naturalCobrado = reservas
      .filter((r) => r.mes === input.mes && r.estado === "Cobrado")
      .reduce((acc, r) => acc + r.montoNetoArs, 0);

    setCobradoOverrideByKey((prev) => {
      if (nextCobrado === naturalCobrado) {
        if (!(overrideKey in prev)) return prev;
        const next = { ...prev };
        delete next[overrideKey];
        return next;
      }
      return { ...prev, [overrideKey]: nextCobrado };
    });

    const nextGastosExtra = Math.max(
      0,
      Math.round(input.gastosExtraordinarios),
    );
    setGastosExtraOverrideByKey((prev) => ({
      ...prev,
      [overrideKey]: nextGastosExtra,
    }));

    const nextFacturadoVal =
      input.facturadoTotal !== undefined
        ? Math.max(0, Math.round(input.facturadoTotal))
        : undefined;
    const naturalFacturado = reservas
      .filter((r) => r.mes === input.mes)
      .reduce((acc, r) => acc + r.montoNetoArs, 0);

    persistRequest("/api/deducciones", {
      method: "PUT",
      body: JSON.stringify({
        desarrolloId: selectedDesarrollo,
        mes: input.mes,
        comercializadoraMantenimiento: Math.max(
          0,
          Math.min(100, input.comercializadoraMantenimiento),
        ),
        fiduciario: Math.max(0, Math.min(100, input.fiduciario)),
        prestadoraServiciosSeguros: Math.max(
          0,
          Math.min(100, input.prestadoraServiciosSeguros),
        ),
        ...(nextFacturadoVal !== undefined
          ? {
              facturadoOverride:
                nextFacturadoVal === naturalFacturado ? null : nextFacturadoVal,
            }
          : {}),
        cobradoOverride: nextCobrado === naturalCobrado ? null : nextCobrado,
        gastosExtraOverride: nextGastosExtra,
      }),
    });
  };

  const agregarUsuario = (input: NuevoUsuarioInput): UsuarioSistema => {
    const estadoInicial: EstadoUsuario = input.estado ?? "Pendiente";
    const nuevo: UsuarioSistema = {
      id: `usr-${Date.now()}-${++localRecordSeq}`,
      nombre: input.nombre.trim(),
      email: input.email.trim(),
      rol: input.rol,
      alcance: input.alcance.trim(),
      estado: estadoInicial,
      ultimoAcceso:
        estadoInicial === "Activo" ? "Recien creado" : "Invitacion enviada",
    };
    setUsuarios((prev) => [nuevo, ...prev]);
    persistRequest("/api/usuarios", {
      method: "POST",
      body: JSON.stringify(nuevo),
    });
    return nuevo;
  };

  const actualizarUsuario = (
    id: string,
    patch: Partial<Omit<UsuarioSistema, "id">>,
  ) => {
    setUsuarios((prev) =>
      prev.map((u) => (u.id === id ? { ...u, ...patch } : u)),
    );
    persistRequest(`/api/usuarios/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    });
  };

  const cambiarEstadoUsuario = (id: string, estado: EstadoUsuario) => {
    setUsuarios((prev) =>
      prev.map((u) => (u.id === id ? { ...u, estado } : u)),
    );
    persistRequest(`/api/usuarios/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify({ estado }),
    });
  };

  const eliminarUsuario = (id: string) => {
    setUsuarios((prev) => prev.filter((u) => u.id !== id));
    persistRequest(`/api/usuarios/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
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
        cambiarEstadoUnidades,
        actualizarUnidad,
        agregarInversor,
        actualizarInversor,
        actualizarPorcentajeInversor,
        actualizarPreferenciaInversor,
        eliminarInversores,
        registrarPagoInversor,
        cambiarEstadoPagoInversor,
        marcarMailEnviadoMes,
        agregarGastoExtra,
        editarGastoExtra,
        eliminarGastoExtra,
        agregarCategoriaGasto,
        cambiarCategoriaGasto,
        actualizarMontoGasto,
        actualizarFrecuenciaGasto,
        actualizarPorcentajes,
        guardarResumenInlineMes,
        usuarios,
        agregarUsuario,
        actualizarUsuario,
        cambiarEstadoUsuario,
        eliminarUsuario,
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
