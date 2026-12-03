export type DesarrolloId = "rdls-1" | "torre-2-rdls";

export type EstadoEtapaUnidad = "Activa en Pool" | "En construccion";

export interface UnidadDetalle {
  codigo: string;
  piso: number;
  tipologia: string;
  m2: number;
  estadoEtapa: EstadoEtapaUnidad;
}

export interface DesarrolloInfo {
  id: DesarrolloId;
  nombre: string;
  nombreCorto: string;
  codigo: string;
  ubicacion: string;
  fideicomiso: string;
  unidadesTotales: number;
  estado: "Activo" | "En Expansion";
  criterio: string;
  deptos: string[];
  unidadesDetalle: UnidadDetalle[];
}

function buildUnidadesTorre(
  pisos: number,
  activasSet?: Set<string>,
): UnidadDetalle[] {
  const letras = ["A", "B", "C", "D"] as const;
  const specs: Record<(typeof letras)[number], { tipologia: string; m2: number }> = {
    A: { tipologia: "2 Ambientes", m2: 50 },
    B: { tipologia: "1 Ambiente", m2: 36 },
    C: { tipologia: "1 Ambiente", m2: 38 },
    D: { tipologia: "2 Ambientes", m2: 52 },
  };
  const result: UnidadDetalle[] = [];
  for (let piso = 1; piso <= pisos; piso++) {
    for (const letra of letras) {
      const codigo = `${piso}${letra}`;
      const estadoEtapa: EstadoEtapaUnidad =
        !activasSet || activasSet.has(codigo)
          ? "Activa en Pool"
          : "En construccion";
      result.push({
        codigo,
        piso,
        tipologia: specs[letra].tipologia,
        m2: specs[letra].m2,
        estadoEtapa,
      });
    }
  }
  return result;
}

const RDLS_1_UNIDADES = buildUnidadesTorre(5, new Set(["1A", "1B", "1C", "1D"]));
const TORRE_2_UNIDADES = buildUnidadesTorre(
  6,
  new Set(["1A", "1B", "2A", "2B", "3A", "3B"]),
);

export const DESARROLLOS: DesarrolloInfo[] = [
  {
    id: "rdls-1",
    nombre: "Rincon de los Sauces 1",
    nombreCorto: "RDLS 1",
    codigo: "RDLS-1",
    ubicacion: "Rincon de los Sauces, Neuquen",
    fideicomiso: "Fideicomiso RDLS 1",
    unidadesTotales: 20,
    estado: "Activo",
    criterio: "Percibido",
    deptos: RDLS_1_UNIDADES.map((u) => u.codigo),
    unidadesDetalle: RDLS_1_UNIDADES,
  },
  {
    id: "torre-2-rdls",
    nombre: "Torre 2 RDLS",
    nombreCorto: "Torre 2",
    codigo: "RDLS-2",
    ubicacion: "Rincon de los Sauces, Neuquen",
    fideicomiso: "Fideicomiso Torre 2 RDLS",
    unidadesTotales: 24,
    estado: "En Expansion",
    criterio: "Percibido (Proyectado)",
    deptos: TORRE_2_UNIDADES.map((u) => u.codigo),
    unidadesDetalle: TORRE_2_UNIDADES,
  },
];

export type MesPool = "2026-08" | "2026-09" | "2026-10";

export interface MesOption {
  id: MesPool;
  label: string;
  shortLabel: string;
}

export const MESES_POOL: MesOption[] = [
  { id: "2026-08", label: "Agosto 2026", shortLabel: "Ago 2026" },
  { id: "2026-09", label: "Septiembre 2026", shortLabel: "Sep 2026" },
  { id: "2026-10", label: "Octubre 2026", shortLabel: "Oct 2026" },
];

export type EstadoReserva = "Cobrado" | "Pendiente";
export type MonedaOperacion = "ARS" | "USD";

export interface ReservaFactura {
  id: string;
  desarrolloId?: DesarrolloId;
  codigo: string;
  mes: MesPool;
  fechaEmision: string;
  empresa: string;
  huesped: string;
  depto: string;
  noches: number;
  moneda: MonedaOperacion;
  tarifaDiaria: number;
  tipoCambio: number;
  montoOriginal: number;
  montoNetoArs: number;
  facturaNro: string;
  estado: EstadoReserva;
  fechaCobro: string | null;
  origen: "Administracion Neuquen" | "Portal Corporativo";
}

