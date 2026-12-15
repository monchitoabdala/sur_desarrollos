import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import {
  badRequest,
  isFiniteNumber,
  isNonEmptyString,
  isPreferenciaNotificacion,
  parseJsonBody,
  serverError,
} from "@/lib/api-validation";

export async function GET(req: NextRequest) {
  try {
    const desarrolloId = req.nextUrl.searchParams.get("desarrolloId")?.trim();
    const rows = desarrolloId
      ? await db
          .select()
          .from(schema.inversores)
          .where(eq(schema.inversores.desarrolloId, desarrolloId))
      : await db.select().from(schema.inversores);

    return NextResponse.json({ ok: true, inversores: rows });
  } catch (err) {
    return serverError(err, "Error al listar inversores");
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
    if (!isNonEmptyString(body.nombre)) {
      return badRequest("nombre es obligatorio");
    }
    const unidad = isNonEmptyString(body.unidad) ? body.unidad.trim() : "";
    const porcentaje = body.porcentaje === undefined ? 0 : body.porcentaje;
    if (!isFiniteNumber(porcentaje) || porcentaje < 0 || porcentaje > 100) {
      return badRequest("porcentaje debe estar entre 0 y 100");
    }
    if (
      body.preferenciaNotificacion !== undefined &&
      !isPreferenciaNotificacion(body.preferenciaNotificacion)
    ) {
      return badRequest(
        "preferenciaNotificacion invalida (debe ser mail, whatsapp o ambos)",
      );
    }

    const prefix = desarrolloId === "torre-2-rdls" ? "t2-inv" : "inv";
    const id = isNonEmptyString(body.id)
      ? body.id.trim()
      : `${prefix}-${Date.now()}`;

    const email = isNonEmptyString(body.email) ? body.email.trim() : "";
    const cuit = isNonEmptyString(body.cuit) ? body.cuit.trim() : "";
    const banco = isNonEmptyString(body.banco) ? body.banco.trim() : "";
    const cbu = isNonEmptyString(body.cbu) ? body.cbu.trim() : "";

    const preferenciaNotificacion =
      body.preferenciaNotificacion !== undefined
        ? body.preferenciaNotificacion
        : "ambos";

    const [created] = await db
      .insert(schema.inversores)
      .values({
        id,
        desarrolloId,
        nombre: body.nombre.trim(),
        email,
        cuit,
        unidad,
        porcentaje,
        banco,
        cbu,
        preferenciaNotificacion,
      })
      .returning();

    return NextResponse.json({ ok: true, inversor: created }, { status: 201 });
  } catch (err) {
    return serverError(err, "Error al crear inversor");
  }
}
