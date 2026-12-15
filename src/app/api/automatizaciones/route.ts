import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import {
  badRequest,
  isNonEmptyString,
  parseJsonBody,
  serverError,
} from "@/lib/api-validation";

export async function GET(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get("id")?.trim();
    if (id) {
      const [row] = await db
        .select()
        .from(schema.automatizacionesConfig)
        .where(eq(schema.automatizacionesConfig.id, id));
      return NextResponse.json({
        ok: true,
        automatizacion: row ?? null,
      });
    }

    const rows = await db.select().from(schema.automatizacionesConfig);
    return NextResponse.json({ ok: true, automatizaciones: rows });
  } catch (err) {
    return serverError(err, "Error al obtener automatizaciones");
  }
}

export async function PUT(req: NextRequest) {
  try {
    const parsed = await parseJsonBody<Record<string, unknown>>(req);
    if (!parsed.ok) return parsed.response;
    const body = parsed.data;

    const id = isNonEmptyString(body.id) ? body.id.trim() : "global";
    if (!body.config || typeof body.config !== "object" || Array.isArray(body.config)) {
      return badRequest("config debe ser un objeto valido");
    }

    const emailTemplates =
      body.emailTemplates &&
      typeof body.emailTemplates === "object" &&
      !Array.isArray(body.emailTemplates)
        ? body.emailTemplates
        : null;

    const [row] = await db
      .insert(schema.automatizacionesConfig)
      .values({
        id,
        config: body.config,
        emailTemplates,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: schema.automatizacionesConfig.id,
        set: {
          config: body.config,
          ...(emailTemplates !== null ? { emailTemplates } : {}),
          updatedAt: new Date(),
        },
      })
      .returning();

    return NextResponse.json({ ok: true, automatizacion: row });
  } catch (err) {
    return serverError(err, "Error al guardar automatizaciones");
  }
}
