"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Globe,
  RotateCcw,
  Save,
  ShieldCheck,
  User,
} from "lucide-react";
import { useSurData } from "@/context/SurDataContext";
import { DesarrolloId } from "@/data/sur-mock";
import { FloatingToast, FloatingToastVariant } from "@/components/ui";

type IdiomaPreferido = "Español (Argentina)" | "English (US)";
type FormatoNumerico = "$ 1.250.000" | "$ 1,250,000.00";
type ZonaHoraria =
  | "America/Argentina/Buenos_Aires"
  | "America/Argentina/Cordoba"
  | "UTC";

interface PerfilState {
  nombre: string;
  apellido: string;
  email: string;
  telefono: string;
  cargo: string;
  desarrolloPredeterminado: DesarrolloId;
  idioma: IdiomaPreferido;
  formatoNumerico: FormatoNumerico;
  zonaHoraria: ZonaHoraria;
  verificacionDosPasos: boolean;
}

interface ValidationErrors {
  nombre?: string;
  apellido?: string;
  email?: string;
  telefono?: string;
  cargo?: string;
}

function getInitials(nombre: string, apellido: string): string {
  const first = nombre.trim().charAt(0).toUpperCase();
  const second = apellido.trim().charAt(0).toUpperCase();
  const combined = `${first}${second}`.trim();
  return combined || "TM";
}

function validatePerfil(state: PerfilState): ValidationErrors {
  const errors: ValidationErrors = {};

  if (!state.nombre.trim()) {
    errors.nombre = "Ingresá tu nombre.";
  }

  if (!state.apellido.trim()) {
    errors.apellido = "Ingresá tu apellido.";
  }

  const emailTrimmed = state.email.trim();
  if (!emailTrimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrimmed)) {
    errors.email = "Ingresá un email válido.";
  }

  const digitsCount = state.telefono.replace(/\D/g, "").length;
  if (!state.telefono.trim() || digitsCount < 8) {
    errors.telefono = "Ingresá un teléfono de contacto válido.";
  }

  if (!state.cargo.trim()) {
    errors.cargo = "Ingresá tu cargo actual.";
  }

  return errors;
}

