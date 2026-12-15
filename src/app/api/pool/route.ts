import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { serverError } from "@/lib/api-validation";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const desarrolloId = req.nextUrl.searchParams.get("desarrolloId")?.trim() || null;

    const [
      desarrollosRows,
      unidadesRows,
      inversoresRows,
      reservasRows,
      gastosRows,
      categoriasRows,
      deduccionesRows,
      pagosRows,
      comprobantesRows,
      automatizacionesRows,
      usuariosRows,
    ] = await Promise.all([
      db.select().from(schema.desarrollos),
      desarrolloId
        ? db
            .select()
            .from(schema.unidadesDetalle)
            .where(eq(schema.unidadesDetalle.desarrolloId, desarrolloId))
        : db.select().from(schema.unidadesDetalle),
      desarrolloId
        ? db
            .select()
            .from(schema.inversores)
            .where(eq(schema.inversores.desarrolloId, desarrolloId))
        : db.select().from(schema.inversores),
      desarrolloId
        ? db
            .select()
            .from(schema.reservas)
            .where(eq(schema.reservas.desarrolloId, desarrolloId))
        : db.select().from(schema.reservas),
      desarrolloId
        ? db
            .select()
            .from(schema.gastosExtra)
            .where(eq(schema.gastosExtra.desarrolloId, desarrolloId))
        : db.select().from(schema.gastosExtra),
      db.select().from(schema.categoriasGasto),
      desarrolloId
        ? db
            .select()
            .from(schema.deduccionesConfig)
            .where(eq(schema.deduccionesConfig.desarrolloId, desarrolloId))
        : db.select().from(schema.deduccionesConfig),
      desarrolloId
        ? db
            .select()
            .from(schema.pagosInversores)
            .where(eq(schema.pagosInversores.desarrolloId, desarrolloId))
        : db.select().from(schema.pagosInversores),
      desarrolloId
        ? db
            .select()
            .from(schema.comprobantes)
            .where(eq(schema.comprobantes.desarrolloId, desarrolloId))
        : db.select().from(schema.comprobantes),
      db.select().from(schema.automatizacionesConfig),
      db.select().from(schema.usuarios),
    ]);

    const unidadesByDev = new Map<string, typeof unidadesRows>();
    for (const u of unidadesRows) {
      const list = unidadesByDev.get(u.desarrolloId) ?? [];
      list.push(u);
      unidadesByDev.set(u.desarrolloId, list);
    }

    const desarrollos = desarrollosRows.map((d) => {
      const unidades = (unidadesByDev.get(d.id) ?? []).map((u) => ({
        codigo: u.codigo,
        piso: u.piso,
        tipologia: u.tipologia,
        m2: u.m2,
        estadoEtapa: u.estadoEtapa,
      }));
      return {
        id: d.id,
        nombre: d.nombre,
        nombreCorto: d.nombreCorto,
        codigo: d.codigo,
        ubicacion: d.ubicacion,
        fideicomiso: d.fideicomiso,
        unidadesTotales: d.unidadesTotales,
        estado: d.estado,
        criterio: d.criterio,
        deptos: unidades.map((u) => u.codigo),
        unidadesDetalle: unidades,
      };
    });

    const comprobantes = comprobantesRows.map((c) => ({
      id: c.id,
      desarrolloId: c.desarrolloId,
      mes: c.mes,
      inversorId: c.inversorId,
      fileName: c.fileName,
      mimeType: c.mimeType,
      sizeBytes: c.sizeBytes,
      sizeLabel: c.sizeLabel,
      url: `/api/comprobantes/${encodeURIComponent(c.id)}`,
      uploadedAt: c.uploadedAt,
    }));

    return NextResponse.json(
      {
        ok: true,
        desarrollos,
        reservas: reservasRows,
        gastosExtra: gastosRows,
        categoriasGasto: categoriasRows.map((c) => c.nombre),
        deducciones: deduccionesRows,
        inversores: inversoresRows,
        pagosInversores: pagosRows,
        comprobantes,
        automatizaciones: automatizacionesRows,
        usuarios: usuariosRows,
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  } catch (err) {
    return serverError(err, "No se pudieron cargar los datos del pool");
  }
}
