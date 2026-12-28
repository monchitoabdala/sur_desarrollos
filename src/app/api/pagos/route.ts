import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import {
  badRequest,
  isNonEmptyString,
  isOneOf,
  isValidMes,
  parseJsonBody,
  serverError,
} from "@/lib/api-validation";

const ESTADOS_PAGO = ["Pendiente", "Pagado"] as const;

export async function GET(req: NextRequest) {
  try {
    const desarrolloId = req.nextUrl.searchParams.get("desarrolloId")?.trim();
    const mes = req.nextUrl.searchParams.get("mes")?.trim();

    const conditions = [];
    if (desarrolloId) {
      conditions.push(eq(schema.pagosInversores.desarrolloId, desarrolloId));
    }
    if (mes) {
      conditions.push(eq(schema.pagosInversores.mes, mes));
    }

    const rows =
      conditions.length > 0
        ? await db
            .select()
            .from(schema.pagosInversores)
            .where(and(...conditions))
        : await db.select().from(schema.pagosInversores);

    return NextResponse.json({ ok: true, pagos: rows });
  } catch (err) {
    return serverError(err, "Error al listar pagos");
  }
}

async function upsertPago(req: NextRequest) {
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

    const ids: string[] = Array.isArray(body.inversorIds)
      ? body.inversorIds.filter((x): x is string => isNonEmptyString(x)).map((x) => x.trim())
      : isNonEmptyString(body.inversorId)
        ? [body.inversorId.trim()]
        : [];

    if (ids.length === 0) {
      return badRequest("inversorId o inversorIds es obligatorio");
    }

    const today = new Date().toISOString().slice(0, 10);
    const updatedRows = [];

    for (const inversorId of ids) {
      const [existing] = await db
        .select()
        .from(schema.pagosInversores)
        .where(
          and(
            eq(schema.pagosInversores.desarrolloId, desarrolloId),
            eq(schema.pagosInversores.mes, body.mes),
            eq(schema.pagosInversores.inversorId, inversorId),
          ),
        );

      let estadoPago = existing?.estadoPago ?? "Pendiente";
      let codigoTxn = existing?.codigoTxn ?? null;
      let fechaPago = existing?.fechaPago ?? null;
      let mailEnviado = existing?.mailEnviado ?? false;
      let fechaMailEnviado = existing?.fechaMailEnviado ?? null;
      let whatsappEnviado = existing?.whatsappEnviado ?? false;
      let fechaWhatsappEnviado = existing?.fechaWhatsappEnviado ?? null;
      let comentarioAdicional = existing?.comentarioAdicional ?? null;

      if (body.estadoPago !== undefined) {
        if (!isOneOf(body.estadoPago, ESTADOS_PAGO)) {
          return badRequest("estadoPago invalido");
        }
        estadoPago = body.estadoPago;
        if (estadoPago === "Pagado") {
          codigoTxn = isNonEmptyString(body.codigoTxn)
            ? body.codigoTxn.trim()
            : codigoTxn ?? `TXN-${Math.floor(90000 + Math.random() * 9999)}`;
          fechaPago = isNonEmptyString(body.fechaPago)
            ? body.fechaPago.trim()
            : fechaPago ?? today;
        } else {
          codigoTxn = null;
          fechaPago = null;
        }
      }

      if (typeof body.mailEnviado === "boolean") {
        mailEnviado = body.mailEnviado;
        fechaMailEnviado = mailEnviado
          ? isNonEmptyString(body.fechaMailEnviado)
            ? body.fechaMailEnviado.trim()
            : fechaMailEnviado ?? today
          : null;
      }

      if (typeof body.whatsappEnviado === "boolean") {
        whatsappEnviado = body.whatsappEnviado;
        fechaWhatsappEnviado = whatsappEnviado
          ? isNonEmptyString(body.fechaWhatsappEnviado)
            ? body.fechaWhatsappEnviado.trim()
            : fechaWhatsappEnviado ?? today
          : null;
      }

      if (body.comentarioAdicional !== undefined) {
        if (body.comentarioAdicional === null) {
          comentarioAdicional = null;
        } else if (typeof body.comentarioAdicional === "string") {
          const trimmed = body.comentarioAdicional.trim();
          comentarioAdicional = trimmed.length > 0 ? trimmed : null;
        } else {
          return badRequest("comentarioAdicional debe ser texto o null");
        }
      }

      const [row] = await db
        .insert(schema.pagosInversores)
        .values({
          desarrolloId,
          mes: body.mes,
          inversorId,
          estadoPago,
          codigoTxn,
          fechaPago,
          mailEnviado,
          fechaMailEnviado,
          whatsappEnviado,
          fechaWhatsappEnviado,
          comentarioAdicional,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [
            schema.pagosInversores.desarrolloId,
            schema.pagosInversores.mes,
            schema.pagosInversores.inversorId,
          ],
          set: {
            estadoPago,
            codigoTxn,
            fechaPago,
            mailEnviado,
            fechaMailEnviado,
            whatsappEnviado,
            fechaWhatsappEnviado,
            comentarioAdicional,
            updatedAt: new Date(),
          },
        })
        .returning();

      updatedRows.push(row);
    }

    return NextResponse.json({
      ok: true,
      pago: updatedRows[0],
      pagos: updatedRows,
    });
  } catch (err) {
    return serverError(err, "Error al guardar pago");
  }
}

export async function POST(req: NextRequest) {
  return upsertPago(req);
}

export async function PATCH(req: NextRequest) {
  return upsertPago(req);
}

export async function PUT(req: NextRequest) {
  return upsertPago(req);
}