export default function PerfilPage() {
  const { desarrollos, selectedDesarrollo } = useSurData();

  const initialState = useMemo<PerfilState>(
    () => ({
      nombre: "Thomas",
      apellido: "Mac Cormack",
      email: "thomas@surdesarrollos.com.ar",
      telefono: "+54 9 299 555 0142",
      cargo: "Director de Operaciones",
      desarrolloPredeterminado: selectedDesarrollo,
      idioma: "Español (Argentina)",
      formatoNumerico: "$ 1.250.000",
      zonaHoraria: "America/Argentina/Buenos_Aires",
      verificacionDosPasos: true,
    }),
    [selectedDesarrollo],
  );

  const [saved, setSaved] = useState<PerfilState>(initialState);
  const [draft, setDraft] = useState<PerfilState>(initialState);
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [otrosDispositivosCerrados, setOtrosDispositivosCerrados] =
    useState(false);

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

  const isDirty =
    draft.nombre !== saved.nombre ||
    draft.apellido !== saved.apellido ||
    draft.email !== saved.email ||
    draft.telefono !== saved.telefono ||
    draft.cargo !== saved.cargo ||
    draft.desarrolloPredeterminado !== saved.desarrolloPredeterminado ||
    draft.idioma !== saved.idioma ||
    draft.formatoNumerico !== saved.formatoNumerico ||
    draft.zonaHoraria !== saved.zonaHoraria ||
    draft.verificacionDosPasos !== saved.verificacionDosPasos;

  const updateDraft = (patch: Partial<PerfilState>) => {
    setDraft((prev) => ({ ...prev, ...patch }));
    const clearedErrors = { ...errors };
    (Object.keys(patch) as (keyof PerfilState)[]).forEach((key) => {
      if (key in clearedErrors) {
        delete clearedErrors[key as keyof ValidationErrors];
      }
    });
    setErrors(clearedErrors);
  };

  const handleReset = () => {
    setDraft(saved);
    setErrors({});
    showToast("Se descartaron los cambios pendientes.");
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();

    const validation = validatePerfil(draft);
    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      showToast("Revisá los campos marcados antes de guardar.", "error");
      return;
    }

    const normalized: PerfilState = {
      ...draft,
      nombre: draft.nombre.trim(),
      apellido: draft.apellido.trim(),
      email: draft.email.trim(),
      telefono: draft.telefono.trim(),
      cargo: draft.cargo.trim(),
    };

    setSaved(normalized);
    setDraft(normalized);
    setErrors({});
    showToast("Perfil y preferencias actualizados.");
  };

  const handleCerrarOtrasSesiones = () => {
    setOtrosDispositivosCerrados(true);
    showToast("Se cerraron las sesiones activas en otros dispositivos.");
  };

  const initials = getInitials(draft.nombre, draft.apellido);
  const fullName =
    `${saved.nombre} ${saved.apellido}`.trim() || "Thomas Mac Cormack";

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <FloatingToast
        message={toast.message}
        variant={toast.variant}
        onClose={() => setToast((prev) => ({ ...prev, message: null }))}
      />

      {/* Cabecera */}
      <div className="flex flex-col gap-4 rounded-2xl border border-[#e4e7ec] bg-white p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#101828] bg-[#101828] text-sm font-semibold tracking-wide text-white">
            {initials}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl font-semibold tracking-tight text-[#101828]">
                {fullName}
              </h1>
              <span className="inline-flex items-center rounded-md border border-[#e4e7ec] bg-[#f9fafb] px-2 py-0.5 text-[11px] font-medium text-[#344054]">
                Administrador · Control total
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#667085]">
              {saved.cargo} · {saved.email}
            </p>
          </div>
        </div>

        {isDirty && (
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#e4e7ec] bg-white px-3.5 py-2 text-xs font-medium text-[#344054] transition-colors hover:bg-[#f9fafb] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#101828]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Descartar
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#101828] bg-[#101828] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#1d2939] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#101828]"
            >
              <Save className="h-3.5 w-3.5" />
              Guardar cambios
            </button>
          </div>
        )}
      </div>

      {/* Tarjetas de perfil */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* 1. Datos personales */}
        <section className="rounded-2xl border border-[#e4e7ec] bg-white p-6">
          <div className="flex items-start gap-3 border-b border-[#f2f4f7] pb-4">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#e4e7ec] bg-[#f9fafb] text-[#101828]">
              <User className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#101828]">
                Datos personales
              </h2>
              <p className="mt-0.5 text-xs text-[#667085]">
                Información de identidad y contacto dentro de la plataforma.
              </p>
            </div>
          </div>

          <div className="mt-5 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="perfil-nombre"
                  className="mb-1.5 block text-xs font-medium text-[#344054]"
                >
                  Nombre
                </label>
                <input
                  id="perfil-nombre"
                  type="text"
                  value={draft.nombre}
                  onChange={(e) => updateDraft({ nombre: e.target.value })}
                  className={`w-full rounded-lg border bg-white px-3 py-2 text-sm text-[#101828] focus:outline-none ${
                    errors.nombre
                      ? "border-[#d92d20] focus:border-[#d92d20]"
                      : "border-[#e4e7ec] focus:border-[#101828]"
                  }`}
                />
                {errors.nombre && (
                  <p className="mt-1 text-[11px] text-[#d92d20]">
                    {errors.nombre}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="perfil-apellido"
                  className="mb-1.5 block text-xs font-medium text-[#344054]"
                >
                  Apellido
                </label>
                <input
                  id="perfil-apellido"
                  type="text"
                  value={draft.apellido}
                  onChange={(e) => updateDraft({ apellido: e.target.value })}
                  className={`w-full rounded-lg border bg-white px-3 py-2 text-sm text-[#101828] focus:outline-none ${
                    errors.apellido
                      ? "border-[#d92d20] focus:border-[#d92d20]"
                      : "border-[#e4e7ec] focus:border-[#101828]"
                  }`}
                />
                {errors.apellido && (
                  <p className="mt-1 text-[11px] text-[#d92d20]">
                    {errors.apellido}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="perfil-email"
                className="mb-1.5 block text-xs font-medium text-[#344054]"
              >
                Email corporativo
              </label>
              <input
                id="perfil-email"
                type="email"
                value={draft.email}
                onChange={(e) => updateDraft({ email: e.target.value })}
                className={`w-full rounded-lg border bg-white px-3 py-2 text-sm text-[#101828] focus:outline-none ${
                  errors.email
                    ? "border-[#d92d20] focus:border-[#d92d20]"
                    : "border-[#e4e7ec] focus:border-[#101828]"
                }`}
              />
              {errors.email && (
                <p className="mt-1 text-[11px] text-[#d92d20]">
                  {errors.email}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="perfil-telefono"
                  className="mb-1.5 block text-xs font-medium text-[#344054]"
                >
                  Teléfono
                </label>
                <input
                  id="perfil-telefono"
                  type="tel"
                  value={draft.telefono}
                  onChange={(e) => updateDraft({ telefono: e.target.value })}
                  className={`w-full rounded-lg border bg-white px-3 py-2 text-sm text-[#101828] tabular-nums focus:outline-none ${
                    errors.telefono
                      ? "border-[#d92d20] focus:border-[#d92d20]"
                      : "border-[#e4e7ec] focus:border-[#101828]"
                  }`}
                />
                {errors.telefono && (
                  <p className="mt-1 text-[11px] text-[#d92d20]">
                    {errors.telefono}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="perfil-cargo"
                  className="mb-1.5 block text-xs font-medium text-[#344054]"
                >
                  Cargo
                </label>
                <input
                  id="perfil-cargo"
                  type="text"
                  value={draft.cargo}
                  onChange={(e) => updateDraft({ cargo: e.target.value })}
                  className={`w-full rounded-lg border bg-white px-3 py-2 text-sm text-[#101828] focus:outline-none ${
                    errors.cargo
                      ? "border-[#d92d20] focus:border-[#d92d20]"
                      : "border-[#e4e7ec] focus:border-[#101828]"
                  }`}
                />
                {errors.cargo && (
                  <p className="mt-1 text-[11px] text-[#d92d20]">
                    {errors.cargo}
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* 2. Preferencias de trabajo */}
        <section className="rounded-2xl border border-[#e4e7ec] bg-white p-6">
          <div className="flex items-start gap-3 border-b border-[#f2f4f7] pb-4">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#e4e7ec] bg-[#f9fafb] text-[#101828]">
              <Globe className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#101828]">
                Preferencias de trabajo
              </h2>
              <p className="mt-0.5 text-xs text-[#667085]">
                Contexto inicial de sesión y formato regional de visualización.
              </p>
            </div>
          </div>

          <div className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="pref-desarrollo"
                className="mb-1.5 block text-xs font-medium text-[#344054]"
              >
                Desarrollo predeterminado al iniciar sesión
              </label>
              <select
                id="pref-desarrollo"
                value={draft.desarrolloPredeterminado}
                onChange={(e) =>
                  updateDraft({
                    desarrolloPredeterminado: e.target.value as DesarrolloId,
                  })
                }
                className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828] focus:border-[#101828] focus:outline-none"
              >
                {desarrollos.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.nombre} · {d.ubicacion}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="pref-idioma"
                  className="mb-1.5 block text-xs font-medium text-[#344054]"
                >
                  Idioma
                </label>
                <select
                  id="pref-idioma"
                  value={draft.idioma}
                  onChange={(e) =>
                    updateDraft({
                      idioma: e.target.value as IdiomaPreferido,
                    })
                  }
                  className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828] focus:border-[#101828] focus:outline-none"
                >
                  <option value="Español (Argentina)">
                    Español (Argentina)
                  </option>
                  <option value="English (US)">English (US)</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="pref-formato"
                  className="mb-1.5 block text-xs font-medium text-[#344054]"
                >
                  Formato numérico
                </label>
                <select
                  id="pref-formato"
                  value={draft.formatoNumerico}
                  onChange={(e) =>
                    updateDraft({
                      formatoNumerico: e.target.value as FormatoNumerico,
                    })
                  }
                  className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828] tabular-nums focus:border-[#101828] focus:outline-none"
                >
                  <option value="$ 1.250.000">$ 1.250.000</option>
                  <option value="$ 1,250,000.00">$ 1,250,000.00</option>
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="pref-zona"
                className="mb-1.5 block text-xs font-medium text-[#344054]"
              >
                Zona horaria
              </label>
              <select
                id="pref-zona"
                value={draft.zonaHoraria}
                onChange={(e) =>
                  updateDraft({
                    zonaHoraria: e.target.value as ZonaHoraria,
                  })
                }
                className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828] focus:border-[#101828] focus:outline-none"
              >
                <option value="America/Argentina/Buenos_Aires">
                  America/Argentina/Buenos_Aires
                </option>
                <option value="America/Argentina/Cordoba">
                  America/Argentina/Cordoba
                </option>
                <option value="UTC">UTC</option>
              </select>
            </div>
          </div>
        </section>

        {/* 3. Seguridad y Sesión */}
        <section className="rounded-2xl border border-[#e4e7ec] bg-white p-6 lg:col-span-2">
          <div className="flex items-start gap-3 border-b border-[#f2f4f7] pb-4">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#e4e7ec] bg-[#f9fafb] text-[#101828]">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#101828]">
                Seguridad y Sesión
              </h2>
              <p className="mt-0.5 text-xs text-[#667085]">
                Protección de acceso y control de sesiones activas.
              </p>
            </div>
          </div>

          <div className="mt-4 divide-y divide-[#f2f4f7]">
            <div className="flex items-start justify-between gap-4 py-3.5 first:pt-0">
              <div className="min-w-0">
                <label
                  htmlFor="switch-2fa"
                  className="block cursor-pointer text-sm font-medium text-[#101828]"
                >
                  Verificación en dos pasos
                </label>
                <p className="mt-0.5 text-xs leading-relaxed text-[#667085]">
                  {draft.verificacionDosPasos
                    ? "Activa mediante código temporal al iniciar sesión desde un dispositivo nuevo."
                    : "Desactivada. Recomendamos mantenerla activa para cuentas con rol Administrador."}
                </p>
              </div>
              <button
                id="switch-2fa"
                type="button"
                role="switch"
                aria-checked={draft.verificacionDosPasos}
                onClick={() =>
                  updateDraft({
                    verificacionDosPasos: !draft.verificacionDosPasos,
                  })
                }
                className={`relative mt-0.5 inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#101828] ${
                  draft.verificacionDosPasos
                    ? "border-[#101828] bg-[#101828]"
                    : "border-[#d0d5dd] bg-[#eaecf0]"
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
                    draft.verificacionDosPasos
                      ? "translate-x-4"
                      : "translate-x-0.5"
                  }`}
                />
              </button>
            </div>

            <div className="flex flex-col gap-3 py-3.5 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-medium text-[#101828]">
                  Última sesión activa
                </p>
                <p className="mt-0.5 text-xs text-[#667085]">
                  Hoy · Neuquén, AR
                  {otrosDispositivosCerrados
                    ? " · Solo este dispositivo activo"
                    : ""}
                </p>
              </div>

              <button
                type="button"
                onClick={handleCerrarOtrasSesiones}
                className="inline-flex w-fit items-center rounded-lg border border-[#e4e7ec] bg-white px-3.5 py-2 text-xs font-medium text-[#344054] transition-colors hover:border-[#d0d5dd] hover:bg-[#f9fafb] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#101828]"
              >
                Cerrar otras sesiones
              </button>
            </div>
          </div>
        </section>
      </div>
    </form>
  );
}
