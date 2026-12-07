"use client";

import React from "react";
import { createPortal } from "react-dom";
import {
  ArrowLeft,
  CalendarClock,
  Check,
  ChevronDown,
  Info,
  Mail,
  Plus,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import { ActionButton } from "@/components/ui";

export interface AutomatizacionesConfig {
  envioReportes: {
    enabled: boolean;
    frecuencia: string;
    cuandoEnviar: string;
    horario: string;
  };
  recordatorioCobro: {
    enabled: boolean;
    plazo: string;
    reiteracion: string;
  };
  avisoPago: {
    enabled: boolean;
    canal: string;
  };
}

export const DEFAULT_AUTOMATIZACIONES_CONFIG: AutomatizacionesConfig = {
  envioReportes: {
    enabled: true,
    frecuencia: "Mensual",
    cuandoEnviar: "Último día del mes",
    horario: "09:00 hs",
  },
  recordatorioCobro: {
    enabled: true,
    plazo: "30 días",
    reiteracion: "Cada 7 días",
  },
  avisoPago: {
    enabled: false,
    canal: "Email y Portal Inversor",
  },
};

const FRECUENCIA_PRESETS = [
  "Mensual",
  "Quincenal",
  "Semanal",
  "Trimestral",
  "Al cerrar el mes",
];

const CUANDO_ENVIAR_BY_FRECUENCIA: Record<string, string[]> = {
  Mensual: [
    "Último día del mes",
    "1er día del mes",
    "Día 5 de cada mes",
    "Día 10 de cada mes",
    "Último día hábil",
  ],
  Quincenal: [
    "1 y 15 de cada mes",
    "15 y último día del mes",
    "Cada 14 días",
  ],
  Semanal: ["Lunes", "Viernes", "Domingo"],
  Trimestral: ["Último día del trimestre", "1er día del trimestre"],
};

const CUANDO_ENVIAR_FALLBACK = [
  "Al aprobar liquidación",
  "Último día del mes",
  "1er día del mes",
];

const ALL_CUANDO_ENVIAR_PRESETS = new Set<string>([
  ...Object.values(CUANDO_ENVIAR_BY_FRECUENCIA).flat(),
  ...CUANDO_ENVIAR_FALLBACK,
]);

const HORARIO_PRESETS = ["09:00 hs", "12:00 hs", "18:00 hs", "20:00 hs"];
const PLAZO_PRESETS = ["15 días", "30 días", "45 días", "60 días"];
const REITERACION_PRESETS = ["Cada 7 días", "Cada 15 días", "Única vez"];
const CANAL_PRESETS = [
  "Email y Portal Inversor",
  "Solo Email",
  "Solo Portal Inversor",
  "WhatsApp y Email",
];

type TemplateKey = "reporte" | "recordatorio" | "pago";
type TemplateMode = "preview" | "edit";

interface EmailTemplateContent {
  subject: string;
  body: string;
}

type EmailTemplatesMap = Record<TemplateKey, EmailTemplateContent>;

interface TemplateMeta {
  key: TemplateKey;
  tabLabel: string;
  from: string;
  to: string;
  ctaLabel: string;
  variables: string[];
}

const TEMPLATE_META: Record<TemplateKey, TemplateMeta> = {
  reporte: {
    key: "reporte",
    tabLabel: "Reporte inversores",
    from: "Sur Desarrollos <reportes@surdesarrollos.com.ar>",
    to: "Martín Gómez <martin.gomez@inversores.com>",
    ctaLabel: "Ver detalle en Portal Inversor",
    variables: [
      "{{inversor}}",
      "{{desarrollo}}",
      "{{periodo}}",
      "{{monto_neto}}",
      "{{frecuencia}}",
      "{{cuando_enviar}}",
      "{{horario}}",
    ],
  },
  recordatorio: {
    key: "recordatorio",
    tabLabel: "Recordatorio cobro",
    from: "Administración Sur Desarrollos <cobranzas@surdesarrollos.com.ar>",
    to: "Cuentas a Pagar · YPF / AESA <pagos@ypf-aesa.com.ar>",
    ctaLabel: "Descargar factura",
    variables: [
      "{{operadora}}",
      "{{desarrollo}}",
      "{{periodo}}",
      "{{monto_factura}}",
      "{{plazo}}",
      "{{reiteracion}}",
    ],
  },
  pago: {
    key: "pago",
    tabLabel: "Aviso de pago",
    from: "Tesorería Sur Desarrollos <tesoreria@surdesarrollos.com.ar>",
    to: "Martín Gómez <martin.gomez@inversores.com>",
    ctaLabel: "Ver comprobante",
    variables: [
      "{{inversor}}",
      "{{desarrollo}}",
      "{{periodo}}",
      "{{monto_neto}}",
      "{{codigo_txn}}",
      "{{canal}}",
    ],
  },
};

const TEMPLATE_TABS: TemplateKey[] = ["reporte", "recordatorio", "pago"];

const DEFAULT_EMAIL_TEMPLATES: EmailTemplatesMap = {
  reporte: {
    subject: "Resumen {{frecuencia}} · {{desarrollo}} ({{periodo}})",
    body: "Hola {{inversor}},\n\nYa se encuentra disponible el resumen {{frecuencia}} correspondiente a {{periodo}} para {{desarrollo}}.\n\nLa distribución neta liquidada de tu participación es de {{monto_neto}} (programación: {{cuando_enviar}}, {{horario}}).\n\nPodés consultar el desglose de ingresos, gastos y comprobantes desde el Portal Inversor.",
  },
  recordatorio: {
    subject:
      "Recordatorio de factura pendiente · {{desarrollo}} ({{periodo}})",
    body: "Estimado equipo de {{operadora}},\n\nLes recordamos que se encuentra pendiente de acreditación la factura correspondiente al período {{periodo}} del desarrollo {{desarrollo}}, por un total de {{monto_factura}}.\n\nEl plazo acordado de {{plazo}} se encuentra vencido. Este recordatorio se enviará con frecuencia {{reiteracion}} hasta registrar el pago.",
  },
  pago: {
    subject: "Pago acreditado · {{desarrollo}} ({{codigo_txn}})",
    body: "Hola {{inversor}},\n\nTe confirmamos que registramos la transferencia de tu liquidación de {{periodo}} en {{desarrollo}} por un importe neto de {{monto_neto}}.\n\nCódigo de transacción: {{codigo_txn}}.\nCanal de notificación: {{canal}}.",
  },
};

function renderTemplateText(
  text: string,
  vars: Record<string, string>,
): string {
  return text.replace(/\{\{(\w+)\}\}/g, (match, key: string) =>
    key in vars ? vars[key] : match,
  );
}

function getCuandoEnviarPresets(frecuencia: string): string[] {
  return CUANDO_ENVIAR_BY_FRECUENCIA[frecuencia] ?? CUANDO_ENVIAR_FALLBACK;
}

function mergeUniqueOptions(
  presets: string[],
  customs: string[],
  currentValue: string,
): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of [...presets, ...customs, currentValue]) {
    const trimmed = item.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(trimmed);
    }
  }
  return result;
}

