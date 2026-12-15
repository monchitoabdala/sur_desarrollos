import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { and, eq, ne } from "drizzle-orm";
import { db, schema } from "@/db";

interface AutomatizacionesConfigShape {
  envioReportes?: {
    enabled?: boolean;
    frecuencia?: string;
    cuandoEnviar?: string;
    horario?: string;
  };
  recordatorioCobro?: {
    enabled?: boolean;
    plazo?: string;
    reiteracion?: string;
  };
  avisoPago?: {
    enabled?: boolean;
    canal?: string;
  };
  autoPagoPorComprobante?: {
    enabled?: boolean;
  };
}

function verifyBearerSecret(request: NextRequest): {
  authorized: boolean;
  status: number;
  error?: string;
} {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (!cronSecret) {
    return {
      authorized: false,
      status: 500,
      error: "CRON_SECRET is not configured",
    };
  }

  const authHeader = request.headers.get("authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) {
    return { authorized: false, status: 401, error: "Unauthorized" };
  }

  const token = authHeader.slice("Bearer ".length).trim();
  const expectedBuf = Buffer.from(cronSecret);
  const actualBuf = Buffer.from(token);

  if (
    expectedBuf.length !== actualBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, actualBuf)
  ) {
    return { authorized: false, status: 401, error: "Unauthorized" };
  }

  return { authorized: true, status: 200 };
}

async function handleCron(request: NextRequest) {
  const authCheck = verifyBearerSecret(request);
  if (!authCheck.authorized) {
    return NextResponse.json(
      { ok: false, error: authCheck.error },
      { status: authCheck.status },
    );
  }

  const executedAt = new Date().toISOString();

  try {
    const configs = await db.select().from(schema.automatizacionesConfig).limit(1);
    const activeConfigRow = configs[0];

    if (!activeConfigRow) {
      return NextResponse.json({
        ok: true,
        executedAt,
        configId: null,
        rulesEvaluated: 0,
        results: {},
        note: "No automatizaciones_config record found in database",
      });
    }

    const config = (activeConfigRow.config ?? {}) as AutomatizacionesConfigShape;

    const results: Record<string, unknown> = {};
    let rulesEvaluated = 0;

    // 1. Envío automático de reportes mensuales
    if (config.envioReportes) {
      rulesEvaluated += 1;
      if (config.envioReportes.enabled) {
        const pendingReports = await db
          .select({ id: schema.pagosInversores.id })
          .from(schema.pagosInversores)
          .where(eq(schema.pagosInversores.mailEnviado, false));

        results.envioReportes = {
          enabled: true,
          frecuencia: config.envioReportes.frecuencia ?? null,
          cuandoEnviar: config.envioReportes.cuandoEnviar ?? null,
          horario: config.envioReportes.horario ?? null,
          pendingReportsCount: pendingReports.length,
        };
      } else {
        results.envioReportes = { enabled: false, skipped: true };
      }
    }

    // 2. Recordatorio de cobro a empresas / huéspedes
    if (config.recordatorioCobro) {
      rulesEvaluated += 1;
      if (config.recordatorioCobro.enabled) {
        const pendingReservas = await db
          .select({ id: schema.reservas.id })
          .from(schema.reservas)
          .where(ne(schema.reservas.estado, "Cobrado"));

        results.recordatorioCobro = {
          enabled: true,
          plazo: config.recordatorioCobro.plazo ?? null,
          reiteracion: config.recordatorioCobro.reiteracion ?? null,
          pendingCobrosCount: pendingReservas.length,
        };
      } else {
        results.recordatorioCobro = { enabled: false, skipped: true };
      }
    }

    // 3. Aviso de pago al inversor
    if (config.avisoPago) {
      rulesEvaluated += 1;
      if (config.avisoPago.enabled) {
        const pendingNotices = await db
          .select({ id: schema.pagosInversores.id })
          .from(schema.pagosInversores)
          .where(
            and(
              eq(schema.pagosInversores.estadoPago, "Pagado"),
              eq(schema.pagosInversores.mailEnviado, false),
            ),
          );

        results.avisoPago = {
          enabled: true,
          canal: config.avisoPago.canal ?? null,
          pendingPaymentNoticesCount: pendingNotices.length,
        };
      } else {
        results.avisoPago = { enabled: false, skipped: true };
      }
    }

    // 4. Auto-marcar pago por comprobante adjunto
    if (config.autoPagoPorComprobante) {
      rulesEvaluated += 1;
      if (config.autoPagoPorComprobante.enabled) {
        const allComprobantes = await db
          .select({
            desarrolloId: schema.comprobantes.desarrolloId,
            mes: schema.comprobantes.mes,
            inversorId: schema.comprobantes.inversorId,
          })
          .from(schema.comprobantes);

        let autoMarkedPaidCount = 0;
        const todayIso = executedAt.slice(0, 10);

        for (const comp of allComprobantes) {
          const updated = await db
            .update(schema.pagosInversores)
            .set({
              estadoPago: "Pagado",
              fechaPago: todayIso,
              updatedAt: new Date(),
            })
            .where(
              and(
                eq(schema.pagosInversores.desarrolloId, comp.desarrolloId),
                eq(schema.pagosInversores.mes, comp.mes),
                eq(schema.pagosInversores.inversorId, comp.inversorId),
                ne(schema.pagosInversores.estadoPago, "Pagado"),
              ),
            )
            .returning({ id: schema.pagosInversores.id });

          autoMarkedPaidCount += updated.length;
        }

        results.autoPagoPorComprobante = {
          enabled: true,
          comprobantesChecked: allComprobantes.length,
          autoMarkedPaidCount,
        };
      } else {
        results.autoPagoPorComprobante = { enabled: false, skipped: true };
      }
    }

    return NextResponse.json({
      ok: true,
      executedAt,
      configId: activeConfigRow.id,
      rulesEvaluated,
      results,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Database evaluation failed";
    console.error("[cron/automatizaciones] error:", message);
    return NextResponse.json(
      { ok: false, error: message },
      { status: 503 },
    );
  }
}

export async function GET(request: NextRequest) {
  return handleCron(request);
}

export async function POST(request: NextRequest) {
  return handleCron(request);
}
