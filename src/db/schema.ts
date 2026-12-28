import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const desarrollos = pgTable("desarrollos", {
  id: text("id").primaryKey(),
  nombre: text("nombre").notNull(),
  nombreCorto: text("nombre_corto").notNull(),
  codigo: text("codigo").notNull(),
  ubicacion: text("ubicacion").notNull(),
  fideicomiso: text("fideicomiso").notNull(),
  unidadesTotales: integer("unidades_totales").notNull(),
  estado: text("estado").notNull(),
  criterio: text("criterio").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const unidadesDetalle = pgTable(
  "unidades_detalle",
  {
    id: serial("id").primaryKey(),
    desarrolloId: text("desarrollo_id")
      .notNull()
      .references(() => desarrollos.id, { onDelete: "cascade" }),
    codigo: text("codigo").notNull(),
    piso: integer("piso").notNull(),
    tipologia: text("tipologia").notNull(),
    m2: integer("m2").notNull(),
    estadoEtapa: text("estado_etapa").notNull(),
  },
  (table) => [
    uniqueIndex("unidades_desarrollo_codigo_idx").on(
      table.desarrolloId,
      table.codigo,
    ),
  ],
);

export const inversores = pgTable("inversores", {
  id: text("id").primaryKey(),
  desarrolloId: text("desarrollo_id")
    .notNull()
    .references(() => desarrollos.id, { onDelete: "cascade" }),
  nombre: text("nombre").notNull(),
  email: text("email").notNull().default(""),
  porcentaje: doublePrecision("porcentaje").notNull(),
  unidad: text("unidad").notNull(),
  cbu: text("cbu").notNull(),
  banco: text("banco").notNull(),
  cuit: text("cuit").notNull(),
  preferenciaNotificacion: text("preferencia_notificacion").notNull().default("ambos"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const reservas = pgTable("reservas", {
  id: text("id").primaryKey(),
  desarrolloId: text("desarrollo_id")
    .notNull()
    .references(() => desarrollos.id, { onDelete: "cascade" }),
  codigo: text("codigo").notNull(),
  mes: text("mes").notNull(),
  fechaEmision: text("fecha_emision").notNull(),
  empresa: text("empresa").notNull(),
  huesped: text("huesped").notNull(),
  depto: text("depto").notNull(),
  noches: integer("noches").notNull(),
  moneda: text("moneda").notNull(),
  tarifaDiaria: doublePrecision("tarifa_diaria").notNull(),
  tipoCambio: doublePrecision("tipo_cambio").notNull(),
  montoOriginal: doublePrecision("monto_original").notNull(),
  montoNetoArs: doublePrecision("monto_neto_ars").notNull(),
  facturaNro: text("factura_nro").notNull(),
  estado: text("estado").notNull(),
  fechaCobro: text("fecha_cobro"),
  origen: text("origen").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const gastosExtra = pgTable("gastos_extra", {
  id: text("id").primaryKey(),
  desarrolloId: text("desarrollo_id")
    .notNull()
    .references(() => desarrollos.id, { onDelete: "cascade" }),
  mes: text("mes").notNull(),
  fecha: text("fecha").notNull(),
  concepto: text("concepto").notNull(),
  categoria: text("categoria").notNull(),
  depto: text("depto").notNull(),
  monto: doublePrecision("monto").notNull(),
  frecuencia: text("frecuencia").notNull().default("Unico"),
  modalidad: text("modalidad").notNull().default("Fijo"),
  comprobante: text("comprobante").notNull(),
  responsable: text("responsable").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const categoriasGasto = pgTable("categorias_gasto", {
  id: serial("id").primaryKey(),
  nombre: text("nombre").notNull().unique(),
});

export const deduccionesConfig = pgTable(
  "deducciones_config",
  {
    id: serial("id").primaryKey(),
    desarrolloId: text("desarrollo_id")
      .notNull()
      .references(() => desarrollos.id, { onDelete: "cascade" }),
    mes: text("mes").notNull().default(""),
    comercializadoraMantenimiento: doublePrecision(
      "comercializadora_mantenimiento",
    ).notNull(),
    fiduciario: doublePrecision("fiduciario").notNull(),
    prestadoraServiciosSeguros: doublePrecision(
      "prestadora_servicios_seguros",
    ).notNull(),
    facturadoOverride: doublePrecision("facturado_override"),
    cobradoOverride: doublePrecision("cobrado_override"),
    gastosExtraOverride: doublePrecision("gastos_extra_override"),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("deducciones_desarrollo_mes_idx").on(
      table.desarrolloId,
      table.mes,
    ),
  ],
);

export const pagosInversores = pgTable(
  "pagos_inversores",
  {
    id: serial("id").primaryKey(),
    desarrolloId: text("desarrollo_id")
      .notNull()
      .references(() => desarrollos.id, { onDelete: "cascade" }),
    mes: text("mes").notNull(),
    inversorId: text("inversor_id")
      .notNull()
      .references(() => inversores.id, { onDelete: "cascade" }),
    estadoPago: text("estado_pago").notNull().default("Pendiente"),
    codigoTxn: text("codigo_txn"),
    fechaPago: text("fecha_pago"),
    mailEnviado: boolean("mail_enviado").notNull().default(false),
    fechaMailEnviado: text("fecha_mail_enviado"),
    whatsappEnviado: boolean("whatsapp_enviado").notNull().default(false),
    fechaWhatsappEnviado: text("fecha_whatsapp_enviado"),
    comentarioAdicional: text("comentario_adicional"),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("pagos_desarrollo_mes_inversor_idx").on(
      table.desarrolloId,
      table.mes,
      table.inversorId,
    ),
  ],
);

export const comprobantes = pgTable(
  "comprobantes",
  {
    id: text("id").primaryKey(),
    desarrolloId: text("desarrollo_id")
      .notNull()
      .references(() => desarrollos.id, { onDelete: "cascade" }),
    mes: text("mes").notNull(),
    inversorId: text("inversor_id")
      .notNull()
      .references(() => inversores.id, { onDelete: "cascade" }),
    fileName: text("file_name").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    sizeLabel: text("size_label").notNull(),
    filePath: text("file_path").notNull(),
    uploadedAt: timestamp("uploaded_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("comprobantes_desarrollo_mes_inversor_idx").on(
      table.desarrolloId,
      table.mes,
      table.inversorId,
    ),
  ],
);

export const automatizacionesConfig = pgTable("automatizaciones_config", {
  id: text("id").primaryKey(),
  config: jsonb("config").notNull(),
  emailTemplates: jsonb("email_templates"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const usuarios = pgTable("usuarios", {
  id: text("id").primaryKey(),
  nombre: text("nombre").notNull(),
  email: text("email").notNull().unique(),
  rol: text("rol").notNull(),
  alcance: text("alcance").notNull(),
  estado: text("estado").notNull(),
  ultimoAcceso: text("ultimo_acceso").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Better Auth core tables
export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  role: text("role").notNull().default("Administrador"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at").notNull(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at"),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});