interface InfoTooltipProps {
  text: string;
  label: string;
}

function InfoTooltip({ text, label }: InfoTooltipProps) {
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const [open, setOpen] = React.useState(false);
  const [pos, setPos] = React.useState<{
    top: number;
    left: number;
    placement: "top" | "bottom";
  } | null>(null);

  const updatePosition = React.useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const tooltipWidth = 240;
    const margin = 8;
    const spaceAbove = rect.top;
    const placement: "top" | "bottom" = spaceAbove > 76 ? "top" : "bottom";
    const centeredLeft = rect.left + rect.width / 2 - tooltipWidth / 2;
    const left = Math.max(
      margin,
      Math.min(centeredLeft, window.innerWidth - tooltipWidth - margin),
    );
    const top = placement === "top" ? rect.top - 8 : rect.bottom + 8;
    setPos({ top, left, placement });
  }, []);

  React.useEffect(() => {
    if (!open) return;
    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open, updatePosition]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={label}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        className="inline-flex items-center justify-center rounded-full p-0.5 text-[#98a2b3] transition-colors hover:text-[#475467] focus:text-[#475467] focus:outline-none"
      >
        <Info className="h-3.5 w-3.5" />
      </button>
      {open &&
        pos &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="tooltip"
            style={{
              top: pos.top,
              left: pos.left,
              transform:
                pos.placement === "top" ? "translateY(-100%)" : undefined,
            }}
            className="pointer-events-none fixed z-[80] max-w-[240px] rounded-lg border border-[#e4e7ec] bg-white px-2.5 py-1.5 text-[11px] leading-relaxed text-[#475467] shadow-theme-md"
          >
            {text}
          </div>,
          document.body,
        )}
    </>
  );
}

interface CreatableSearchSelectProps {
  id: string;
  label: string;
  value: string;
  options: string[];
  onChange: (nextValue: string) => void;
  onCreateOption: (newValue: string) => void;
}

