import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import {
  badRequest,
  isNonEmptyString,
  isNonNegativeNumber,
  isOneOf,
  notFound,
  parseJsonBody,
  serverError,
} from "@/lib/api-validation";

const FRECUENCIAS = ["Unico", "Mensual", "Trimestral", "Anual"] as const;

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const parsed = await parseJsonBody<Record<string, unknown>>(req);
    if (!parsed.ok) return parsed.response;
    const body = parsed.data;

    const [existing] = await db
      .select()
      .from(schema.gastosExtra)
      .where(eq(schema.gastosExtra.id, id));

    if (!existing) {
      return notFound("Gasto no encontrado");
    }

    const patch: Partial<typeof schema.gastosExtra.$inferInsert> = {
      updatedAt: new Date(),
    };

    if (body.concepto !== undefined) {
      if (!isNonEmptyString(body.concepto)) {
        return badRequest("concepto invalido");
      }
      patch.concepto = body.concepto.trim();
    }

    if (body.categoria !== undefined) {
      if (!isNonEmptyString(body.categoria)) {
        return badRequest("categoria invalida");
      }
      patch.categoria = body.categoria.trim();
    }

    if (body.monto !== undefined) {
      if (!isNonNegativeNumber(body.monto)) {
        return badRequest("monto debe ser >= 0");
      }
      patch.monto =
        existing.modalidad === "Porcentual"
          ? Math.max(0, Math.min(100, body.monto))
          : body.monto;
    }

    if (body.frecuencia !== undefined) {
      if (!isOneOf(body.frecuencia, FRECUENCIAS)) {
        return badRequest("frecuencia invalida");
      }
      patch.frecuencia = body.frecuencia;
    }

    const [updated] = await db
      .update(schema.gastosExtra)
      .set(patch)
      .where(eq(schema.gastosExtra.id, id))
      .returning();

    return NextResponse.json({ ok: true, gasto: updated });
  } catch (err) {
    return serverError(err, "Error al actualizar gasto");
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const [deleted] = await db
      .delete(schema.gastosExtra)
      .where(eq(schema.gastosExtra.id, id))
      .returning();

    if (!deleted) {
      return notFound("Gasto no encontrado");
    }

    return NextResponse.json({ ok: true, id: deleted.id });
  } catch (err) {
    return serverError(err, "Error al eliminar gasto");
  }
}
