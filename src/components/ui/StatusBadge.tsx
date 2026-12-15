import React from "react";

export type StatusVariant =
  | "success"
  | "warning"
  | "error"
  | "info"
  | "brand"
  | "neutral";

const VARIANT_CLASSES: Record<StatusVariant, string> = {
  success: "border-emerald-200 bg-emerald-50 text-emerald-700",
  warning: "border-amber-200 bg-amber-50 text-amber-700",
  error: "border-red-200 bg-red-50 text-red-700",
  info: "border-sky-200 bg-sky-50 text-sky-700",
  brand: "border-[#c2d6ff] bg-[#ecf3ff] text-[#465fff]",
  neutral: "border-[#e4e7ec] bg-[#f9fafb] text-[#344054]",
};

const DEFAULT_STATUS_MAP: Record<
  string,
  { label?: string; variant: StatusVariant }
> = {
  // Obras
  "En Curso": { variant: "brand" },
  Planificada: { variant: "info" },
  Finalizada: { variant: "success" },
  Demorada: { variant: "error" },
  // Taller
  Pendiente: { variant: "neutral" },
  "En Taller": { variant: "warning" },
  "Control de Calidad": { variant: "brand" },
  Listo: { variant: "success" },
  Entregado: { variant: "success" },
  // Mantenimiento / Equipos
  Operativo: { variant: "success" },
  "En Mantenimiento": { variant: "warning" },
  "Fuera de Servicio": { variant: "error" },
  Critico: { variant: "error" },
  Crítico: { variant: "error" },
  Normal: { variant: "success" },
  // Generales y Pool de Rentas
  Activo: { variant: "success" },
  Inactivo: { variant: "neutral" },
  Pagada: { variant: "success" },
  Pagado: { variant: "success" },
  Cobrado: { variant: "success" },
  "Pendiente de Transferencia": { variant: "warning" },
  "En Proceso": { variant: "info" },
  Confirmado: { variant: "brand" },
  Anulado: { variant: "error" },
  Vencida: { variant: "error" },
};

export interface StatusBadgeProps {
  status: string;
  label?: string;
  variant?: StatusVariant;
  className?: string;
}

export function StatusBadge({
  status,
  label,
  variant,
  className = "",
}: StatusBadgeProps) {
  const mapped = DEFAULT_STATUS_MAP[status];
  const resolvedVariant: StatusVariant =
    variant ?? mapped?.variant ?? "neutral";
  const resolvedLabel = label ?? mapped?.label ?? status;

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${VARIANT_CLASSES[resolvedVariant]} ${className}`}
    >
      {resolvedLabel}
    </span>
  );
}
