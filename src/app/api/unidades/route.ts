import { NextRequest, NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { EstadoEtapaUnidad } from "@/data/sur-mock";
import {
  badRequest,
  conflict,
  isFiniteNumber,
  isNonEmptyString,
  isOneOf,
  parseJsonBody,
  serverError,
} from "@/lib/api-validation";

const ESTADOS_ETAPA: readonly EstadoEtapaUnidad[] = [
  "Activa en Pool",
  "En construccion",
] as const;

export async function GET(req: NextRequest) {
  try {
    const desarrolloId = req.nextUrl.searchParams.get("desarrolloId")?.trim();
    const rows = desarrolloId
      ? await db
          .select()
          .from(schema.unidadesDetalle)
          .where(eq(schema.unidadesDetalle.desarrolloId, desarrolloId))
      : await db.select().from(schema.unidadesDetalle);

    return NextResponse.json({ ok: true, unidades: rows });
  } catch (err) {
    return serverError(err, "Error al listar unidades");
  }
}

export async function POST(req: NextRequest) {
  try {
    const parsed = await parseJsonBody<Record<string, unknown>>(req);
    if (!parsed.ok) return parsed.response;
    const body = parsed.data;

    const desarrolloId = isNonEmptyString(body.desarrolloId)
      ? body.desarrolloId.trim()
      : "rdls-1";
    if (!isNonEmptyString(body.codigo)) {
      return badRequest("El codigo de unidad es obligatorio");
    }
    const codigo = body.codigo.trim().toUpperCase();

    const existing = await db
      .select({ id: schema.unidadesDetalle.id })
      .from(schema.unidadesDetalle)
      .where(
        and(
          eq(schema.unidadesDetalle.desarrolloId, desarrolloId),
          sql`lower(${schema.unidadesDetalle.codigo}) = lower(${codigo})`,
        ),
      );

    if (existing.length > 0) {
      return conflict(`Ya existe la unidad ${codigo} en ${desarrolloId}`);
    }

    const piso = isFiniteNumber(body.piso)
      ? Math.max(0, Math.round(body.piso))
      : 0;
    const tipologia = isNonEmptyString(body.tipologia)
      ? body.tipologia.trim()
      : "1 Ambiente";
    const m2 = isFiniteNumber(body.m2) ? Math.max(1, Math.round(body.m2)) : 1;
    const estadoEtapa = isOneOf(body.estadoEtapa, ESTADOS_ETAPA)
      ? body.estadoEtapa
      : "En construccion";

    const [created] = await db
      .insert(schema.unidadesDetalle)
      .values({
        desarrolloId,
        codigo,
        piso,
        tipologia,
        m2,
        estadoEtapa,
      })
      .returning();

    const allForDev = await db
      .select({ id: schema.unidadesDetalle.id })
      .from(schema.unidadesDetalle)
      .where(eq(schema.unidadesDetalle.desarrolloId, desarrolloId));

    await db
      .update(schema.desarrollos)
      .set({
        unidadesTotales: allForDev.length,
        updatedAt: new Date(),
      })
      .where(eq(schema.desarrollos.id, desarrolloId));

    return NextResponse.json({ ok: true, unidad: created }, { status: 201 });
  } catch (err) {
    return serverError(err, "Error al crear unidad");
  }
}
