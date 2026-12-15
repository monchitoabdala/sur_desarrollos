import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import {
  badRequest,
  isOneOf,
  notFound,
  parseJsonBody,
  serverError,
} from "@/lib/api-validation";

const ESTADOS = ["Cobrado", "Pendiente"] as const;

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const parsed = await parseJsonBody<Record<string, unknown>>(req);
    if (!parsed.ok) return parsed.response;
    const body = parsed.data;

    if (!isOneOf(body.estado, ESTADOS)) {
      return badRequest("estado invalido (Cobrado | Pendiente)");
    }

    const today = new Date().toISOString().slice(0, 10);
    const fechaCobro =
      body.estado === "Cobrado"
        ? typeof body.fechaCobro === "string" && body.fechaCobro.trim()
          ? body.fechaCobro.trim()
          : today
        : null;

    const [updated] = await db
      .update(schema.reservas)
      .set({
        estado: body.estado,
        fechaCobro,
        updatedAt: new Date(),
      })
      .where(eq(schema.reservas.id, id))
      .returning();

    if (!updated) {
      return notFound("Reserva no encontrada");
    }

    return NextResponse.json({ ok: true, reserva: updated });
  } catch (err) {
    return serverError(err, "Error al actualizar reserva");
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const [deleted] = await db
      .delete(schema.reservas)
      .where(eq(schema.reservas.id, id))
      .returning();

    if (!deleted) {
      return notFound("Reserva no encontrada");
    }

    return NextResponse.json({ ok: true, id: deleted.id });
  } catch (err) {
    return serverError(err, "Error al eliminar reserva");
  }
}