export interface ConfiguracionDeducciones {
  comercializadoraMantenimiento: number;
  fiduciario: number;
  prestadoraServiciosSeguros: number;
}

export type CategoriaGastoExtra = string;

export const INITIAL_CATEGORIAS_GASTO: CategoriaGastoExtra[] = [
  "Alicuotas del Pool",
  "Mantenimiento Edilicio",
  "Equipamiento",
  "Servicios",
  "Seguros y Tasas",
  "Otros",
];

export type FrecuenciaGasto = "Unico" | "Mensual" | "Trimestral" | "Anual";
export type ModalidadGasto = "Fijo" | "Porcentual";

export interface GastoExtraordinario {
  id: string;
  desarrolloId?: DesarrolloId;
  mes: MesPool;
  fecha: string;
  concepto: string;
  categoria: CategoriaGastoExtra;
  depto: string;
  monto: number;
  frecuencia?: FrecuenciaGasto;
  modalidad?: ModalidadGasto;
  comprobante: string;
  responsable: string;
}

export type EstadoPagoInversor = "Pagado" | "Pendiente";

export interface InversorPool {
  id: string;
  desarrolloId?: DesarrolloId;
  nombre: string;
  porcentaje: number;
  unidad: string;
  cbu: string;
  banco: string;
  cuit: string;
}

export interface PagoInversorMes {
  estadoPago: EstadoPagoInversor;
  codigoTxn: string | null;
  fechaPago: string | null;
}

export interface InversorLiquidacion extends InversorPool {
  estadoPago: EstadoPagoInversor;
  codigoTxn: string | null;
  fechaPago: string | null;
  montoLiquidar: number;
}

export const INITIAL_DEDUCCIONES: ConfiguracionDeducciones = {
  comercializadoraMantenimiento: 30,
  fiduciario: 12,
  prestadoraServiciosSeguros: 7,
};

