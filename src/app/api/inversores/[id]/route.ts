import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import {
  badRequest,
  isFiniteNumber,
  isNonEmptyString,
  isPreferenciaNotificacion,
  notFound,
  parseJsonBody,
  serverError,
} from "@/lib/api-validation";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const parsed = await parseJsonBody<Record<string, unknown>>(req);
    if (!parsed.ok) return parsed.response;
    const body = parsed.data;

    const patch: Partial<typeof schema.inversores.$inferInsert> = {
      updatedAt: new Date(),
    };

    if (body.nombre !== undefined) {
      if (!isNonEmptyString(body.nombre)) return badRequest("nombre invalido");
      patch.nombre = body.nombre.trim();
    }
    if (body.email !== undefined) {
      if (typeof body.email !== "string") return badRequest("email invalido");
      patch.email = body.email.trim();
    }
    if (body.cuit !== undefined) {
      if (!isNonEmptyString(body.cuit)) return badRequest("cuit invalido");
      patch.cuit = body.cuit.trim();
    }
    if (body.unidad !== undefined) {
      if (!isNonEmptyString(body.unidad)) return badRequest("unidad invalida");
      patch.unidad = body.unidad.trim();
    }
    if (body.porcentaje !== undefined) {
      if (!isFiniteNumber(body.porcentaje)) {
        return badRequest("porcentaje invalido");
      }
      patch.porcentaje = Math.max(0, Math.min(100, body.porcentaje));
    }
    if (body.banco !== undefined) {
      if (!isNonEmptyString(body.banco)) return badRequest("banco invalido");
      patch.banco = body.banco.trim();
    }
    if (body.cbu !== undefined) {
      if (!isNonEmptyString(body.cbu)) return badRequest("cbu invalido");
      patch.cbu = body.cbu.trim();
    }
    if (body.preferenciaNotificacion !== undefined) {
      if (!isPreferenciaNotificacion(body.preferenciaNotificacion)) {
        return badRequest(
          "preferenciaNotificacion invalida (debe ser mail, whatsapp o ambos)",
        );
      }
      patch.preferenciaNotificacion = body.preferenciaNotificacion;
    }

    const [updated] = await db
      .update(schema.inversores)
      .set(patch)
      .where(eq(schema.inversores.id, id))
      .returning();

    if (!updated) {
      return notFound("Inversor no encontrado");
    }

    return NextResponse.json({ ok: true, inversor: updated });
  } catch (err) {
    return serverError(err, "Error al actualizar inversor");
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const [deleted] = await db
      .delete(schema.inversores)
      .where(eq(schema.inversores.id, id))
      .returning();

    if (!deleted) {
      return notFound("Inversor no encontrado");
    }

    return NextResponse.json({ ok: true, id: deleted.id });
  } catch (err) {
    return serverError(err, "Error al eliminar inversor");
  }
}
