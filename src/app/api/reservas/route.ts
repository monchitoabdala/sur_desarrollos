import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import {
  badRequest,
  isNonEmptyString,
  isOneOf,
  isPositiveNumber,
  isValidMes,
  parseJsonBody,
  serverError,
} from "@/lib/api-validation";

const MONEDAS = ["ARS", "USD"] as const;
const ESTADOS = ["Cobrado", "Pendiente"] as const;
const ORIGENES = ["Administracion Neuquen", "Portal Corporativo"] as const;

export async function GET(req: NextRequest) {
  try {
    const desarrolloId = req.nextUrl.searchParams.get("desarrolloId")?.trim();
    const mes = req.nextUrl.searchParams.get("mes")?.trim();

    const conditions = [];
    if (desarrolloId) {
      conditions.push(eq(schema.reservas.desarrolloId, desarrolloId));
    }
    if (mes) {
      conditions.push(eq(schema.reservas.mes, mes));
    }

    const rows =
      conditions.length > 0
        ? await db
            .select()
            .from(schema.reservas)
            .where(and(...conditions))
            .orderBy(desc(schema.reservas.createdAt))
        : await db
            .select()
            .from(schema.reservas)
            .orderBy(desc(schema.reservas.createdAt));

    return NextResponse.json({ ok: true, reservas: rows });
  } catch (err) {
    return serverError(err, "Error al listar reservas");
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
    if (!isNonEmptyString(body.empresa)) {
      return badRequest("empresa es obligatoria");
    }
    if (!isNonEmptyString(body.depto)) {
      return badRequest("depto es obligatorio");
    }
    if (!isPositiveNumber(body.noches)) {
      return badRequest("noches debe ser un numero mayor a 0");
    }
    if (!isOneOf(body.moneda, MONEDAS)) {
      return badRequest("moneda invalida");
    }
    if (!isPositiveNumber(body.tarifaDiaria)) {
      return badRequest("tarifaDiaria debe ser mayor a 0");
    }
    const tipoCambio =
      body.moneda === "USD"
        ? isPositiveNumber(body.tipoCambio)
          ? body.tipoCambio
          : 1
        : 1;
    if (!isOneOf(body.estado, ESTADOS)) {
      return badRequest("estado invalido");
    }

    const origen = isOneOf(body.origen, ORIGENES)
      ? body.origen
      : "Administracion Neuquen";

    const existing = await db
      .select({ id: schema.reservas.id })
      .from(schema.reservas)
      .where(eq(schema.reservas.desarrolloId, desarrolloId));

    const allCount = await db
      .select({ id: schema.reservas.id })
      .from(schema.reservas);

    const seq = Date.now() % 10000;
    const nextNum = 101 + existing.length + 1;
    const prefix = desarrolloId === "torre-2-rdls" ? "T2" : "R";
    const codigo = isNonEmptyString(body.codigo)
      ? body.codigo.trim()
      : `${prefix}-${nextNum}`;

    const noches = Math.round(body.noches);
    const montoOriginal = Math.round(noches * body.tarifaDiaria);
    const montoNetoArs = Math.round(montoOriginal * tipoCambio);
    const today = new Date().toISOString().slice(0, 10);
    const facturaSeq = String(1841 + allCount.length + 1).padStart(8, "0");

    const id = isNonEmptyString(body.id)
      ? body.id.trim()
      : `res-${Date.now()}-${seq}`;

    const [created] = await db
      .insert(schema.reservas)
      .values({
        id,
        desarrolloId,
        codigo,
        mes: body.mes,
        fechaEmision: isNonEmptyString(body.fechaEmision)
          ? body.fechaEmision.trim()
          : `${body.mes}-15`,
        empresa: body.empresa.trim(),
        huesped: isNonEmptyString(body.huesped)
          ? body.huesped.trim()
          : "Personal Corporativo",
        depto: body.depto.trim(),
        noches,
        moneda: body.moneda,
        tarifaDiaria: body.tarifaDiaria,
        tipoCambio,
        montoOriginal,
        montoNetoArs,
        facturaNro: isNonEmptyString(body.facturaNro)
          ? body.facturaNro.trim()
          : `FC-A 0004-${facturaSeq}`,
        estado: body.estado,
        fechaCobro:
          body.estado === "Cobrado"
            ? isNonEmptyString(body.fechaCobro)
              ? body.fechaCobro.trim()
              : today
            : null,
        origen,
      })
      .returning();

    return NextResponse.json({ ok: true, reserva: created }, { status: 201 });
  } catch (err) {
    return serverError(err, "Error al crear reserva");
  }
}