export const INITIAL_RESERVAS: ReservaFactura[] = [
  // Agosto 2026 (Datos base exactos RDLS 1)
  {
    id: "res-101",
    codigo: "R-101",
    mes: "2026-08",
    fechaEmision: "2026-08-01",
    empresa: "YPF / AESA",
    huesped: "Equipo Operaciones Perforacion",
    depto: "1A",
    noches: 20,
    moneda: "ARS",
    tarifaDiaria: 90000,
    tipoCambio: 1,
    montoOriginal: 1800000,
    montoNetoArs: 1800000,
    facturaNro: "A-0001-082",
    estado: "Cobrado",
    fechaCobro: "2026-08-28",
    origen: "Administracion Neuquen",
  },
  {
    id: "res-102",
    codigo: "R-102",
    mes: "2026-08",
    fechaEmision: "2026-08-10",
    empresa: "Vista Energy",
    huesped: "Supervision Completacion",
    depto: "2B",
    noches: 10,
    moneda: "USD",
    tarifaDiaria: 100,
    tipoCambio: 1520,
    montoOriginal: 1000,
    montoNetoArs: 1520000,
    facturaNro: "A-0001-083",
    estado: "Pendiente",
    fechaCobro: null,
    origen: "Administracion Neuquen",
  },
  {
    id: "res-103",
    codigo: "R-103",
    mes: "2026-08",
    fechaEmision: "2026-08-15",
    empresa: "Tecpetrol",
    huesped: "Ingenieria de Campo",
    depto: "3A",
    noches: 15,
    moneda: "ARS",
    tarifaDiaria: 100000,
    tipoCambio: 1,
    montoOriginal: 1500000,
    montoNetoArs: 1500000,
    facturaNro: "A-0001-084",
    estado: "Cobrado",
    fechaCobro: "2026-08-25",
    origen: "Portal Corporativo",
  },
  // Septiembre 2026
  {
    id: "res-104",
    codigo: "R-104",
    mes: "2026-09",
    fechaEmision: "2026-09-02",
    empresa: "Chevron",
    huesped: "Gerencia de Proyecto RDLS",
    depto: "1B",
    noches: 14,
    moneda: "USD",
    tarifaDiaria: 110,
    tipoCambio: 1530,
    montoOriginal: 1540,
    montoNetoArs: 2356200,
    facturaNro: "FC-A 0004-00001875",
    estado: "Cobrado",
    fechaCobro: "2026-09-19",
    origen: "Portal Corporativo",
  },
  {
    id: "res-105",
    codigo: "R-105",
    mes: "2026-09",
    fechaEmision: "2026-09-07",
    empresa: "Techint",
    huesped: "Jefatura de Obra Ductos",
    depto: "1C",
    noches: 15,
    moneda: "ARS",
    tarifaDiaria: 130000,
    tipoCambio: 1,
    montoOriginal: 1950000,
    montoNetoArs: 1950000,
    facturaNro: "FC-A 0004-00001876",
    estado: "Cobrado",
    fechaCobro: "2026-09-24",
    origen: "Administracion Neuquen",
  },
  {
    id: "res-106",
    codigo: "R-106",
    mes: "2026-09",
    fechaEmision: "2026-09-12",
    empresa: "YPF",
    huesped: "Coordinacion Logistica",
    depto: "1D",
    noches: 14,
    moneda: "ARS",
    tarifaDiaria: 120000,
    tipoCambio: 1,
    montoOriginal: 1680000,
    montoNetoArs: 1680000,
    facturaNro: "FC-A 0004-00001877",
    estado: "Cobrado",
    fechaCobro: "2026-09-28",
    origen: "Administracion Neuquen",
  },
  {
    id: "res-107",
    codigo: "R-107",
    mes: "2026-09",
    fechaEmision: "2026-09-18",
    empresa: "Vista Energy",
    huesped: "Inspectores Seguridad",
    depto: "2A",
    noches: 8,
    moneda: "USD",
    tarifaDiaria: 105,
    tipoCambio: 1530,
    montoOriginal: 840,
    montoNetoArs: 1285200,
    facturaNro: "FC-A 0004-00001878",
    estado: "Pendiente",
    fechaCobro: null,
    origen: "Portal Corporativo",
  },
  // Octubre 2026
  {
    id: "res-108",
    codigo: "R-108",
    mes: "2026-10",
    fechaEmision: "2026-10-04",
    empresa: "YPF",
    huesped: "Equipo Reservorios",
    depto: "1A",
    noches: 16,
    moneda: "ARS",
    tarifaDiaria: 131250,
    tipoCambio: 1,
    montoOriginal: 2100000,
    montoNetoArs: 2100000,
    facturaNro: "FC-A 0004-00001910",
    estado: "Cobrado",
    fechaCobro: "2026-10-20",
    origen: "Administracion Neuquen",
  },
  {
    id: "res-109",
    codigo: "R-109",
    mes: "2026-10",
    fechaEmision: "2026-10-09",
    empresa: "Chevron",
    huesped: "Especialistas Drilling",
    depto: "1B",
    noches: 12,
    moneda: "USD",
    tarifaDiaria: 115,
    tipoCambio: 1550,
    montoOriginal: 1380,
    montoNetoArs: 2139000,
    facturaNro: "FC-A 0004-00001911",
    estado: "Cobrado",
    fechaCobro: "2026-10-25",
    origen: "Portal Corporativo",
  },
  {
    id: "res-110",
    codigo: "R-110",
    mes: "2026-10",
    fechaEmision: "2026-10-14",
    empresa: "Techint",
    huesped: "Supervision Montaje",
    depto: "1C",
    noches: 14,
    moneda: "ARS",
    tarifaDiaria: 132143,
    tipoCambio: 1,
    montoOriginal: 1850000,
    montoNetoArs: 1850000,
    facturaNro: "FC-A 0004-00001912",
    estado: "Pendiente",
    fechaCobro: null,
    origen: "Administracion Neuquen",
  },
  {
    id: "res-111",
    codigo: "R-111",
    mes: "2026-10",
    fechaEmision: "2026-10-18",
    empresa: "Tecpetrol",
    huesped: "Ingenieria Produccion",
    depto: "1D",
    noches: 12,
    moneda: "ARS",
    tarifaDiaria: 135000,
    tipoCambio: 1,
    montoOriginal: 1620000,
    montoNetoArs: 1620000,
    facturaNro: "FC-A 0004-00001913",
    estado: "Cobrado",
    fechaCobro: "2026-10-29",
    origen: "Portal Corporativo",
  },
];

