import type { InversorPool, UnidadDetalle } from "@/data/sur-mock";

export interface ParsedUnidadPart {
  codigo: string;
  fractionPct: number;
}

export function matchesUnidadCode(unidadText: string, codigo: string): boolean {
  const cleanCode = codigo.trim();
  if (!cleanCode) return false;
  const escaped = cleanCode.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(`(^|[^A-Za-z0-9])${escaped}([^A-Za-z0-9]|$)`, "i");
  return regex.test(unidadText);
}

export function getActiveUnitCodes(
  unidadesDetalle: readonly Pick<UnidadDetalle, "codigo" | "estadoEtapa">[],
): Set<string> {
  const active = new Set<string>();
  for (const u of unidadesDetalle) {
    if (u.estadoEtapa === "Activa en Pool") {
      const normalized = u.codigo.trim().toLowerCase();
      if (normalized) active.add(normalized);
    }
  }
  return active;
}

export function parseInvestorUnidadParts(
  unidadText: string,
  unidadesDetalle: readonly Pick<UnidadDetalle, "codigo">[],
): ParsedUnidadPart[] {
  const segments = unidadText
    .split(/[+,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const parts: ParsedUnidadPart[] = [];
  for (const segment of segments) {
    const pctMatch = segment.match(/(\d+(?:[.,]\d+)?)\s*%/);
    let fractionPct = 100;
    if (pctMatch) {
      const parsed = Number(pctMatch[1].replace(",", "."));
      if (Number.isFinite(parsed) && parsed >= 0) {
        fractionPct = parsed;
      }
    }

    for (const u of unidadesDetalle) {
      if (matchesUnidadCode(segment, u.codigo)) {
        parts.push({
          codigo: u.codigo,
          fractionPct,
        });
      }
    }
  }

  return parts;
}

export function computeTotalSubscribedUnits(
  inversores: readonly Pick<InversorPool, "unidad" | "porcentaje">[],
  unidadesDetalle: readonly Pick<UnidadDetalle, "codigo">[],
): number {
  let total = 0;
  for (const inv of inversores) {
    const parts = parseInvestorUnidadParts(inv.unidad, unidadesDetalle);
    for (const part of parts) {
      total += part.fractionPct / 100;
    }
  }
  return total;
}

export function computeEffectivePoolPct(
  inv: Pick<InversorPool, "unidad" | "porcentaje">,
  unidadesDetalle: readonly Pick<UnidadDetalle, "codigo">[],
  totalSubscribedUnits?: number,
): { exactPct: number; displayPct: number } {
  if (inv.unidad.trim() === "") {
    return { exactPct: 0, displayPct: 0 };
  }

  const denominator =
    totalSubscribedUnits && totalSubscribedUnits > 0
      ? totalSubscribedUnits
      : unidadesDetalle.length;

  if (denominator <= 0) {
    return { exactPct: 0, displayPct: 0 };
  }

  const parts = parseInvestorUnidadParts(inv.unidad, unidadesDetalle);
  if (parts.length === 0) {
    const fallback = Number.isFinite(inv.porcentaje) ? inv.porcentaje : 0;
    return {
      exactPct: fallback,
      displayPct: Number(fallback.toFixed(2)),
    };
  }

  let exactPct = 0;
  for (const part of parts) {
    exactPct += (part.fractionPct / 100) * (100 / denominator);
  }

  return {
    exactPct,
    displayPct: Number(exactPct.toFixed(2)),
  };
}

export function computeUnitShareInPool(
  fractionPct: number,
  _isActiveUnit: boolean,
  denominatorUnits: number,
): number {
  if (denominatorUnits <= 0 || !Number.isFinite(fractionPct)) {
    return 0;
  }
  return Number(((fractionPct / 100) * (100 / denominatorUnits)).toFixed(2));
}