function CreatableSearchSelect({
  id,
  label,
  value,
  options,
  onChange,
  onCreateOption,
}: CreatableSearchSelectProps) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const popoverRef = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [pos, setPos] = React.useState<{
    top: number;
    left: number;
    width: number;
    placement: "bottom" | "top";
  } | null>(null);

  const updatePosition = React.useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const estimatedHeight = 236;
    const margin = 8;
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const placement: "bottom" | "top" =
      spaceBelow < estimatedHeight && spaceAbove > spaceBelow
        ? "top"
        : "bottom";
    const width = Math.min(
      Math.max(rect.width, 188),
      window.innerWidth - margin * 2,
    );
    const left = Math.max(
      margin,
      Math.min(rect.left, window.innerWidth - width - margin),
    );
    const top = placement === "bottom" ? rect.bottom + 4 : rect.top - 4;
    setPos({ top, left, width, placement });
  }, []);

  React.useEffect(() => {
    if (!open) return;
    updatePosition();
    const frameId = requestAnimationFrame(() => {
      inputRef.current?.focus();
    });

    const handleMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, updatePosition]);

  const trimmedQuery = query.trim();
  const normalizedQuery = trimmedQuery.toLowerCase();

  const filteredOptions = React.useMemo(() => {
    if (!normalizedQuery) return options;
    return options.filter((opt) =>
      opt.toLowerCase().includes(normalizedQuery),
    );
  }, [options, normalizedQuery]);

  const exactMatch = React.useMemo(
    () => options.find((opt) => opt.toLowerCase() === normalizedQuery),
    [options, normalizedQuery],
  );

  const canCreate = trimmedQuery.length > 0 && !exactMatch;

  const handleSelect = (selected: string) => {
    onChange(selected);
    setOpen(false);
    setQuery("");
  };

  const handleCreate = () => {
    if (!canCreate) return;
    onCreateOption(trimmedQuery);
    onChange(trimmedQuery);
    setOpen(false);
    setQuery("");
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (exactMatch) {
        handleSelect(exactMatch);
      } else if (canCreate) {
        handleCreate();
      } else if (filteredOptions.length === 1) {
        handleSelect(filteredOptions[0]);
      }
    }
  };

  return (
    <div className="min-w-0">
      <label
        htmlFor={id}
        className="mb-1 block text-[11px] font-medium text-[#667085]"
      >
        {label}
      </label>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          setOpen((prev) => {
            if (prev) setQuery("");
            return !prev;
          });
        }}
        className="inline-flex w-full items-center justify-between gap-2 rounded-lg border border-[#d0d5dd] bg-white px-2.5 py-1.5 text-xs font-medium text-[#101828] transition-colors hover:border-[#98a2b3] focus:border-[#465fff] focus:outline-none"
      >
        <span className="truncate">{value}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-[#667085] transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open &&
        pos &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={popoverRef}
            style={{
              top: pos.top,
              left: pos.left,
              width: pos.width,
              transform:
                pos.placement === "top" ? "translateY(-100%)" : undefined,
            }}
            className="fixed z-[70] rounded-xl border border-[#e4e7ec] bg-white p-1.5 shadow-theme-lg"
          >
            <div className="relative mb-1">
              <Search className="pointer-events-none absolute top-1/2 left-2 h-3.5 w-3.5 -translate-y-1/2 text-[#98a2b3]" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleInputKeyDown}
                placeholder="Buscar o agregar..."
                className="w-full rounded-lg border border-[#e4e7ec] bg-[#f9fafb] py-1.5 pr-2 pl-7 text-xs text-[#101828] placeholder:text-[#98a2b3] focus:border-[#465fff] focus:bg-white focus:outline-none"
              />
            </div>

            <div role="listbox" className="max-h-44 overflow-y-auto py-0.5">
              {filteredOptions.map((option) => {
                const isSelected =
                  option.toLowerCase() === value.toLowerCase();
                return (
                  <button
                    key={option}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSelect(option)}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition-colors ${
                      isSelected
                        ? "bg-[#ecf3ff] font-medium text-[#101828]"
                        : "text-[#344054] hover:bg-[#f2f4f7]"
                    }`}
                  >
                    <span className="truncate">{option}</span>
                    {isSelected && (
                      <Check className="h-3.5 w-3.5 shrink-0 text-[#465fff]" />
                    )}
                  </button>
                );
              })}

              {filteredOptions.length === 0 && !canCreate && (
                <p className="px-2 py-2 text-center text-[11px] text-[#98a2b3]">
                  Sin coincidencias
                </p>
              )}

              {canCreate && (
                <button
                  type="button"
                  onClick={handleCreate}
                  className="mt-1 flex w-full items-center gap-1.5 rounded-lg border-t border-[#f2f4f7] px-2 py-1.5 text-left text-xs font-medium text-[#465fff] transition-colors hover:bg-[#ecf3ff]"
                >
                  <Plus className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                    Agregar &ldquo;{trimmedQuery}&rdquo;
                  </span>
                </button>
              )}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}

interface RuleSwitchProps {
  checked: boolean;
  label: string;
  onToggle: () => void;
}

function RuleSwitch({ checked, label, onToggle }: RuleSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onToggle}
      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
        checked ? "bg-[#465fff]" : "bg-[#d0d5dd]"
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
          checked ? "translate-x-4" : "translate-x-0.5"
        }`}
      />
    </button>
  );
}

interface CustomOptionsState {
  frecuencias: string[];
  cuandoEnviar: string[];
  horarios: string[];
  plazos: string[];
  reiteraciones: string[];
  canales: string[];
}

export interface AutomatizacionesModalProps {
  open: boolean;
  desarrolloNombre: string;
  config: AutomatizacionesConfig;
  onClose: () => void;
  onSave: (nextConfig: AutomatizacionesConfig) => void;
}