export const INITIAL_GASTOS_EXTRA: GastoExtraordinario[] = [
  {
    id: "alicuota-comercializadora",
    mes: "2026-08",
    fecha: "2026-08-01",
    concepto: "Comercializadora y Mantenimiento",
    categoria: "Alicuotas del Pool",
    depto: "Pool Completo",
    monto: 30,
    frecuencia: "Mensual",
    modalidad: "Porcentual",
    comprobante: "Contrato Pool",
    responsable: "Fideicomiso RDLS 1",
  },
  {
    id: "alicuota-fiduciario",
    mes: "2026-08",
    fecha: "2026-08-01",
    concepto: "Honorarios del Fiduciario",
    categoria: "Alicuotas del Pool",
    depto: "Pool Completo",
    monto: 12,
    frecuencia: "Mensual",
    modalidad: "Porcentual",
    comprobante: "Contrato Fideicomiso",
    responsable: "Fideicomiso RDLS 1",
  },
  {
    id: "alicuota-prestadora",
    mes: "2026-08",
    fecha: "2026-08-01",
    concepto: "Prestadora de Servicios y Seguros",
    categoria: "Alicuotas del Pool",
    depto: "Pool Completo",
    monto: 7,
    frecuencia: "Mensual",
    modalidad: "Porcentual",
    comprobante: "Poliza / Convenio Pool",
    responsable: "Fideicomiso RDLS 1",
  },
  {
    id: "ge-rec-01",
    mes: "2026-08",
    fecha: "2026-08-05",
    concepto: "Internet fibra y TV corporativa",
    categoria: "Servicios",
    depto: "Edificio Completo",
    monto: 185000,
    frecuencia: "Mensual",
    modalidad: "Fijo",
    comprobante: "FC-A 0001-00014820",
    responsable: "Administracion Neuquen",
  },
  {
    id: "ge-rec-02",
    mes: "2026-08",
    fecha: "2026-08-05",
    concepto: "Limpieza areas comunes",
    categoria: "Mantenimiento Edilicio",
    depto: "Areas Comunes",
    monto: 240000,
    frecuencia: "Mensual",
    modalidad: "Fijo",
    comprobante: "FC-C 0002-00000402",
    responsable: "Administracion Neuquen",
  },
  {
    id: "ge-rec-03",
    mes: "2026-08",
    fecha: "2026-08-18",
    concepto: "Control de plagas y matafuegos",
    categoria: "Mantenimiento Edilicio",
    depto: "Areas Comunes",
    monto: 160000,
    frecuencia: "Trimestral",
    modalidad: "Fijo",
    comprobante: "FC-C 0001-00000941",
    responsable: "Mantenimiento RDLS",
  },
  {
    id: "ge-rec-04",
    mes: "2026-08",
    fecha: "2026-08-01",
    concepto: "Seguro integral edificio",
    categoria: "Seguros y Tasas",
    depto: "Edificio Completo",
    monto: 980000,
    frecuencia: "Anual",
    modalidad: "Fijo",
    comprobante: "POL-0004-00881240",
    responsable: "Administracion Neuquen",
  },
  {
    id: "ge-01",
    mes: "2026-08",
    fecha: "2026-08-12",
    concepto: "Reparacion valvula caldera central RDLS 1",
    categoria: "Mantenimiento Edilicio",
    depto: "Areas Comunes",
    monto: 145000,
    frecuencia: "Unico",
    modalidad: "Fijo",
    comprobante: "FC-C 0002-00000419",
    responsable: "Administracion Neuquen",
  },
  {
    id: "ge-02",
    mes: "2026-08",
    fecha: "2026-08-21",
    concepto: "Reposicion cerradura digital acceso 2B",
    categoria: "Equipamiento",
    depto: "2B",
    monto: 65000,
    comprobante: "FC-B 0001-00001108",
    responsable: "Mantenimiento RDLS",
  },
  {
    id: "ge-03",
    mes: "2026-09",
    fecha: "2026-09-15",
    concepto: "Service preventivo equipos split 1A a 3A",
    categoria: "Mantenimiento Edilicio",
    depto: "Edificio Completo",
    monto: 190000,
    comprobante: "FC-C 0003-00000892",
    responsable: "Administracion Neuquen",
  },
  {
    id: "ge-04",
    mes: "2026-10",
    fecha: "2026-10-11",
    concepto: "Mantenimiento grupo electrogeno y filtros",
    categoria: "Servicios",
    depto: "Areas Comunes",
    monto: 210000,
    comprobante: "FC-A 0001-00003214",
    responsable: "Administracion Neuquen",
  },
  {
    id: "ge-05",
    mes: "2026-10",
    fecha: "2026-10-22",
    concepto: "Renovacion kit blanqueria corporativa 1D",
    categoria: "Equipamiento",
    depto: "1D",
    monto: 85000,
    comprobante: "FC-B 0002-00000511",
    responsable: "Mantenimiento RDLS",
  },
];

