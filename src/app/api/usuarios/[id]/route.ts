import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import {
  badRequest,
  isNonEmptyString,
  isOneOf,
  notFound,
  parseJsonBody,
  serverError,
} from "@/lib/api-validation";

const ROLES = [
  "Administrador",
  "Operador",
  "Contabilidad",
  "Solo Lectura",
] as const;
const ESTADOS = ["Activo", "Pendiente", "Suspendido"] as const;

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const parsed = await parseJsonBody<Record<string, unknown>>(req);
    if (!parsed.ok) return parsed.response;
    const body = parsed.data;

    const patch: Partial<typeof schema.usuarios.$inferInsert> = {
      updatedAt: new Date(),
    };

    if (body.nombre !== undefined) {
      if (!isNonEmptyString(body.nombre)) return badRequest("nombre invalido");
      patch.nombre = body.nombre.trim();
    }
    if (body.email !== undefined) {
      if (!isNonEmptyString(body.email)) return badRequest("email invalido");
      patch.email = body.email.trim();
    }
    if (body.rol !== undefined) {
      if (!isOneOf(body.rol, ROLES)) return badRequest("rol invalido");
      patch.rol = body.rol;
    }
    if (body.alcance !== undefined) {
      if (!isNonEmptyString(body.alcance)) return badRequest("alcance invalido");
      patch.alcance = body.alcance.trim();
    }
    if (body.estado !== undefined) {
      if (!isOneOf(body.estado, ESTADOS)) return badRequest("estado invalido");
      patch.estado = body.estado;
    }
    if (body.ultimoAcceso !== undefined) {
      if (!isNonEmptyString(body.ultimoAcceso)) {
        return badRequest("ultimoAcceso invalido");
      }
      patch.ultimoAcceso = body.ultimoAcceso.trim();
    }

    const [updated] = await db
      .update(schema.usuarios)
      .set(patch)
      .where(eq(schema.usuarios.id, id))
      .returning();

    if (!updated) {
      return notFound("Usuario no encontrado");
    }

    return NextResponse.json({ ok: true, usuario: updated });
  } catch (err) {
    return serverError(err, "Error al actualizar usuario");
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const [deleted] = await db
      .delete(schema.usuarios)
      .where(eq(schema.usuarios.id, id))
      .returning();

    if (!deleted) {
      return notFound("Usuario no encontrado");
    }

    return NextResponse.json({ ok: true, id: deleted.id });
  } catch (err) {
    return serverError(err, "Error al eliminar usuario");
  }
}
