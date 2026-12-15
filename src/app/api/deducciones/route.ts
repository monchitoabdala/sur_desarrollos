import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import {
  badRequest,
  isFiniteNumber,
  isNonEmptyString,
  isValidMes,
  parseJsonBody,
  serverError,
} from "@/lib/api-validation";

export async function GET(req: NextRequest) {
  try {
    const desarrolloId = req.nextUrl.searchParams.get("desarrolloId")?.trim();
    const mes = req.nextUrl.searchParams.get("mes")?.trim();

    const conditions = [];
    if (desarrolloId) {
      conditions.push(eq(schema.deduccionesConfig.desarrolloId, desarrolloId));
    }
    if (mes !== undefined && mes !== null) {
      conditions.push(eq(schema.deduccionesConfig.mes, mes));
    }

    const rows =
      conditions.length > 0
        ? await db
            .select()
            .from(schema.deduccionesConfig)
            .where(and(...conditions))
        : await db.select().from(schema.deduccionesConfig);

    return NextResponse.json({ ok: true, deducciones: rows });
  } catch (err) {
    return serverError(err, "Error al listar deducciones");
  }
}

async function upsertDeducciones(req: NextRequest) {
  try {
    const parsed = await parseJsonBody<Record<string, unknown>>(req);
    if (!parsed.ok) return parsed.response;
    const body = parsed.data;

    const desarrolloId = isNonEmptyString(body.desarrolloId)
      ? body.desarrolloId.trim()
      : "rdls-1";

    const mes =
      typeof body.mes === "string" && body.mes.trim() !== ""
        ? body.mes.trim()
        : "";
    if (mes !== "" && !isValidMes(mes)) {
      return badRequest("mes debe tener formato YYYY-MM o ser vacio");
    }

    const [existing] = await db
      .select()
      .from(schema.deduccionesConfig)
      .where(
        and(
          eq(schema.deduccionesConfig.desarrolloId, desarrolloId),
          eq(schema.deduccionesConfig.mes, mes),
        ),
      );

    const clampPct = (val: unknown, fallback: number) => {
      if (!isFiniteNumber(val)) return fallback;
      return Math.max(0, Math.min(100, val));
    };

    const comercializadoraMantenimiento = clampPct(
      body.comercializadoraMantenimiento,
      existing?.comercializadoraMantenimiento ?? 15,
    );
    const fiduciario = clampPct(body.fiduciario, existing?.fiduciario ?? 2.5);
    const prestadoraServiciosSeguros = clampPct(
      body.prestadoraServiciosSeguros,
      existing?.prestadoraServiciosSeguros ?? 4,
    );

    const facturadoOverride =
      body.facturadoOverride === null
        ? null
        : isFiniteNumber(body.facturadoOverride)
          ? Math.max(0, Math.round(body.facturadoOverride))
          : (existing?.facturadoOverride ?? null);

    const cobradoOverride =
      body.cobradoOverride === null
        ? null
        : isFiniteNumber(body.cobradoOverride)
          ? Math.max(0, Math.round(body.cobradoOverride))
          : (existing?.cobradoOverride ?? null);

    const gastosExtraOverride =
      body.gastosExtraOverride === null
        ? null
        : isFiniteNumber(body.gastosExtraOverride)
          ? Math.max(0, Math.round(body.gastosExtraOverride))
          : (existing?.gastosExtraOverride ?? null);

    const [row] = await db
      .insert(schema.deduccionesConfig)
      .values({
        desarrolloId,
        mes,
        comercializadoraMantenimiento,
        fiduciario,
        prestadoraServiciosSeguros,
        facturadoOverride,
        cobradoOverride,
        gastosExtraOverride,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [
          schema.deduccionesConfig.desarrolloId,
          schema.deduccionesConfig.mes,
        ],
        set: {
          comercializadoraMantenimiento,
          fiduciario,
          prestadoraServiciosSeguros,
          facturadoOverride,
          cobradoOverride,
          gastosExtraOverride,
          updatedAt: new Date(),
        },
      })
      .returning();

    // Si es la configuracion global (mes === ""), sincronizar las alicuotas del pool en gastosExtra
    if (mes === "") {
      const alicuotas = await db
        .select()
        .from(schema.gastosExtra)
        .where(eq(schema.gastosExtra.desarrolloId, desarrolloId));

      for (const g of alicuotas) {
        let nextMonto: number | null = null;
        if (
          g.id === "alicuota-comercializadora" ||
          g.id === "t2-alicuota-comercializadora"
        ) {
          nextMonto = comercializadoraMantenimiento;
        } else if (
          g.id === "alicuota-fiduciario" ||
          g.id === "t2-alicuota-fiduciario"
        ) {
          nextMonto = fiduciario;
        } else if (
          g.id === "alicuota-prestadora" ||
          g.id === "t2-alicuota-prestadora"
        ) {
          nextMonto = prestadoraServiciosSeguros;
        }
        if (nextMonto !== null) {
          await db
            .update(schema.gastosExtra)
            .set({ monto: nextMonto, updatedAt: new Date() })
            .where(eq(schema.gastosExtra.id, g.id));
        }
      }
    }

    return NextResponse.json({ ok: true, deduccion: row });
  } catch (err) {
    return serverError(err, "Error al guardar deducciones");
  }
}

export async function PUT(req: NextRequest) {
  return upsertDeducciones(req);
}

export async function PATCH(req: NextRequest) {
  return upsertDeducciones(req);
}
