import { NextRequest, NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { EstadoEtapaUnidad } from "@/data/sur-mock";
import {
  badRequest,
  isFiniteNumber,
  isNonEmptyString,
  isOneOf,
  notFound,
  parseJsonBody,
  serverError,
} from "@/lib/api-validation";

const ESTADOS_ETAPA: readonly EstadoEtapaUnidad[] = [
  "Activa en Pool",
  "En construccion",
] as const;

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ codigo: string }> },
) {
  try {
    const { codigo } = await context.params;
    const decodedCodigo = decodeURIComponent(codigo).trim();
    const parsed = await parseJsonBody<Record<string, unknown>>(req);
    if (!parsed.ok) return parsed.response;
    const body = parsed.data;

    const desarrolloId = isNonEmptyString(body.desarrolloId)
      ? body.desarrolloId.trim()
      : req.nextUrl.searchParams.get("desarrolloId")?.trim() || "rdls-1";

    const patch: Partial<typeof schema.unidadesDetalle.$inferInsert> = {};

    if (body.piso !== undefined) {
      if (!isFiniteNumber(body.piso)) return badRequest("piso invalido");
      patch.piso = Math.max(0, Math.round(body.piso));
    }
    if (body.m2 !== undefined) {
      if (!isFiniteNumber(body.m2)) return badRequest("m2 invalido");
      patch.m2 = Math.max(1, Math.round(body.m2));
    }
    if (body.tipologia !== undefined) {
      if (!isNonEmptyString(body.tipologia)) {
        return badRequest("tipologia invalida");
      }
      patch.tipologia = body.tipologia.trim();
    }
    if (body.estadoEtapa !== undefined) {
      if (!isOneOf(body.estadoEtapa, ESTADOS_ETAPA)) {
        return badRequest("estadoEtapa invalido");
      }
      patch.estadoEtapa = body.estadoEtapa;
    }

    if (Object.keys(patch).length === 0) {
      return badRequest("No hay campos para actualizar");
    }

    const [updated] = await db
      .update(schema.unidadesDetalle)
      .set(patch)
      .where(
        and(
          eq(schema.unidadesDetalle.desarrolloId, desarrolloId),
          sql`lower(${schema.unidadesDetalle.codigo}) = lower(${decodedCodigo})`,
        ),
      )
      .returning();

    if (!updated) {
      const [dev] = await db
        .select({ id: schema.desarrollos.id })
        .from(schema.desarrollos)
        .where(eq(schema.desarrollos.id, desarrolloId));

      if (!dev) {
        return notFound("Unidad no encontrada");
      }

      const [created] = await db
        .insert(schema.unidadesDetalle)
        .values({
          desarrolloId,
          codigo: decodedCodigo.toUpperCase(),
          piso: patch.piso ?? 0,
          tipologia: patch.tipologia ?? "1 Ambiente",
          m2: patch.m2 ?? 1,
          estadoEtapa: patch.estadoEtapa ?? "En construccion",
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

      return NextResponse.json({ ok: true, unidad: created });
    }

    return NextResponse.json({ ok: true, unidad: updated });
  } catch (err) {
    return serverError(err, "Error al actualizar unidad");
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ codigo: string }> },
) {
  try {
    const { codigo } = await context.params;
    const decodedCodigo = decodeURIComponent(codigo).trim();
    const desarrolloId =
      req.nextUrl.searchParams.get("desarrolloId")?.trim() || "rdls-1";

    const [deleted] = await db
      .delete(schema.unidadesDetalle)
      .where(
        and(
          eq(schema.unidadesDetalle.desarrolloId, desarrolloId),
          sql`lower(${schema.unidadesDetalle.codigo}) = lower(${decodedCodigo})`,
        ),
      )
      .returning();

    if (!deleted) {
      return notFound("Unidad no encontrada");
    }

    return NextResponse.json({ ok: true, codigo: deleted.codigo });
  } catch (err) {
    return serverError(err, "Error al eliminar unidad");
  }
}