export function AutomatizacionesModal({
  open,
  desarrolloNombre,
  config,
  onClose,
  onSave,
}: AutomatizacionesModalProps) {
  const [customOptions, setCustomOptions] = React.useState<CustomOptionsState>({
    frecuencias: [],
    cuandoEnviar: [],
    horarios: [],
    plazos: [],
    reiteraciones: [],
    canales: [],
  });
  const [templates, setTemplates] = React.useState<EmailTemplatesMap>(
    DEFAULT_EMAIL_TEMPLATES,
  );

  const addCustomOption = React.useCallback(
    (key: keyof CustomOptionsState, value: string) => {
      setCustomOptions((prev) => ({
        ...prev,
        [key]: [...prev[key], value],
      }));
    },
    [],
  );

  if (!open) return null;

  return (
    <AutomatizacionesModalDialog
      desarrolloNombre={desarrolloNombre}
      initialConfig={config}
      initialTemplates={templates}
      customOptions={customOptions}
      onAddCustomOption={addCustomOption}
      onSaveTemplates={setTemplates}
      onClose={onClose}
      onSave={onSave}
    />
  );
}

interface AutomatizacionesModalDialogProps {
  desarrolloNombre: string;
  initialConfig: AutomatizacionesConfig;
  initialTemplates: EmailTemplatesMap;
  customOptions: CustomOptionsState;
  onAddCustomOption: (key: keyof CustomOptionsState, value: string) => void;
  onSaveTemplates: (nextTemplates: EmailTemplatesMap) => void;
  onClose: () => void;
  onSave: (nextConfig: AutomatizacionesConfig) => void;
}