export const INITIAL_INVERSORES: InversorPool[] = [
  {
    id: "inv-01",
    nombre: "Cristian Caprile",
    porcentaje: 12.5,
    unidad: "Depto 50% 1A",
    cbu: "0110599530000014829104",
    banco: "Banco Nacion",
    cuit: "20-28491023-4",
  },
  {
    id: "inv-02",
    nombre: "Fernando Noguerol",
    porcentaje: 12.5,
    unidad: "Depto 50% 1A",
    cbu: "0720194888000036192018",
    banco: "Banco Santander",
    cuit: "20-29584712-6",
  },
  {
    id: "inv-03",
    nombre: "Jose Maria Cullen",
    porcentaje: 12.5,
    unidad: "Depto 50% 1B",
    cbu: "0170099220000067410295",
    banco: "BBVA Argentina",
    cuit: "20-26841930-5",
  },
  {
    id: "inv-04",
    nombre: "Cristian Caprile",
    porcentaje: 12.5,
    unidad: "Depto 50% 1B",
    cbu: "0110599530000014829104",
    banco: "Banco Nacion",
    cuit: "20-28491023-4",
  },
  {
    id: "inv-05",
    nombre: "Fernando Noguerol",
    porcentaje: 12.5,
    unidad: "Depto 50% 1C",
    cbu: "0720194888000036192018",
    banco: "Banco Santander",
    cuit: "20-29584712-6",
  },
  {
    id: "inv-06",
    nombre: "Jose Maria Cullen",
    porcentaje: 12.5,
    unidad: "Depto 50% 1C",
    cbu: "0170099220000067410295",
    banco: "BBVA Argentina",
    cuit: "20-26841930-5",
  },
  {
    id: "inv-07",
    nombre: "Daniel Luzzi",
    porcentaje: 12.5,
    unidad: "Depto 50% 1D",
    cbu: "0070112530004019283746",
    banco: "Banco Galicia",
    cuit: "20-24109482-1",
  },
  {
    id: "inv-08",
    nombre: "Fideicomiso RDLS",
    porcentaje: 12.5,
    unidad: "Depto 50% 1D",
    cbu: "2850590930094128391042",
    banco: "Banco Macro",
    cuit: "30-71829301-2",
  },
];

export const INITIAL_PAGOS_INVERSORES: Record<
  MesPool,
  Record<string, PagoInversorMes>
