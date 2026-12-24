"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Bell,
  Coins,
  Database,
  Mail,
  Plus,
  RotateCcw,
  Save,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useSurData } from "@/context/SurDataContext";
import { DesarrolloId } from "@/data/sur-mock";
import { FloatingToast, FloatingToastVariant } from "@/components/ui";
import {
  isValidEmail,
  saveMailCcList,
  useMailCcList,
} from "@/lib/mail-cc-config";

type CriterioContable = "Percibido" | "Devengado";
type MonedaReporte = "ARS" | "USD";
type FuenteTipoCambio = "MEP / Bolsa" | "Oficial" | "Manual";
type RedondeoLiquidacion = "Sin decimales (ARS)" | "2 decimales";

interface PoolConfigState {
  criterioContable: CriterioContable;
  honorariosAdminPct: string;
  fondoReservaPct: string;
  diaCierreMensual: number;
  monedaReporte: MonedaReporte;
  fuenteTipoCambio: FuenteTipoCambio;
  redondeoLiquidacion: RedondeoLiquidacion;
  avisoCobrosCorporativos: boolean;
  resumenAutomaticoPortal: boolean;
  alertaDesviosMantenimiento: boolean;
}

const DEFAULT_POOL_CONFIG: PoolConfigState = {
  criterioContable: "Percibido",
  honorariosAdminPct: "12",
  fondoReservaPct: "5",
  diaCierreMensual: 5,
  monedaReporte: "ARS",
  fuenteTipoCambio: "MEP / Bolsa",
  redondeoLiquidacion: "Sin decimales (ARS)",
  avisoCobrosCorporativos: true,
  resumenAutomaticoPortal: true,
  alertaDesviosMantenimiento: false,
};

const DIAS_CIERRE = Array.from({ length: 28 }, (_, idx) => idx + 1);

interface SwitchRowProps {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}

