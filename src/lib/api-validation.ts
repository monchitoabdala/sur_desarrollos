import { NextResponse } from "next/server";

export function badRequest(message: string, details?: unknown) {
  return NextResponse.json(
    { ok: false, error: message, ...(details !== undefined ? { details } : {}) },
    { status: 400 },
  );
}

export function notFound(message = "Recurso no encontrado") {
  return NextResponse.json({ ok: false, error: message }, { status: 404 });
}

export function conflict(message: string) {
  return NextResponse.json({ ok: false, error: message }, { status: 409 });
}

export function serverError(err: unknown, fallback = "Error interno del servidor") {
  const message = err instanceof Error ? err.message : fallback;
  console.error("[API Error]", err);
  return NextResponse.json({ ok: false, error: message }, { status: 500 });
}

export async function parseJsonBody<T = Record<string, unknown>>(
  req: Request,
): Promise<{ ok: true; data: T } | { ok: false; response: NextResponse }> {
  try {
    const data = (await req.json()) as T;
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      return { ok: false, response: badRequest("Body JSON invalido") };
    }
    return { ok: true, data };
  } catch {
    return { ok: false, response: badRequest("Body JSON malformado") };
  }
}

export function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export function isOptionalString(value: unknown): value is string | undefined {
  return value === undefined || typeof value === "string";
}

export function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function isPositiveNumber(value: unknown): value is number {
  return isFiniteNumber(value) && value > 0;
}

export function isNonNegativeNumber(value: unknown): value is number {
  return isFiniteNumber(value) && value >= 0;
}

export function isValidMes(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

export function isOneOf<T extends string>(
  value: unknown,
  allowed: readonly T[],
): value is T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value);
}

export const PREFERENCIA_NOTIFICACION_VALUES = [
  "mail",
  "whatsapp",
  "ambos",
] as const;

export type PreferenciaNotificacion =
  (typeof PREFERENCIA_NOTIFICACION_VALUES)[number];

export function isPreferenciaNotificacion(
  value: unknown,
): value is PreferenciaNotificacion {
  return isOneOf(value, PREFERENCIA_NOTIFICACION_VALUES);
}
