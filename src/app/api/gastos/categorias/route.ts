import { NextRequest, NextResponse } from "next/server";
import { db, schema } from "@/db";
import {
  badRequest,
  isNonEmptyString,
  parseJsonBody,
  serverError,
} from "@/lib/api-validation";

export async function GET() {
  try {
    const rows = await db.select().from(schema.categoriasGasto);
    return NextResponse.json({
      ok: true,
      categorias: rows.map((r) => r.nombre),
    });
  } catch (err) {
    return serverError(err, "Error al listar categorias");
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

    const nombre = body.nombre.trim();
    await db
      .insert(schema.categoriasGasto)
      .values({ nombre })
      .onConflictDoNothing({ target: schema.categoriasGasto.nombre });

    return NextResponse.json({ ok: true, nombre }, { status: 201 });
  } catch (err) {
    return serverError(err, "Error al crear categoria");
  }
}
