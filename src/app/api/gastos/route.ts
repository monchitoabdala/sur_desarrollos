import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import {
  badRequest,
  isNonEmptyString,
  isNonNegativeNumber,
  isOneOf,
  isValidMes,
  parseJsonBody,
  serverError,
} from "@/lib/api-validation";

const FRECUENCIAS = ["Unico", "Mensual", "Trimestral", "Anual"] as const;
const MODALIDADES = ["Fijo", "Porcentual"] as const;

export async function GET(req: NextRequest) {
  try {
    const desarrolloId = req.nextUrl.searchParams.get("desarrolloId")?.trim();
    const mes = req.nextUrl.searchParams.get("mes")?.trim();

    const conditions = [];
    if (desarrolloId) {
      conditions.push(eq(schema.gastosExtra.desarrolloId, desarrolloId));
    }
    if (mes) {
      conditions.push(eq(schema.gastosExtra.mes, mes));
    }

    const rows =
      conditions.length > 0
        ? await db
            .select()
            .from(schema.gastosExtra)
            .where(and(...conditions))
            .orderBy(desc(schema.gastosExtra.createdAt))
        : await db
            .select()
            .from(schema.gastosExtra)
            .orderBy(desc(schema.gastosExtra.createdAt));

    return NextResponse.json({ ok: true, gastosExtra: rows });
  } catch (err) {
    return serverError(err, "Error al listar gastos");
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
    if (!isValidMes(body.mes)) {
      return badRequest("mes debe tener formato YYYY-MM");
    }
    if (!isNonEmptyString(body.concepto)) {
      return badRequest("concepto es obligatorio");
    }
    if (!isNonEmptyString(body.categoria)) {
      return badRequest("categoria es obligatoria");
    }
    if (!isNonEmptyString(body.depto)) {
      return badRequest("depto es obligatorio");
    }
    if (!isNonNegativeNumber(body.monto)) {
      return badRequest("monto debe ser un numero mayor o igual a 0");
    }

    const frecuencia = isOneOf(body.frecuencia, FRECUENCIAS)
      ? body.frecuencia
      : "Unico";
    const modalidad = isOneOf(body.modalidad, MODALIDADES)
      ? body.modalidad
      : "Fijo";

    const monto =
      modalidad === "Porcentual"
        ? Math.max(0, Math.min(100, body.monto))
        : Math.round(body.monto);

    const id = isNonEmptyString(body.id)
      ? body.id.trim()
      : `ge-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

    const [created] = await db
      .insert(schema.gastosExtra)
      .values({
        id,
        desarrolloId,
        mes: body.mes,
        fecha: isNonEmptyString(body.fecha)
          ? body.fecha.trim()
          : `${body.mes}-15`,
        concepto: body.concepto.trim(),
        categoria: body.categoria.trim(),
        depto: body.depto.trim(),
        monto,
        frecuencia,
        modalidad,
        comprobante: isNonEmptyString(body.comprobante)
          ? body.comprobante.trim()
          : "FC-C S/N",
        responsable: isNonEmptyString(body.responsable)
          ? body.responsable.trim()
          : "Administracion Neuquen",
      })
      .returning();

    return NextResponse.json({ ok: true, gasto: created }, { status: 201 });
  } catch (err) {
    return serverError(err, "Error al crear gasto");
  }
}
