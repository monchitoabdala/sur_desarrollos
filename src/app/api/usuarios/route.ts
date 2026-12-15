import { NextRequest, NextResponse } from "next/server";
import { db, schema } from "@/db";
import {
  badRequest,
  isNonEmptyString,
  isOneOf,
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

export async function GET() {
  try {
    const rows = await db.select().from(schema.usuarios);
    return NextResponse.json({ ok: true, usuarios: rows });
  } catch (err) {
    return serverError(err, "Error al listar usuarios");
  }
}

export async function POST(req: NextRequest) {
  try {
    const parsed = await parseJsonBody<Record<string, unknown>>(req);
    if (!parsed.ok) return parsed.response;
    const body = parsed.data;

    if (!isNonEmptyString(body.nombre)) {
      return badRequest("nombre es obligatorio");
    }
    if (!isNonEmptyString(body.email)) {
      return badRequest("email es obligatorio");
    }
    if (!isOneOf(body.rol, ROLES)) {
      return badRequest("rol invalido");
    }
    if (!isNonEmptyString(body.alcance)) {
      return badRequest("alcance es obligatorio");
    }

    const estado = isOneOf(body.estado, ESTADOS) ? body.estado : "Pendiente";
    const id = isNonEmptyString(body.id)
      ? body.id.trim()
      : `usr-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

    const [created] = await db
      .insert(schema.usuarios)
      .values({
        id,
        nombre: body.nombre.trim(),
        email: body.email.trim(),
        rol: body.rol,
        alcance: body.alcance.trim(),
        estado,
        ultimoAcceso:
          estado === "Activo" ? "Recien creado" : "Invitacion enviada",
      })
      .returning();

    return NextResponse.json({ ok: true, usuario: created }, { status: 201 });
  } catch (err) {
    return serverError(err, "Error al crear usuario");
  }
}