> = {
  "2026-08": {
    "inv-01": { estadoPago: "Pagado", codigoTxn: "TXN-88412", fechaPago: "2026-09-05" },
    "inv-02": { estadoPago: "Pagado", codigoTxn: "TXN-88413", fechaPago: "2026-09-05" },
    "inv-03": { estadoPago: "Pendiente", codigoTxn: null, fechaPago: null },
    "inv-04": { estadoPago: "Pagado", codigoTxn: "TXN-88414", fechaPago: "2026-09-05" },
    "inv-05": { estadoPago: "Pagado", codigoTxn: "TXN-88415", fechaPago: "2026-09-05" },
    "inv-06": { estadoPago: "Pendiente", codigoTxn: null, fechaPago: null },
    "inv-07": { estadoPago: "Pagado", codigoTxn: "TXN-88416", fechaPago: "2026-09-05" },
    "inv-08": { estadoPago: "Pendiente", codigoTxn: null, fechaPago: null },
  },
  "2026-09": {
    "inv-01": { estadoPago: "Pagado", codigoTxn: "TXN-91201", fechaPago: "2026-10-06" },
    "inv-02": { estadoPago: "Pagado", codigoTxn: "TXN-91202", fechaPago: "2026-10-06" },
    "inv-03": { estadoPago: "Pagado", codigoTxn: "TXN-91203", fechaPago: "2026-10-06" },
    "inv-04": { estadoPago: "Pagado", codigoTxn: "TXN-91204", fechaPago: "2026-10-06" },
    "inv-05": { estadoPago: "Pagado", codigoTxn: "TXN-91205", fechaPago: "2026-10-06" },
    "inv-06": { estadoPago: "Pagado", codigoTxn: "TXN-91206", fechaPago: "2026-10-06" },
    "inv-07": { estadoPago: "Pagado", codigoTxn: "TXN-91207", fechaPago: "2026-10-06" },
    "inv-08": { estadoPago: "Pagado", codigoTxn: "TXN-91208", fechaPago: "2026-10-06" },
  },
  "2026-10": {
    "inv-01": { estadoPago: "Pendiente", codigoTxn: null, fechaPago: null },
    "inv-02": { estadoPago: "Pendiente", codigoTxn: null, fechaPago: null },
    "inv-03": { estadoPago: "Pendiente", codigoTxn: null, fechaPago: null },
    "inv-04": { estadoPago: "Pendiente", codigoTxn: null, fechaPago: null },
    "inv-05": { estadoPago: "Pendiente", codigoTxn: null, fechaPago: null },
    "inv-06": { estadoPago: "Pendiente", codigoTxn: null, fechaPago: null },
    "inv-07": { estadoPago: "Pendiente", codigoTxn: null, fechaPago: null },
    "inv-08": { estadoPago: "Pendiente", codigoTxn: null, fechaPago: null },
  },
};

export const INITIAL_RESERVAS_TORRE_2: ReservaFactura[] = [
  {
    id: "t2-res-01",
    desarrolloId: "torre-2-rdls",
    codigo: "T2-101",
    mes: "2026-08",
    fechaEmision: "2026-08-05",
    empresa: "Pan American Energy",
    huesped: "Proyeccion Equipo Perforacion",
    depto: "1A",
    noches: 12,
    moneda: "USD",
    tarifaDiaria: 115,
    tipoCambio: 1520,
    montoOriginal: 1380,
    montoNetoArs: 2097600,
    facturaNro: "FC-A 0005-00000011",
    estado: "Cobrado",
    fechaCobro: "2026-08-20",
    origen: "Portal Corporativo",
  },
  {
    id: "t2-res-02",
    desarrolloId: "torre-2-rdls",
    codigo: "T2-102",
    mes: "2026-08",
    fechaEmision: "2026-08-16",
    empresa: "Vista Energy",
    huesped: "Supervision Obra Torre 2",
    depto: "2A",
    noches: 10,
    moneda: "ARS",
    tarifaDiaria: 130000,
    tipoCambio: 1,
    montoOriginal: 1300000,
    montoNetoArs: 1300000,
    facturaNro: "FC-A 0005-00000012",
    estado: "Pendiente",
    fechaCobro: null,
    origen: "Administracion Neuquen",
  },
  {
    id: "t2-res-03",
    desarrolloId: "torre-2-rdls",
    codigo: "T2-103",
    mes: "2026-09",
    fechaEmision: "2026-09-08",
    empresa: "YPF",
    huesped: "Ingenieria de Completacion",
    depto: "1B",
    noches: 15,
    moneda: "USD",
    tarifaDiaria: 120,
    tipoCambio: 1530,
    montoOriginal: 1800,
    montoNetoArs: 2754000,
    facturaNro: "FC-A 0005-00000018",
    estado: "Pendiente",
    fechaCobro: null,
    origen: "Portal Corporativo",
  },
];