function SwitchRow({
  id,
  label,
  description,
  checked,
  onChange,
}: SwitchRowProps) {
  return (
    <div className="flex items-start justify-between gap-4 py-3.5 first:pt-0 last:pb-0">
      <div className="min-w-0">
        <label
          htmlFor={id}
          className="block cursor-pointer text-sm font-medium text-[#101828]"
        >
          {label}
        </label>
        <p className="mt-0.5 text-xs leading-relaxed text-[#667085]">
          {description}
        </p>
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#101828] ${
          checked
            ? "border-[#101828] bg-[#101828]"
            : "border-[#d0d5dd] bg-[#eaecf0]"
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
            checked ? "translate-x-4" : "translate-x-0.5"
          }`}
        />
      </button>
    </div>
  );
}

interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentedControlProps<T extends string> {
  value: T;
  options: SegmentedOption<T>[];
  onChange: (next: T) => void;
  ariaLabel: string;
}

function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className="inline-flex w-full rounded-lg border border-[#e4e7ec] bg-[#f9fafb] p-0.5"
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#101828] ${
              active
                ? "border border-[#e4e7ec] bg-white text-[#101828] shadow-xs"
                : "border border-transparent text-[#667085] hover:text-[#101828]"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export default function ConfiguracionPoolPage() {
  const { desarrolloActual, selectedDesarrollo } = useSurData();
  const ccList = useMailCcList();
  const [newCcEmail, setNewCcEmail] = useState("");

  const [savedByDesarrollo, setSavedByDesarrollo] = useState<
    Partial<Record<DesarrolloId, PoolConfigState>>
  >({});
  const [draftByDesarrollo, setDraftByDesarrollo] = useState<
    Partial<Record<DesarrolloId, PoolConfigState>>
  >({});

  const [toast, setToast] = useState<{
    message: string | null;
    variant: FloatingToastVariant;
  }>({ message: null, variant: "success" });

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = (
    message: string,
    variant: FloatingToastVariant = "success",
  ) => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToast({ message, variant });
    toastTimerRef.current = setTimeout(() => {
      setToast((prev) => ({ ...prev, message: null }));
    }, 3400);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const savedConfig = savedByDesarrollo[selectedDesarrollo] ?? DEFAULT_POOL_CONFIG;
  const config = draftByDesarrollo[selectedDesarrollo] ?? savedConfig;

  const isDirty =
    config.criterioContable !== savedConfig.criterioContable ||
    config.honorariosAdminPct !== savedConfig.honorariosAdminPct ||
    config.fondoReservaPct !== savedConfig.fondoReservaPct ||
    config.diaCierreMensual !== savedConfig.diaCierreMensual ||
    config.monedaReporte !== savedConfig.monedaReporte ||
    config.fuenteTipoCambio !== savedConfig.fuenteTipoCambio ||
    config.redondeoLiquidacion !== savedConfig.redondeoLiquidacion ||
    config.avisoCobrosCorporativos !== savedConfig.avisoCobrosCorporativos ||
    config.resumenAutomaticoPortal !== savedConfig.resumenAutomaticoPortal ||
    config.alertaDesviosMantenimiento !== savedConfig.alertaDesviosMantenimiento;

  const updateConfig = (patch: Partial<PoolConfigState>) => {
    setDraftByDesarrollo((prev) => {
      const current = prev[selectedDesarrollo] ?? savedConfig;
      return {
        ...prev,
        [selectedDesarrollo]: {
          ...current,
          ...patch,
        },
      };
    });
  };

  const handleReset = () => {
    setDraftByDesarrollo((prev) => ({
      ...prev,
      [selectedDesarrollo]: savedConfig,
    }));
    showToast("Se descartaron los cambios pendientes.");
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();

    const honorarios = Number(config.honorariosAdminPct);
    const reserva = Number(config.fondoReservaPct);

    if (
      !Number.isFinite(honorarios) ||
      honorarios < 0 ||
      honorarios > 100 ||
      config.honorariosAdminPct.trim() === ""
    ) {
      showToast(
        "El porcentaje de honorarios debe ser un valor entre 0 y 100.",
        "error",
      );
      return;
    }

    if (
      !Number.isFinite(reserva) ||
      reserva < 0 ||
      reserva > 100 ||
      config.fondoReservaPct.trim() === ""
    ) {
      showToast(
        "El fondo de reserva mensual debe ser un valor entre 0 y 100.",
        "error",
      );
      return;
    }

    const normalized: PoolConfigState = {
      ...config,
      honorariosAdminPct: String(honorarios),
      fondoReservaPct: String(reserva),
    };

    setSavedByDesarrollo((prev) => ({
      ...prev,
      [selectedDesarrollo]: normalized,
    }));
    setDraftByDesarrollo((prev) => ({
      ...prev,
      [selectedDesarrollo]: normalized,
    }));

    showToast(`Parámetros guardados para ${desarrolloActual.nombre}.`);
  };

  const handleAddCc = () => {
    const candidate = newCcEmail.trim().toLowerCase();
    if (!candidate) {
      showToast("Ingresá una dirección de correo electrónico.", "error");
      return;
    }
    if (!isValidEmail(candidate)) {
      showToast("La dirección de correo no tiene un formato válido.", "error");
      return;
    }
    if (ccList.some((email) => email.toLowerCase() === candidate)) {
      showToast("Ese correo ya está en la lista de copias (CC).", "error");
      return;
    }
    saveMailCcList([...ccList, candidate]);
    setNewCcEmail("");
    showToast(`Se agregó ${candidate} a las copias de correo (CC).`);
  };

  const handleRemoveCc = (emailToRemove: string) => {
    saveMailCcList(ccList.filter((email) => email !== emailToRemove));
    showToast(`Se quitó ${emailToRemove} de las copias de correo (CC).`);
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <FloatingToast
        message={toast.message}
        variant={toast.variant}
        onClose={() => setToast((prev) => ({ ...prev, message: null }))}
      />

      {/* Encabezado */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#101828]">
            Parámetros del Pool
          </h1>
          <p className="mt-1 text-sm text-[#667085]">
            {desarrolloActual.nombre} · {desarrolloActual.ubicacion}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {isDirty && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#e4e7ec] bg-white px-3.5 py-2 text-xs font-medium text-[#344054] transition-colors hover:bg-[#f9fafb] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#101828]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Descartar
            </button>
          )}
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#101828] bg-[#101828] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#1d2939] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#101828]"
          >
            <Save className="h-3.5 w-3.5" />
            Guardar cambios
          </button>
        </div>
      </div>

      {/* Tarjetas de configuración */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* 1. Criterio y Liquidación */}
        <section className="rounded-2xl border border-[#e4e7ec] bg-white p-6">
          <div className="flex items-start gap-3 border-b border-[#f2f4f7] pb-4">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#e4e7ec] bg-[#f9fafb] text-[#101828]">
              <SlidersHorizontal className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#101828]">
                Criterio y Liquidación
              </h2>
              <p className="mt-0.5 text-xs text-[#667085]">
                Reglas de imputación contable, comisiones y calendario de cierre.
              </p>
            </div>
          </div>

          <div className="mt-5 space-y-4">
            <div>
              <span className="mb-1.5 block text-xs font-medium text-[#344054]">
                Criterio contable
              </span>
              <SegmentedControl
                ariaLabel="Criterio contable"
                value={config.criterioContable}
                onChange={(criterioContable) =>
                  updateConfig({ criterioContable })
                }
                options={[
                  { value: "Percibido", label: "Percibido" },
                  { value: "Devengado", label: "Devengado" },
                ]}
              />
              <p className="mt-1.5 text-[11px] text-[#667085]">
                {config.criterioContable === "Percibido"
                  ? "Distribuye únicamente reservas con cobro confirmado en el período."
                  : "Incluye reservas facturadas del período aunque sigan pendientes de cobro."}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="honorarios-admin"
                  className="mb-1.5 block text-xs font-medium text-[#344054]"
                >
                  Honorarios de administración
                </label>
                <div className="relative">
                  <input
                    id="honorarios-admin"
                    type="number"
                    min={0}
                    max={100}
                    step="0.5"
                    value={config.honorariosAdminPct}
                    onChange={(e) =>
                      updateConfig({ honorariosAdminPct: e.target.value })
                    }
                    className="w-full rounded-lg border border-[#e4e7ec] bg-white py-2 pr-8 pl-3 text-sm font-medium text-[#101828] tabular-nums focus:border-[#101828] focus:outline-none"
                  />
                  <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-[#667085]">
                    %
                  </span>
                </div>
              </div>

              <div>
                <label
                  htmlFor="fondo-reserva"
                  className="mb-1.5 block text-xs font-medium text-[#344054]"
                >
                  Fondo de reserva mensual
                </label>
                <div className="relative">
                  <input
                    id="fondo-reserva"
                    type="number"
                    min={0}
                    max={100}
                    step="0.5"
                    value={config.fondoReservaPct}
                    onChange={(e) =>
                      updateConfig({ fondoReservaPct: e.target.value })
                    }
                    className="w-full rounded-lg border border-[#e4e7ec] bg-white py-2 pr-8 pl-3 text-sm font-medium text-[#101828] tabular-nums focus:border-[#101828] focus:outline-none"
                  />
                  <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-[#667085]">
                    %
                  </span>
                </div>
              </div>
            </div>

            <div>
              <label
                htmlFor="dia-cierre"
                className="mb-1.5 block text-xs font-medium text-[#344054]"
              >
                Día de cierre y liquidación mensual
              </label>
              <select
                id="dia-cierre"
                value={config.diaCierreMensual}
                onChange={(e) =>
                  updateConfig({ diaCierreMensual: Number(e.target.value) })
                }
                className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828] focus:border-[#101828] focus:outline-none"
              >
                {DIAS_CIERRE.map((dia) => (
                  <option key={dia} value={dia}>
                    Día {dia} de cada mes
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {/* 2. Moneda y Tipo de Cambio */}
        <section className="rounded-2xl border border-[#e4e7ec] bg-white p-6">
          <div className="flex items-start gap-3 border-b border-[#f2f4f7] pb-4">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#e4e7ec] bg-[#f9fafb] text-[#101828]">
              <Coins className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#101828]">
                Moneda y Tipo de Cambio
              </h2>
              <p className="mt-0.5 text-xs text-[#667085]">
                Parámetros de conversión, referencia cambiaria y redondeo.
              </p>
            </div>
          </div>

          <div className="mt-5 space-y-4">
            <div>
              <span className="mb-1.5 block text-xs font-medium text-[#344054]">
                Moneda de reporte principal
              </span>
              <SegmentedControl
                ariaLabel="Moneda de reporte principal"
                value={config.monedaReporte}
                onChange={(monedaReporte) => updateConfig({ monedaReporte })}
                options={[
                  { value: "ARS", label: "ARS" },
                  { value: "USD", label: "USD" },
                ]}
              />
            </div>

            <div>
              <label
                htmlFor="fuente-tc"
                className="mb-1.5 block text-xs font-medium text-[#344054]"
              >
                Fuente de referencia de tipo de cambio
              </label>
              <select
                id="fuente-tc"
                value={config.fuenteTipoCambio}
                onChange={(e) =>
                  updateConfig({
                    fuenteTipoCambio: e.target.value as FuenteTipoCambio,
                  })
                }
                className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828] focus:border-[#101828] focus:outline-none"
              >
                <option value="MEP / Bolsa">MEP / Bolsa</option>
                <option value="Oficial">Oficial</option>
                <option value="Manual">Manual</option>
              </select>
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-medium text-[#344054]">
                Redondeo en liquidación por inversor
              </span>
              <SegmentedControl
                ariaLabel="Redondeo en liquidación por inversor"
                value={config.redondeoLiquidacion}
                onChange={(redondeoLiquidacion) =>
                  updateConfig({ redondeoLiquidacion })
                }
                options={[
                  { value: "Sin decimales (ARS)", label: "Sin decimales (ARS)" },
                  { value: "2 decimales", label: "2 decimales" },
                ]}
              />
            </div>
          </div>
        </section>

        {/* 3. Automatización y Alertas */}
        <section className="rounded-2xl border border-[#e4e7ec] bg-white p-6 lg:col-span-2">
          <div className="flex items-start gap-3 border-b border-[#f2f4f7] pb-4">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#e4e7ec] bg-[#f9fafb] text-[#101828]">
              <Bell className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#101828]">
                Automatización y Alertas
              </h2>
              <p className="mt-0.5 text-xs text-[#667085]">
                Avisos operativos y publicación automática de resultados mensuales.
              </p>
            </div>
          </div>

          <div className="mt-4 divide-y divide-[#f2f4f7]">
            <SwitchRow
              id="switch-cobros-corp"
              label="Aviso automático de cobros pendientes a empresas corporativas"
              description="Envía recordatorios programados cuando una factura corporativa supera la fecha de vencimiento."
              checked={config.avisoCobrosCorporativos}
              onChange={(avisoCobrosCorporativos) =>
                updateConfig({ avisoCobrosCorporativos })
              }
            />
            <SwitchRow
              id="switch-resumen-portal"
              label="Resumen mensual automático al Portal Inversor al cerrar el mes"
              description="Publica la liquidación y habilita la descarga del comprobante apenas se confirma el cierre mensual."
              checked={config.resumenAutomaticoPortal}
              onChange={(resumenAutomaticoPortal) =>
                updateConfig({ resumenAutomaticoPortal })
              }
            />
            <SwitchRow
              id="switch-desvios-gastos"
              label="Notificación interna ante desvíos en gastos de mantenimiento"
              description="Alerta al equipo de administración cuando un gasto extraordinario supera el promedio histórico del edificio."
              checked={config.alertaDesviosMantenimiento}
              onChange={(alertaDesviosMantenimiento) =>
                updateConfig({ alertaDesviosMantenimiento })
              }
            />
          </div>
        </section>

        {/* 4. Copias de correo (CC) */}
        <section className="rounded-2xl border border-[#e4e7ec] bg-white p-6 lg:col-span-2">
          <div className="flex items-start gap-3 border-b border-[#f2f4f7] pb-4">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#e4e7ec] bg-[#f9fafb] text-[#101828]">
              <Mail className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#101828]">
                Copias de correo (CC)
              </h2>
              <p className="mt-0.5 text-xs text-[#667085]">
                Todos los correos salientes (liquidaciones y notificaciones) envían una copia a estas direcciones.
              </p>
            </div>
          </div>

          <div className="mt-4 space-y-4">
            {ccList.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[#e4e7ec] bg-[#f9fafb] px-4 py-3 text-xs text-[#667085]">
                No hay direcciones configuradas en copia (CC).
              </div>
            ) : (
              <ul className="flex flex-wrap gap-2">
                {ccList.map((email) => (
                  <li
                    key={email}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#e4e7ec] bg-[#f9fafb] py-1 pr-1.5 pl-3 text-xs font-medium text-[#344054]"
                  >
                    <span>{email}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveCc(email)}
                      aria-label={`Quitar ${email} de copias de correo`}
                      className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-full text-[#667085] transition-colors hover:bg-[#e4e7ec] hover:text-[#101828] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#101828]"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <label htmlFor="new-cc-email" className="sr-only">
                Agregar correo en copia (CC)
              </label>
              <input
                id="new-cc-email"
                type="email"
                value={newCcEmail}
                onChange={(e) => setNewCcEmail(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddCc();
                  }
                }}
                placeholder="nombre@dominio.com"
                className="w-full max-w-sm rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828] placeholder:text-[#98a2b3] focus:border-[#101828] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddCc}
                className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#e4e7ec] bg-white px-3.5 py-2 text-xs font-medium text-[#101828] transition-colors hover:bg-[#f9fafb] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#101828]"
              >
                <Plus className="h-3.5 w-3.5" />
                Agregar
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Estado de entorno */}
      <div className="flex flex-col gap-2 rounded-2xl border border-[#e4e7ec] bg-white px-5 py-3.5 text-xs text-[#667085] sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 text-[#344054]">
          <Database className="h-3.5 w-3.5 shrink-0 text-[#667085]" />
          <span>
            <strong className="font-medium text-[#101828]">Modo actual:</strong>{" "}
            Prototipo interactivo en memoria
          </span>
        </div>
        <span>
          <strong className="font-medium text-[#101828]">Base de datos:</strong>{" "}
          Pendiente de conexión (los parámetros se mantienen en la sesión actual)
        </span>
      </div>
    </form>
  );
}
