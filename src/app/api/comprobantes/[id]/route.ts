import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { readFile, unlink } from "fs/promises";
import path from "path";
import { db, schema } from "@/db";
import { notFound, serverError } from "@/lib/api-validation";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const [row] = await db
      .select()
      .from(schema.comprobantes)
      .where(eq(schema.comprobantes.id, id));

    if (!row) {
      return notFound("Comprobante no encontrado");
    }

    const absPath = path.join(process.cwd(), row.filePath);
    let fileBuffer: Buffer;
    try {
      fileBuffer = await readFile(absPath);
    } catch {
      return notFound("Archivo de comprobante no encontrado en disco");
    }

    const isDownload = req.nextUrl.searchParams.get("download") === "1";
    const disposition = isDownload ? "attachment" : "inline";
    const safeName = row.fileName.replace(/["\r\n]/g, "_");

    return new NextResponse(new Uint8Array(fileBuffer), {
      status: 200,
      headers: {
        "Content-Type": row.mimeType || "application/octet-stream",
        "Content-Disposition": `${disposition}; filename="${safeName}"`,
        "Content-Length": String(fileBuffer.byteLength),
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (err) {
    return serverError(err, "Error al descargar comprobante");
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const [deleted] = await db
      .delete(schema.comprobantes)
      .where(eq(schema.comprobantes.id, id))
      .returning();

    if (!deleted) {
      return notFound("Comprobante no encontrado");
    }

    const absPath = path.join(process.cwd(), deleted.filePath);
    await unlink(absPath).catch(() => {});

    return NextResponse.json({ ok: true, id: deleted.id });
  } catch (err) {
    return serverError(err, "Error al eliminar comprobante");
  }
}