export const INITIAL_GASTOS_EXTRA_TORRE_2: GastoExtraordinario[] = [
  {
    id: "t2-alicuota-comercializadora",
    desarrolloId: "torre-2-rdls",
    mes: "2026-08",
    fecha: "2026-08-01",
    concepto: "Comercializadora y Mantenimiento",
    categoria: "Alicuotas del Pool",
    depto: "Pool Completo",
    monto: 30,
    frecuencia: "Mensual",
    modalidad: "Porcentual",
    comprobante: "Contrato Pool",
    responsable: "Fideicomiso Torre 2 RDLS",
  },
  {
    id: "t2-alicuota-fiduciario",
    desarrolloId: "torre-2-rdls",
    mes: "2026-08",
    fecha: "2026-08-01",
    concepto: "Honorarios del Fiduciario",
    categoria: "Alicuotas del Pool",
    depto: "Pool Completo",
    monto: 12,
    frecuencia: "Mensual",
    modalidad: "Porcentual",
    comprobante: "Contrato Fideicomiso",
    responsable: "Fideicomiso Torre 2 RDLS",
  },
  {
    id: "t2-alicuota-prestadora",
    desarrolloId: "torre-2-rdls",
    mes: "2026-08",
    fecha: "2026-08-01",
    concepto: "Prestadora de Servicios y Seguros",
    categoria: "Alicuotas del Pool",
    depto: "Pool Completo",
    monto: 7,
    frecuencia: "Mensual",
    modalidad: "Porcentual",
    comprobante: "Poliza / Convenio Pool",
    responsable: "Fideicomiso Torre 2 RDLS",
  },
  {
    id: "t2-ge-01",
    desarrolloId: "torre-2-rdls",
    mes: "2026-08",
    fecha: "2026-08-14",
    concepto: "Habilitacion medidores y tablero electrico Torre 2",
    categoria: "Servicios",
    depto: "Areas Comunes",
    monto: 125000,
    comprobante: "FC-A 0005-00000104",
    responsable: "Administracion Neuquen",
  },
];

export const INITIAL_INVERSORES_TORRE_2: InversorPool[] = [
  {
    id: "t2-inv-01",
    desarrolloId: "torre-2-rdls",
    nombre: "Fideicomiso Expansion Sur",
    porcentaje: 40,
    unidad: "Piso 1 Completo (1A-1B)",
    cbu: "0110599530000088120041",
    banco: "Banco Nacion",
    cuit: "30-71904412-3",
  },
  {
    id: "t2-inv-02",
    desarrolloId: "torre-2-rdls",
    nombre: "Patagonia Capital S.A.",
    porcentaje: 35,
    unidad: "Piso 2 Completo (2A-2B)",
    cbu: "0170099220000091827364",
    banco: "BBVA Argentina",
    cuit: "30-71550291-7",
  },
  {
    id: "t2-inv-03",
    desarrolloId: "torre-2-rdls",
    nombre: "Laura Fernandez",
    porcentaje: 25,
    unidad: "Piso 3 (3A-3B)",
    cbu: "0970022211000055192837",
    banco: "Banco Provincia del Neuquen",
    cuit: "27-29881726-4",
  },
];

export const INITIAL_DEDUCCIONES_POR_DESARROLLO: Record<
  DesarrolloId,
  ConfiguracionDeducciones
> = {
  "rdls-1": INITIAL_DEDUCCIONES,
  "torre-2-rdls": {
    comercializadoraMantenimiento: 30,
    fiduciario: 12,
    prestadoraServiciosSeguros: 7,
  },
};

export const INITIAL_PAGOS_INVERSORES_TORRE_2: Record<
  MesPool,
  Record<string, PagoInversorMes>
> = {
  "2026-08": {
    "t2-inv-01": { estadoPago: "Pendiente", codigoTxn: null, fechaPago: null },
    "t2-inv-02": { estadoPago: "Pendiente", codigoTxn: null, fechaPago: null },
    "t2-inv-03": { estadoPago: "Pendiente", codigoTxn: null, fechaPago: null },
  },
  "2026-09": {
    "t2-inv-01": { estadoPago: "Pendiente", codigoTxn: null, fechaPago: null },
    "t2-inv-02": { estadoPago: "Pendiente", codigoTxn: null, fechaPago: null },
    "t2-inv-03": { estadoPago: "Pendiente", codigoTxn: null, fechaPago: null },
  },
  "2026-10": {
    "t2-inv-01": { estadoPago: "Pendiente", codigoTxn: null, fechaPago: null },
    "t2-inv-02": { estadoPago: "Pendiente", codigoTxn: null, fechaPago: null },
    "t2-inv-03": { estadoPago: "Pendiente", codigoTxn: null, fechaPago: null },
  },
};
