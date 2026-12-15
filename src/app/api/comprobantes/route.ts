import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { mkdir, unlink, writeFile } from "fs/promises";
import path from "path";
import { db, schema } from "@/db";
import { badRequest, isValidMes, serverError } from "@/lib/api-validation";

const STORAGE_DIR = path.join(process.cwd(), "storage", "comprobantes");
const MAX_FILE_BYTES = 15 * 1024 * 1024;

function formatSizeLabel(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function sanitizeFileName(name: string): string {
  const base = path.basename(name).replace(/[^a-zA-Z0-9._-]/g, "_");
  return base || "comprobante.bin";
}

function isAllowedFile(file: File): boolean {
  return (
    file.type.startsWith("image/") ||
    file.type === "application/pdf" ||
    /\.(pdf|png|jpe?g|webp|gif)$/i.test(file.name)
  );
}

export async function GET(req: NextRequest) {
  try {
    const desarrolloId = req.nextUrl.searchParams.get("desarrolloId")?.trim();
    const mes = req.nextUrl.searchParams.get("mes")?.trim();

    const conditions = [];
    if (desarrolloId) {
      conditions.push(eq(schema.comprobantes.desarrolloId, desarrolloId));
    }
    if (mes) {
      conditions.push(eq(schema.comprobantes.mes, mes));
    }

    const rows =
      conditions.length > 0
        ? await db
            .select()
            .from(schema.comprobantes)
            .where(and(...conditions))
        : await db.select().from(schema.comprobantes);

    return NextResponse.json({
      ok: true,
      comprobantes: rows.map((c) => ({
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
      })),
    });
  } catch (err) {
    return serverError(err, "Error al listar comprobantes");
  }
}

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const desarrolloIdRaw = formData.get("desarrolloId");
    const mesRaw = formData.get("mes");
    const inversorIdRaw = formData.get("inversorId");

    if (!(file instanceof File)) {
      return badRequest("file es obligatorio (multipart/form-data)");
    }
    if (!isAllowedFile(file)) {
      return badRequest("Formato no valido. Adjunta un PDF o imagen.");
    }
    if (file.size <= 0 || file.size > MAX_FILE_BYTES) {
      return badRequest("El archivo debe pesar entre 1 byte y 15 MB.");
    }

    const desarrolloId =
      typeof desarrolloIdRaw === "string" && desarrolloIdRaw.trim()
        ? desarrolloIdRaw.trim()
        : "rdls-1";
    const mes = typeof mesRaw === "string" ? mesRaw.trim() : "";
    const inversorId =
      typeof inversorIdRaw === "string" ? inversorIdRaw.trim() : "";

    if (!isValidMes(mes)) {
      return badRequest("mes debe tener formato YYYY-MM");
    }
    if (!inversorId) {
      return badRequest("inversorId es obligatorio");
    }

    await mkdir(STORAGE_DIR, { recursive: true });

    const [existing] = await db
      .select()
      .from(schema.comprobantes)
      .where(
        and(
          eq(schema.comprobantes.desarrolloId, desarrolloId),
          eq(schema.comprobantes.mes, mes),
          eq(schema.comprobantes.inversorId, inversorId),
        ),
      );

    const safeOriginal = sanitizeFileName(file.name);
    const id =
      existing?.id ??
      `comp-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    const storedFileName = `${desarrolloId}_${mes}_${inversorId}_${Date.now()}_${safeOriginal}`;
    const relativePath = path.join("storage", "comprobantes", storedFileName);
    const absolutePath = path.join(process.cwd(), relativePath);

    const buffer = Buffer.from(await file.arrayBuffer());
    await writeFile(absolutePath, buffer);

    if (existing?.filePath && existing.filePath !== relativePath) {
      const oldAbs = path.join(process.cwd(), existing.filePath);
      await unlink(oldAbs).catch(() => {});
    }

    const sizeLabel = formatSizeLabel(file.size);
    const mimeType = file.type || "application/octet-stream";

    const [saved] = await db
      .insert(schema.comprobantes)
      .values({
        id,
        desarrolloId,
        mes,
        inversorId,
        fileName: file.name,
        mimeType,
        sizeBytes: file.size,
        sizeLabel,
        filePath: relativePath,
        uploadedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [
          schema.comprobantes.desarrolloId,
          schema.comprobantes.mes,
          schema.comprobantes.inversorId,
        ],
        set: {
          fileName: file.name,
          mimeType,
          sizeBytes: file.size,
          sizeLabel,
          filePath: relativePath,
          uploadedAt: new Date(),
        },
      })
      .returning();

    return NextResponse.json(
      {
        ok: true,
        comprobante: {
          id: saved.id,
          desarrolloId: saved.desarrolloId,
          mes: saved.mes,
          inversorId: saved.inversorId,
          fileName: saved.fileName,
          mimeType: saved.mimeType,
          sizeBytes: saved.sizeBytes,
          sizeLabel: saved.sizeLabel,
          url: `/api/comprobantes/${encodeURIComponent(saved.id)}`,
          uploadedAt: saved.uploadedAt,
        },
      },
      { status: 201 },
    );
  } catch (err) {
    return serverError(err, "Error al subir comprobante");
  }
}
