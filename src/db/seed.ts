import fs from "node:fs";
import path from "node:path";
import { hashPassword } from "better-auth/crypto";
import {
  DESARROLLOS,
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
} from "../data/sur-mock";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx > 0) {
      const key = trimmed.slice(0, idx).trim();
      const val = trimmed.slice(idx + 1).trim();
      if (!(key in process.env)) {
        process.env[key] = val;
      }
    }
  }
}

const DEFAULT_AUTOMATIZACIONES = {
  envioReportes: {
    enabled: true,
    frecuencia: "Mensual",
    cuandoEnviar: "Último día del mes",
    horario: "09:00 hs",
  },
  recordatorioCobro: {
    enabled: true,
    plazo: "30 días",
    reiteracion: "Cada 7 días",
  },
  avisoPago: {
    enabled: false,
    canal: "Email y Portal Inversor",
  },
  autoPagoPorComprobante: {
    enabled: true,
  },
};

async function seed() {
  loadEnvLocal();
  const { db, pool, schema } = await import("./index");

  console.log("Seeding Sur Desarrollos database...");

  // 1. Desarrollos + Unidades
  for (const dev of DESARROLLOS) {
    await db
      .insert(schema.desarrollos)
      .values({
        id: dev.id,
        nombre: dev.nombre,
        nombreCorto: dev.nombreCorto,
        codigo: dev.codigo,
        ubicacion: dev.ubicacion,
        fideicomiso: dev.fideicomiso,
        unidadesTotales: dev.unidadesTotales,
        estado: dev.estado,
        criterio: dev.criterio,
      })
      .onConflictDoUpdate({
        target: schema.desarrollos.id,
        set: {
          nombre: dev.nombre,
          nombreCorto: dev.nombreCorto,
          codigo: dev.codigo,
          ubicacion: dev.ubicacion,
          fideicomiso: dev.fideicomiso,
          unidadesTotales: dev.unidadesTotales,
          estado: dev.estado,
          criterio: dev.criterio,
          updatedAt: new Date(),
        },
      });

    for (const u of dev.unidadesDetalle) {
      await db
        .insert(schema.unidadesDetalle)
        .values({
          desarrolloId: dev.id,
          codigo: u.codigo,
          piso: u.piso,
          tipologia: u.tipologia,
          m2: u.m2,
          estadoEtapa: u.estadoEtapa,
        })
        .onConflictDoNothing({
          target: [
            schema.unidadesDetalle.desarrolloId,
            schema.unidadesDetalle.codigo,
          ],
        });
    }
  }

  // 2. Categorias de Gasto
  for (const nombre of INITIAL_CATEGORIAS_GASTO) {
    await db
      .insert(schema.categoriasGasto)
      .values({ nombre })
      .onConflictDoNothing({ target: schema.categoriasGasto.nombre });
  }

  // 3. Deducciones Config (global defaults per desarrollo)
  for (const [desarrolloId, cfg] of Object.entries(
    INITIAL_DEDUCCIONES_POR_DESARROLLO,
  )) {
    await db
      .insert(schema.deduccionesConfig)
      .values({
        desarrolloId,
        mes: "",
        comercializadoraMantenimiento: cfg.comercializadoraMantenimiento,
        fiduciario: cfg.fiduciario,
        prestadoraServiciosSeguros: cfg.prestadoraServiciosSeguros,
      })
      .onConflictDoNothing({
        target: [
          schema.deduccionesConfig.desarrolloId,
          schema.deduccionesConfig.mes,
        ],
      });
  }

  // 4. Inversores
  const allInversores = [
    ...INITIAL_INVERSORES.map((inv) => ({ ...inv, desarrolloId: "rdls-1" })),
    ...INITIAL_INVERSORES_TORRE_2.map((inv) => ({
      ...inv,
      desarrolloId: inv.desarrolloId ?? "torre-2-rdls",
    })),
  ];
  for (const inv of allInversores) {
    await db
      .insert(schema.inversores)
      .values({
        id: inv.id,
        desarrolloId: inv.desarrolloId,
        nombre: inv.nombre,
        email: inv.email,
        porcentaje: inv.porcentaje,
        unidad: inv.unidad,
        cbu: inv.cbu,
        banco: inv.banco,
        cuit: inv.cuit,
      })
      .onConflictDoNothing({ target: schema.inversores.id });
  }

  // 5. Reservas
  const allReservas = [
    ...INITIAL_RESERVAS.map((r) => ({ ...r, desarrolloId: "rdls-1" })),
    ...INITIAL_RESERVAS_TORRE_2.map((r) => ({
      ...r,
      desarrolloId: r.desarrolloId ?? "torre-2-rdls",
    })),
  ];
  for (const r of allReservas) {
    await db
      .insert(schema.reservas)
      .values({
        id: r.id,
        desarrolloId: r.desarrolloId,
        codigo: r.codigo,
        mes: r.mes,
        fechaEmision: r.fechaEmision,
        empresa: r.empresa,
        huesped: r.huesped,
        depto: r.depto,
        noches: r.noches,
        moneda: r.moneda,
        tarifaDiaria: r.tarifaDiaria,
        tipoCambio: r.tipoCambio,
        montoOriginal: r.montoOriginal,
        montoNetoArs: r.montoNetoArs,
        facturaNro: r.facturaNro,
        estado: r.estado,
        fechaCobro: r.fechaCobro,
        origen: r.origen,
      })
      .onConflictDoNothing({ target: schema.reservas.id });
  }

  // 6. Gastos Extraordinarios
  const allGastos = [
    ...INITIAL_GASTOS_EXTRA.map((g) => ({ ...g, desarrolloId: "rdls-1" })),
    ...INITIAL_GASTOS_EXTRA_TORRE_2.map((g) => ({
      ...g,
      desarrolloId: g.desarrolloId ?? "torre-2-rdls",
    })),
  ];
  for (const g of allGastos) {
    await db
      .insert(schema.gastosExtra)
      .values({
        id: g.id,
        desarrolloId: g.desarrolloId,
        mes: g.mes,
        fecha: g.fecha,
        concepto: g.concepto,
        categoria: g.categoria,
        depto: g.depto,
        monto: g.monto,
        frecuencia: g.frecuencia ?? "Unico",
        modalidad: g.modalidad ?? "Fijo",
        comprobante: g.comprobante,
        responsable: g.responsable,
      })
      .onConflictDoNothing({ target: schema.gastosExtra.id });
  }

  // 7. Pagos Inversores
  const pagosSources = [
    { desarrolloId: "rdls-1", data: INITIAL_PAGOS_INVERSORES },
    { desarrolloId: "torre-2-rdls", data: INITIAL_PAGOS_INVERSORES_TORRE_2 },
  ];
  for (const source of pagosSources) {
    for (const [mes, byInv] of Object.entries(source.data)) {
      for (const [inversorId, pago] of Object.entries(byInv)) {
        await db
          .insert(schema.pagosInversores)
          .values({
            desarrolloId: source.desarrolloId,
            mes,
            inversorId,
            estadoPago: pago.estadoPago,
            codigoTxn: pago.codigoTxn,
            fechaPago: pago.fechaPago,
            mailEnviado: Boolean(pago.mailEnviado),
            fechaMailEnviado: pago.fechaMailEnviado ?? null,
            whatsappEnviado: false,
            fechaWhatsappEnviado: null,
          })
          .onConflictDoNothing({
            target: [
              schema.pagosInversores.desarrolloId,
              schema.pagosInversores.mes,
              schema.pagosInversores.inversorId,
            ],
          });
      }
    }
  }

  // 8. Automatizaciones Config
  await db
    .insert(schema.automatizacionesConfig)
    .values({
      id: "default",
      config: DEFAULT_AUTOMATIZACIONES,
      emailTemplates: null,
    })
    .onConflictDoNothing({ target: schema.automatizacionesConfig.id });

  // 9. Usuarios del sistema
  for (const u of INITIAL_USUARIOS) {
    await db
      .insert(schema.usuarios)
      .values({
        id: u.id,
        nombre: u.nombre,
        email: u.email,
        rol: u.rol,
        alcance: u.alcance,
        estado: u.estado,
        ultimoAcceso: u.ultimoAcceso,
      })
      .onConflictDoNothing({ target: schema.usuarios.id });
  }

  // 10. Better Auth default demo admin user
  const demoUsers = [
    {
      id: "auth-admin-demo",
      name: "Admin Sur Desarrollos",
      email: "admin@surdesarrollos.com.ar",
      role: "Administrador",
      passwordHash: await hashPassword("SurDemo2026!"),
    },
    {
      id: "auth-thomas-admin",
      name: "Thomas Mac Cormack",
      email: "thomas.surdesarrollos@ejemplo.com",
      role: "Administrador",
      passwordHash: await hashPassword("SurDemo2026!"),
    },
  ];

  for (const du of demoUsers) {
    await db
      .insert(schema.user)
      .values({
        id: du.id,
        name: du.name,
        email: du.email,
        emailVerified: true,
        role: du.role,
      })
      .onConflictDoNothing({ target: schema.user.email });

    await db
      .insert(schema.account)
      .values({
        id: `acc-${du.id}`,
        accountId: du.id,
        providerId: "credential",
        userId: du.id,
        password: du.passwordHash,
      })
      .onConflictDoNothing({ target: schema.account.id });
  }

  console.log("Seed completed successfully.");
  await pool.end();
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