function AutomatizacionesModalDialog({
  desarrolloNombre,
  initialConfig,
  initialTemplates,
  customOptions,
  onAddCustomOption,
  onSaveTemplates,
  onClose,
  onSave,
}: AutomatizacionesModalDialogProps) {
  const [draft, setDraft] =
    React.useState<AutomatizacionesConfig>(initialConfig);
  const [activeTemplate, setActiveTemplate] =
    React.useState<TemplateKey | null>(null);
  const [templateMode, setTemplateMode] =
    React.useState<TemplateMode>("preview");
  const [templateDraft, setTemplateDraft] =
    React.useState<EmailTemplatesMap>(initialTemplates);
  const bodyTextareaRef = React.useRef<HTMLTextAreaElement>(null);

  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) {
        if (activeTemplate !== null) {
          e.preventDefault();
          setActiveTemplate(null);
        } else {
          onClose();
        }
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [activeTemplate, onClose]);

  const frecuenciaOptions = React.useMemo(
    () =>
      mergeUniqueOptions(
        FRECUENCIA_PRESETS,
        customOptions.frecuencias,
        draft.envioReportes.frecuencia,
      ),
    [customOptions.frecuencias, draft.envioReportes.frecuencia],
  );

  const cuandoEnviarOptions = React.useMemo(
    () =>
      mergeUniqueOptions(
        getCuandoEnviarPresets(draft.envioReportes.frecuencia),
        customOptions.cuandoEnviar,
        draft.envioReportes.cuandoEnviar,
      ),
    [
      draft.envioReportes.frecuencia,
      draft.envioReportes.cuandoEnviar,
      customOptions.cuandoEnviar,
    ],
  );

  const horarioOptions = React.useMemo(
    () =>
      mergeUniqueOptions(
        HORARIO_PRESETS,
        customOptions.horarios,
        draft.envioReportes.horario,
      ),
    [customOptions.horarios, draft.envioReportes.horario],
  );

  const plazoOptions = React.useMemo(
    () =>
      mergeUniqueOptions(
        PLAZO_PRESETS,
        customOptions.plazos,
        draft.recordatorioCobro.plazo,
      ),
    [customOptions.plazos, draft.recordatorioCobro.plazo],
  );

  const reiteracionOptions = React.useMemo(
    () =>
      mergeUniqueOptions(
        REITERACION_PRESETS,
        customOptions.reiteraciones,
        draft.recordatorioCobro.reiteracion,
      ),
    [customOptions.reiteraciones, draft.recordatorioCobro.reiteracion],
  );

  const canalOptions = React.useMemo(
    () =>
      mergeUniqueOptions(
        CANAL_PRESETS,
        customOptions.canales,
        draft.avisoPago.canal,
      ),
    [customOptions.canales, draft.avisoPago.canal],
  );

  const activas =
    Number(draft.envioReportes.enabled) +
    Number(draft.recordatorioCobro.enabled) +
    Number(draft.avisoPago.enabled);

  const handleFrecuenciaChange = (nextFrecuencia: string) => {
    setDraft((prev) => {
      const nextPresets = getCuandoEnviarPresets(nextFrecuencia);
      const currentCuando = prev.envioReportes.cuandoEnviar;
      const shouldUpdateCuando =
        ALL_CUANDO_ENVIAR_PRESETS.has(currentCuando) &&
        !nextPresets.includes(currentCuando);

      return {
        ...prev,
        envioReportes: {
          ...prev.envioReportes,
          frecuencia: nextFrecuencia,
          cuandoEnviar: shouldUpdateCuando
            ? nextPresets[0]
            : currentCuando,
        },
      };
    });
  };

  const previewVariables = React.useMemo<Record<string, string>>(
    () => ({
      inversor: "Martín Gómez",
      desarrollo: desarrolloNombre,
      periodo: "Diciembre 2026",
      monto_neto: "$ 421.186",
      frecuencia: draft.envioReportes.frecuencia.toLowerCase(),
      cuando_enviar: draft.envioReportes.cuandoEnviar,
      horario: draft.envioReportes.horario,
      operadora: "YPF / AESA",
      monto_factura: "$ 4.850.000",
      plazo: draft.recordatorioCobro.plazo,
      reiteracion: draft.recordatorioCobro.reiteracion.toLowerCase(),
      codigo_txn: "TXN-12102",
      canal: draft.avisoPago.canal,
    }),
    [desarrolloNombre, draft],
  );

  const summaryRowsByTemplate = React.useMemo<
    Record<TemplateKey, Array<{ label: string; value: string }>>
  >(
    () => ({
      reporte: [
        { label: "Período", value: "Diciembre 2026" },
        { label: "Participación", value: "6,25% (1 unidad)" },
        { label: "Resultado neto", value: "$ 421.186" },
        {
          label: "Programación",
          value: `${draft.envioReportes.frecuencia} · ${draft.envioReportes.cuandoEnviar}`,
        },
      ],
      recordatorio: [
        { label: "Operadora", value: "YPF / AESA" },
        { label: "Comprobante", value: "FC A 0004-0001842" },
        { label: "Importe pendiente", value: "$ 4.850.000" },
        {
          label: "Regla activa",
          value: `Plazo ${draft.recordatorioCobro.plazo} · ${draft.recordatorioCobro.reiteracion}`,
        },
      ],
      pago: [
        { label: "Transacción", value: "TXN-12102" },
        { label: "Período", value: "Diciembre 2026" },
        { label: "Importe transferido", value: "$ 421.186" },
        { label: "Canal", value: draft.avisoPago.canal },
      ],
    }),
    [draft],
  );

  const openTemplate = (key: TemplateKey) => {
    setActiveTemplate(key);
    setTemplateMode("preview");
  };

  const handleTemplateFieldChange = (
    key: TemplateKey,
    field: keyof EmailTemplateContent,
    value: string,
  ) => {
    setTemplateDraft((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        [field]: value,
      },
    }));
  };

  const handleInsertVariable = (variable: string) => {
    if (!activeTemplate) return;
    const textarea = bodyTextareaRef.current;
    const currentBody = templateDraft[activeTemplate].body;

    if (!textarea) {
      const separator =
        currentBody.length > 0 && !/\s$/.test(currentBody) ? " " : "";
      handleTemplateFieldChange(
        activeTemplate,
        "body",
        `${currentBody}${separator}${variable}`,
      );
      return;
    }

    const start = textarea.selectionStart ?? currentBody.length;
    const end = textarea.selectionEnd ?? currentBody.length;
    const nextBody =
      currentBody.slice(0, start) + variable + currentBody.slice(end);
    handleTemplateFieldChange(activeTemplate, "body", nextBody);

    const nextCaret = start + variable.length;
    requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(nextCaret, nextCaret);
    });
  };

  const handleRestoreTemplate = () => {
    if (!activeTemplate) return;
    setTemplateDraft((prev) => ({
      ...prev,
      [activeTemplate]: { ...DEFAULT_EMAIL_TEMPLATES[activeTemplate] },
    }));
  };

  const isTemplateDirty = React.useMemo(
    () =>
      TEMPLATE_TABS.some(
        (key) =>
          templateDraft[key].subject !== initialTemplates[key].subject ||
          templateDraft[key].body !== initialTemplates[key].body,
      ),
    [templateDraft, initialTemplates],
  );

  const isCurrentTemplateDefault = activeTemplate
    ? templateDraft[activeTemplate].subject ===
        DEFAULT_EMAIL_TEMPLATES[activeTemplate].subject &&
      templateDraft[activeTemplate].body ===
        DEFAULT_EMAIL_TEMPLATES[activeTemplate].body
    : true;

  const handleSaveTemplatesAndBack = () => {
    onSaveTemplates(templateDraft);
    setActiveTemplate(null);
  };

  const handleSaveAll = () => {
    onSaveTemplates(templateDraft);
    onSave(draft);
  };

  const activeMeta = activeTemplate ? TEMPLATE_META[activeTemplate] : null;
  const activeContent = activeTemplate ? templateDraft[activeTemplate] : null;
  const renderedSubject = activeContent
    ? renderTemplateText(activeContent.subject, previewVariables)
    : "";
  const renderedBody = activeContent
    ? renderTemplateText(activeContent.body, previewVariables)
    : "";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#101828]/50 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="automatizaciones-modal-title"
        className={`w-full rounded-2xl border border-[#e4e7ec] bg-white shadow-theme-lg transition-[max-width] duration-150 ${
          activeTemplate ? "max-w-[560px]" : "max-w-[540px]"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {activeTemplate && activeMeta && activeContent ? (
          <>
            {/* Cabecera vista Plantilla */}
            <div className="flex items-center justify-between border-b border-[#eaecf0] px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setActiveTemplate(null)}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-[#475467] transition-colors hover:bg-[#f2f4f7] hover:text-[#101828]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Volver</span>
                </button>
                <span className="h-4 w-px bg-[#eaecf0]" aria-hidden="true" />
                <h2
                  id="automatizaciones-modal-title"
                  className="font-heading text-sm font-medium text-[#101828]"
                >
                  Plantilla de email
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-1.5 text-[#667085] transition-colors hover:bg-[#f2f4f7] hover:text-[#101828]"
                aria-label="Cerrar modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Barra de tabs y segmented control */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#eaecf0] bg-[#fcfcfd] px-5 py-2.5">
              <div
                role="tablist"
                aria-label="Plantillas de automatización"
                className="flex flex-wrap items-center gap-1"
              >
                {TEMPLATE_TABS.map((key) => {
                  const isActive = activeTemplate === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setActiveTemplate(key)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                        isActive
                          ? "bg-[#101828] text-white"
                          : "text-[#475467] hover:bg-[#f2f4f7] hover:text-[#101828]"
                      }`}
                    >
                      {TEMPLATE_META[key].tabLabel}
                    </button>
                  );
                })}
              </div>

              <div className="inline-flex rounded-lg border border-[#e4e7ec] bg-white p-0.5">
                <button
                  type="button"
                  aria-pressed={templateMode === "preview"}
                  onClick={() => setTemplateMode("preview")}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    templateMode === "preview"
                      ? "bg-[#f2f4f7] text-[#101828]"
                      : "text-[#667085] hover:text-[#101828]"
                  }`}
                >
                  Vista previa
                </button>
                <button
                  type="button"
                  aria-pressed={templateMode === "edit"}
                  onClick={() => setTemplateMode("edit")}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    templateMode === "edit"
                      ? "bg-[#f2f4f7] text-[#101828]"
                      : "text-[#667085] hover:text-[#101828]"
                  }`}
                >
                  Editar
                </button>
              </div>
            </div>

            {/* Contenido vista Plantilla */}
            <div className="max-h-[65vh] overflow-y-auto px-5 py-4">
              {templateMode === "preview" ? (
                <div className="overflow-hidden rounded-xl border border-[#e4e7ec] bg-white">
                  <div className="space-y-1 border-b border-[#eaecf0] bg-[#f9fafb] px-4 py-2.5 text-xs">
                    <div className="flex gap-2">
                      <span className="w-12 shrink-0 text-[#667085]">De</span>
                      <span className="truncate text-[#344054]">
                        {activeMeta.from}
                      </span>
                    </div>
                    <div className="flex gap-2">
                      <span className="w-12 shrink-0 text-[#667085]">Para</span>
                      <span className="truncate text-[#344054]">
                        {activeMeta.to}
                      </span>
                    </div>
                    <div className="flex gap-2">
                      <span className="w-12 shrink-0 text-[#667085]">
                        Asunto
                      </span>
                      <span className="font-medium text-[#101828]">
                        {renderedSubject}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-4 px-4 py-4">
                    <div className="whitespace-pre-line text-xs leading-relaxed text-[#344054]">
                      {renderedBody}
                    </div>

                    <div className="rounded-lg border border-[#eaecf0] bg-[#fcfcfd] px-3.5 py-2.5">
                      <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                        {summaryRowsByTemplate[activeTemplate].map((row) => (
                          <div key={row.label} className="min-w-0">
                            <p className="text-[11px] text-[#667085]">
                              {row.label}
                            </p>
                            <p className="truncate text-xs font-medium text-[#101828] tabular-nums">
                              {row.value}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="pt-0.5">
                      <span className="inline-flex select-none items-center rounded-lg border border-[#101828] bg-[#101828] px-3 py-1.5 text-xs font-medium text-white">
                        {activeMeta.ctaLabel}
                      </span>
                    </div>

                    <p className="border-t border-[#f2f4f7] pt-3 text-[11px] text-[#98a2b3]">
                      Sur Desarrollos · {desarrolloNombre}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-3.5">
                  <div>
                    <label
                      htmlFor="template-subject-input"
                      className="mb-1 block text-[11px] font-medium text-[#667085]"
                    >
                      Asunto
                    </label>
                    <input
                      id="template-subject-input"
                      type="text"
                      value={activeContent.subject}
                      onChange={(e) =>
                        handleTemplateFieldChange(
                          activeTemplate,
                          "subject",
                          e.target.value,
                        )
                      }
                      className="w-full rounded-lg border border-[#d0d5dd] bg-white px-3 py-2 text-xs text-[#101828] placeholder:text-[#98a2b3] focus:border-[#465fff] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="template-body-textarea"
                      className="mb-1 block text-[11px] font-medium text-[#667085]"
                    >
                      Cuerpo
                    </label>
                    <textarea
                      ref={bodyTextareaRef}
                      id="template-body-textarea"
                      rows={7}
                      value={activeContent.body}
                      onChange={(e) =>
                        handleTemplateFieldChange(
                          activeTemplate,
                          "body",
                          e.target.value,
                        )
                      }
                      className="w-full resize-y rounded-lg border border-[#d0d5dd] bg-white px-3 py-2 text-xs leading-relaxed text-[#101828] placeholder:text-[#98a2b3] focus:border-[#465fff] focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-wrap items-start justify-between gap-2 pt-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {activeMeta.variables.map((variable) => (
                        <button
                          key={variable}
                          type="button"
                          onClick={() => handleInsertVariable(variable)}
                          className="rounded-md border border-[#e4e7ec] bg-[#f9fafb] px-2 py-0.5 font-mono text-[11px] text-[#475467] transition-colors hover:border-[#d0d5dd] hover:bg-[#f2f4f7] hover:text-[#101828]"
                        >
                          {variable}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      disabled={isCurrentTemplateDefault}
                      onClick={handleRestoreTemplate}
                      className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium text-[#667085] transition-colors hover:bg-[#f2f4f7] hover:text-[#101828] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Restaurar</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Pie vista Plantilla */}
            <div className="flex items-center justify-between border-t border-[#eaecf0] px-5 py-3.5">
              <ActionButton
                variant="outline"
                size="sm"
                onClick={() => setActiveTemplate(null)}
              >
                Volver a reglas
              </ActionButton>
              <ActionButton
                variant="primary"
                size="sm"
                onClick={handleSaveTemplatesAndBack}
              >
                {isTemplateDirty ? "Guardar plantilla" : "Listo"}
              </ActionButton>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center justify-between border-b border-[#eaecf0] px-5 py-4">
              <div>
                <h2
                  id="automatizaciones-modal-title"
                  className="font-heading text-base font-medium text-[#101828]"
                >
                  Automatizaciones del Pool
                </h2>
                <p className="text-xs text-[#667085]">{desarrolloNombre}</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-1.5 text-[#667085] transition-colors hover:bg-[#f2f4f7] hover:text-[#101828]"
                aria-label="Cerrar modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="divide-y divide-[#eaecf0] px-5">
              {/* Regla 1: Envío de reportes a inversores */}
              <div className="py-4">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-1.5">
                    <p className="text-sm font-medium text-[#101828]">
                      Envío de reportes a inversores
                    </p>
                    <InfoTooltip
                      label="Información sobre envío de reportes a inversores"
                      text="Prepara y envía el resumen del período a los inversores según la frecuencia y fecha programadas."
                    />
                  </div>
                  <RuleSwitch
                    checked={draft.envioReportes.enabled}
                    label="Activar envío de reportes a inversores"
                    onToggle={() =>
                      setDraft((prev) => ({
                        ...prev,
                        envioReportes: {
                          ...prev.envioReportes,
                          enabled: !prev.envioReportes.enabled,
                        },
                      }))
                    }
                  />
                </div>

                <div
                  className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                    draft.envioReportes.enabled
                      ? "grid-rows-[1fr] opacity-100"
                      : "grid-rows-[0fr] opacity-0"
                  }`}
                >
                  <div className="overflow-hidden">
                    <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                      <CreatableSearchSelect
                        id="auto-reporte-frecuencia"
                        label="Frecuencia"
                        value={draft.envioReportes.frecuencia}
                        options={frecuenciaOptions}
                        onChange={handleFrecuenciaChange}
                        onCreateOption={(val) =>
                          onAddCustomOption("frecuencias", val)
                        }
                      />
                      <CreatableSearchSelect
                        id="auto-reporte-cuando"
                        label="Cuándo enviar"
                        value={draft.envioReportes.cuandoEnviar}
                        options={cuandoEnviarOptions}
                        onChange={(val) =>
                          setDraft((prev) => ({
                            ...prev,
                            envioReportes: {
                              ...prev.envioReportes,
                              cuandoEnviar: val,
                            },
                          }))
                        }
                        onCreateOption={(val) =>
                          onAddCustomOption("cuandoEnviar", val)
                        }
                      />
                      <CreatableSearchSelect
                        id="auto-reporte-horario"
                        label="Horario"
                        value={draft.envioReportes.horario}
                        options={horarioOptions}
                        onChange={(val) =>
                          setDraft((prev) => ({
                            ...prev,
                            envioReportes: {
                              ...prev.envioReportes,
                              horario: val,
                            },
                          }))
                        }
                        onCreateOption={(val) =>
                          onAddCustomOption("horarios", val)
                        }
                      />
                    </div>
                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-1.5 text-[11px] text-[#667085]">
                        <CalendarClock className="h-3.5 w-3.5 shrink-0 text-[#98a2b3]" />
                        <span className="truncate">
                          Programación: {draft.envioReportes.frecuencia} ·{" "}
                          {draft.envioReportes.cuandoEnviar} ·{" "}
                          {draft.envioReportes.horario}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => openTemplate("reporte")}
                        className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-[#465fff] transition-colors hover:text-[#3641f5]"
                      >
                        <Mail className="h-3.5 w-3.5" />
                        <span>Ver plantilla</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Regla 2: Recordatorio de cobro a operadoras */}
              <div className="py-4">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-1.5">
                    <p className="text-sm font-medium text-[#101828]">
                      Recordatorio de cobro a operadoras
                    </p>
                    <InfoTooltip
                      label="Información sobre recordatorio de cobro a operadoras"
                      text="Envía un recordatorio automático por facturas corporativas pendientes una vez vencido el plazo."
                    />
                  </div>
                  <RuleSwitch
                    checked={draft.recordatorioCobro.enabled}
                    label="Activar recordatorio de cobro a operadoras"
                    onToggle={() =>
                      setDraft((prev) => ({
                        ...prev,
                        recordatorioCobro: {
                          ...prev.recordatorioCobro,
                          enabled: !prev.recordatorioCobro.enabled,
                        },
                      }))
                    }
                  />
                </div>

                <div
                  className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                    draft.recordatorioCobro.enabled
                      ? "grid-rows-[1fr] opacity-100"
                      : "grid-rows-[0fr] opacity-0"
                  }`}
                >
                  <div className="overflow-hidden">
                    <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <CreatableSearchSelect
                        id="auto-cobro-plazo"
                        label="Plazo"
                        value={draft.recordatorioCobro.plazo}
                        options={plazoOptions}
                        onChange={(val) =>
                          setDraft((prev) => ({
                            ...prev,
                            recordatorioCobro: {
                              ...prev.recordatorioCobro,
                              plazo: val,
                            },
                          }))
                        }
                        onCreateOption={(val) =>
                          onAddCustomOption("plazos", val)
                        }
                      />
                      <CreatableSearchSelect
                        id="auto-cobro-reiteracion"
                        label="Reiteración"
                        value={draft.recordatorioCobro.reiteracion}
                        options={reiteracionOptions}
                        onChange={(val) =>
                          setDraft((prev) => ({
                            ...prev,
                            recordatorioCobro: {
                              ...prev.recordatorioCobro,
                              reiteracion: val,
                            },
                          }))
                        }
                        onCreateOption={(val) =>
                          onAddCustomOption("reiteraciones", val)
                        }
                      />
                    </div>
                    <div className="mt-2.5 flex items-center justify-end">
                      <button
                        type="button"
                        onClick={() => openTemplate("recordatorio")}
                        className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-[#465fff] transition-colors hover:text-[#3641f5]"
                      >
                        <Mail className="h-3.5 w-3.5" />
                        <span>Ver plantilla</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Regla 3: Aviso al inversor al registrar pago */}
              <div className="py-4">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-1.5">
                    <p className="text-sm font-medium text-[#101828]">
                      Aviso al inversor al registrar pago
                    </p>
                    <InfoTooltip
                      label="Información sobre aviso al inversor al registrar pago"
                      text="Comparte el código de transacción y comprobante apenas se marca la transferencia como Pagado."
                    />
                  </div>
                  <RuleSwitch
                    checked={draft.avisoPago.enabled}
                    label="Activar aviso al inversor al registrar pago"
                    onToggle={() =>
                      setDraft((prev) => ({
                        ...prev,
                        avisoPago: {
                          ...prev.avisoPago,
                          enabled: !prev.avisoPago.enabled,
                        },
                      }))
                    }
                  />
                </div>

                <div
                  className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                    draft.avisoPago.enabled
                      ? "grid-rows-[1fr] opacity-100"
                      : "grid-rows-[0fr] opacity-0"
                  }`}
                >
                  <div className="overflow-hidden">
                    <div className="mt-3 max-w-xs">
                      <CreatableSearchSelect
                        id="auto-aviso-canal"
                        label="Canal"
                        value={draft.avisoPago.canal}
                        options={canalOptions}
                        onChange={(val) =>
                          setDraft((prev) => ({
                            ...prev,
                            avisoPago: {
                              ...prev.avisoPago,
                              canal: val,
                            },
                          }))
                        }
                        onCreateOption={(val) =>
                          onAddCustomOption("canales", val)
                        }
                      />
                    </div>
                    <div className="mt-2.5 flex items-center justify-end">
                      <button
                        type="button"
                        onClick={() => openTemplate("pago")}
                        className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-[#465fff] transition-colors hover:text-[#3641f5]"
                      >
                        <Mail className="h-3.5 w-3.5" />
                        <span>Ver plantilla</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-[#eaecf0] px-5 py-3.5">
              <span className="text-xs text-[#667085]">
                {activas} de 3 reglas activas
              </span>
              <div className="flex items-center gap-2">
                <ActionButton variant="outline" size="sm" onClick={onClose}>
                  Cancelar
                </ActionButton>
                <ActionButton
                  variant="primary"
                  size="sm"
                  onClick={handleSaveAll}
                >
                  Guardar
                </ActionButton>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
