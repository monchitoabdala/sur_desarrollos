"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Ban,
  Check,
  CheckCircle2,
  ChevronDown,
  Eye,
  Mail,
  Pencil,
  ShieldCheck,
  Trash2,
  UserCog,
  UserPlus,
  X,
} from "lucide-react";
import { useSurData } from "@/context/SurDataContext";
import { EstadoUsuario, RolUsuario, UsuarioSistema } from "@/data/sur-mock";
import {
  DataTable,
  DataTableColumn,
  FilterBar,
  FloatingToast,
  PendingChangesPopup,
  RowActionItem,
  RowActionsMenu,
  StatusBadge,
  StatusVariant,
  ToolbarActionItem,
} from "@/components/ui";

const DRAFT_USUARIO_ID = "__draft_usuario__";

interface InlineSelectOption<T extends string> {
  value: T;
  label: string;
  description?: string;
  dotClassName?: string;
}

const ROL_OPTIONS: InlineSelectOption<RolUsuario>[] = [
  {
    value: "Administrador",
    label: "Administrador",
    description: "Control total",
    dotClassName: "bg-[#465fff]",
  },
  {
    value: "Operador",
    label: "Operador",
    description: "Carga y cierre",
    dotClassName: "bg-[#0ba5ec]",
  },
  {
    value: "Inversor",
    label: "Inversor",
    description: "Solo Portal",
    dotClassName: "bg-[#12b76a]",
  },
];

const ESTADO_OPTIONS: InlineSelectOption<EstadoUsuario>[] = [
  {
    value: "Activo",
    label: "Activo",
    dotClassName: "bg-[#12b76a]",
  },
  {
    value: "Pendiente",
    label: "Pendiente",
    dotClassName: "bg-[#f79009]",
  },
  {
    value: "Inactivo",
    label: "Inactivo",
    dotClassName: "bg-[#98a2b3]",
  },
];

interface InlineSelectMenuProps<T extends string> {
  value: T;
  options: InlineSelectOption<T>[];
  onChange: (value: T) => void;
  ariaLabel: string;
  variant?: "subtle" | "bordered";
}

interface SelectMenuPosition {
  top: number;
  left: number;
  openUpward: boolean;
}

const SELECT_MENU_MIN_WIDTH = 200;
const SELECT_MENU_GAP = 6;

function InlineSelectMenu<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
  variant = "subtle",
}: InlineSelectMenuProps<T>) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<SelectMenuPosition>({
    top: 0,
    left: 0,
    openUpward: false,
  });

  const selectedOption =
    options.find((opt) => opt.value === value) ?? options[0];

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger || typeof window === "undefined") return;

    const rect = trigger.getBoundingClientRect();
    const hasDescriptions = options.some((opt) => Boolean(opt.description));
    const itemHeight = hasDescriptions ? 46 : 34;
    const estimatedHeight = Math.max(48, options.length * itemHeight + 12);
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward =
      spaceBelow < estimatedHeight + SELECT_MENU_GAP &&
      rect.top > estimatedHeight;

    const top = openUpward
      ? rect.top - SELECT_MENU_GAP
      : rect.bottom + SELECT_MENU_GAP;
    const maxLeft = Math.max(
      8,
      window.innerWidth - SELECT_MENU_MIN_WIDTH - 8,
    );
    const left = Math.min(Math.max(8, rect.left), maxLeft);

    setPosition({ top, left, openUpward });
  }, [options]);

  const toggleMenu = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (open) {
      setOpen(false);
      return;
    }
    updatePosition();
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;

    const handleMouseDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    const handleScrollOrResize = () => {
      setOpen(false);
    };

    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", handleScrollOrResize, true);
    window.addEventListener("resize", handleScrollOrResize);

    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", handleScrollOrResize, true);
      window.removeEventListener("resize", handleScrollOrResize);
    };
  }, [open]);

  const triggerClassName =
    variant === "bordered"
      ? "inline-flex items-center justify-between gap-2 rounded-lg border border-[#d0d5dd] bg-white px-2.5 py-1 text-xs font-medium text-[#101828] shadow-xs transition-colors hover:border-[#98a2b3] hover:bg-[#f9fafb] focus:outline-none focus:ring-2 focus:ring-[#465fff]/20"
      : "inline-flex items-center gap-1.5 rounded-lg border border-transparent px-2 py-1 text-sm font-medium text-[#344054] transition-colors hover:border-[#e4e7ec] hover:bg-[#f9fafb] focus:border-[#d0d5dd] focus:outline-none";

  return (
    <div className="relative inline-flex" onClick={(e) => e.stopPropagation()}>
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={toggleMenu}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            e.stopPropagation();
            if (open) {
              setOpen(false);
            } else {
              updatePosition();
              setOpen(true);
            }
          }
        }}
        className={triggerClassName}
      >
        <span className="inline-flex items-center gap-1.5">
          {selectedOption?.dotClassName && (
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${selectedOption.dotClassName}`}
            />
          )}
          <span>{selectedOption?.label ?? value}</span>
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-[#667085] transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            aria-label={ariaLabel}
            onClick={(e) => e.stopPropagation()}
            style={{
              top: position.top,
              left: position.left,
              transform: position.openUpward ? "translateY(-100%)" : undefined,
            }}
            className="fixed z-50 min-w-[200px] rounded-xl border border-[#e4e7ec] bg-white p-1.5 shadow-theme-lg"
          >
            {options.map((option) => {
              const isSelected = option.value === value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpen(false);
                    if (option.value !== value) {
                      onChange(option.value);
                    }
                  }}
                  className={`flex w-full items-center justify-between gap-2.5 rounded-lg px-2.5 py-1.5 text-left transition-colors ${
                    isSelected
                      ? "bg-[#ecf3ff] text-[#1d2939]"
                      : "text-[#344054] hover:bg-[#f9fafb]"
                  }`}
                >
                  <span className="flex min-w-0 items-start gap-2">
                    {option.dotClassName && (
                      <span
                        className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${option.dotClassName}`}
                      />
                    )}
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate text-xs font-medium">
                        {option.label}
                      </span>
                      {option.description && (
                        <span className="truncate text-[11px] text-[#667085]">
                          {option.description}
                        </span>
                      )}
                    </span>
                  </span>
                  {isSelected && (
                    <Check className="h-3.5 w-3.5 shrink-0 text-[#465fff]" />
                  )}
                </button>
              );
            })}
          </div>,
          document.body,
        )}
    </div>
  );
}

function getEstadoVariant(estado: EstadoUsuario): StatusVariant {
  if (estado === "Activo") return "success";
  if (estado === "Pendiente") return "warning";
  return "neutral";
}

function defaultAlcanceForRol(rol: RolUsuario): string {
  return rol === "Administrador" ? "Todos los desarrollos" : "RDLS 1";
}

export default function RolesPage() {
  const {
    usuarios,
    agregarUsuario,
    actualizarUsuario,
    cambiarEstadoUsuario,
    eliminarUsuario,
  } = useSurData();

  const [activeTab, setActiveTab] = useState<string>("todos");
  const [searchValue, setSearchValue] = useState<string>("");
  const [estadoFilter, setEstadoFilter] = useState<string>("all");

  const [isAddingInline, setIsAddingInline] = useState<boolean>(false);
  const [editingUsuarioId, setEditingUsuarioId] = useState<string | null>(null);

  const [formNombre, setFormNombre] = useState<string>("");
  const [formEmail, setFormEmail] = useState<string>("");
  const [formRol, setFormRol] = useState<RolUsuario>("Operador");
  const [formAlcance, setFormAlcance] = useState<string>("RDLS 1");
  const [formEstado, setFormEstado] = useState<EstadoUsuario>("Pendiente");

  const [formError, setFormError] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMsg(null);
    }, 3200);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const roleCounts = useMemo(() => {
    let admin = 0;
    let operador = 0;
    let inversor = 0;
    for (const u of usuarios) {
      if (u.rol === "Administrador") admin += 1;
      else if (u.rol === "Operador") operador += 1;
      else if (u.rol === "Inversor") inversor += 1;
    }
    return {
      todos: usuarios.length,
      Administrador: admin,
      Operador: operador,
      Inversor: inversor,
    };
  }, [usuarios]);

  const filteredUsuarios = useMemo(() => {
    const q = searchValue.trim().toLowerCase();
    return usuarios.filter((u) => {
      if (activeTab !== "todos" && u.rol !== activeTab) return false;
      if (estadoFilter !== "all" && u.estado !== estadoFilter) return false;
      if (q) {
        const matchNombre = u.nombre.toLowerCase().includes(q);
        const matchEmail = u.email.toLowerCase().includes(q);
        const matchAlcance = u.alcance.toLowerCase().includes(q);
        if (!matchNombre && !matchEmail && !matchAlcance) return false;
      }
      return true;
    });
  }, [usuarios, activeTab, estadoFilter, searchValue]);

  const tableData = useMemo<UsuarioSistema[]>(() => {
    if (!isAddingInline) return filteredUsuarios;
    const draftRow: UsuarioSistema = {
      id: DRAFT_USUARIO_ID,
      nombre: formNombre,
      email: formEmail,
      rol: formRol,
      alcance: formAlcance,
      estado: formEstado,
      ultimoAcceso: "Recien creado",
    };
    return [draftRow, ...filteredUsuarios];
  }, [
    isAddingInline,
    filteredUsuarios,
    formNombre,
    formEmail,
    formRol,
    formAlcance,
    formEstado,
  ]);

  const openNuevoUsuarioInline = () => {
    const initialRol: RolUsuario =
      activeTab === "Administrador" ||
      activeTab === "Operador" ||
      activeTab === "Inversor"
        ? activeTab
        : "Operador";
    setEditingUsuarioId(null);
    setFormNombre("");
    setFormEmail("");
    setFormRol(initialRol);
    setFormAlcance(defaultAlcanceForRol(initialRol));
    setFormEstado("Pendiente");
    setFormError(null);
    setIsAddingInline(true);
  };

  const startEditUsuario = (row: UsuarioSistema) => {
    setIsAddingInline(false);
    setEditingUsuarioId(row.id);
    setFormNombre(row.nombre);
    setFormEmail(row.email);
    setFormRol(row.rol);
    setFormAlcance(row.alcance);
    setFormEstado(row.estado);
    setFormError(null);
  };

  const cancelInline = () => {
    setIsAddingInline(false);
    setEditingUsuarioId(null);
    setFormError(null);
  };

  const handleFormRolChange = (nextRol: RolUsuario) => {
    setFormRol(nextRol);
    if (
      nextRol === "Administrador" &&
      (!formAlcance.trim() || formAlcance.trim() === "RDLS 1")
    ) {
      setFormAlcance("Todos los desarrollos");
    } else if (
      nextRol !== "Administrador" &&
      formAlcance.trim() === "Todos los desarrollos"
    ) {
      setFormAlcance("RDLS 1");
    }
    if (formError) setFormError(null);
  };

  const handleSaveInline = () => {
    const nombreClean = formNombre.trim();
    const emailClean = formEmail.trim();
    const alcanceClean = formAlcance.trim();

    if (!nombreClean || !emailClean || !alcanceClean) {
      setFormError("Completa nombre, email y alcance para guardar.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailClean)) {
      setFormError("Ingresa un correo electronico valido.");
      return;
    }

    if (editingUsuarioId) {
      actualizarUsuario(editingUsuarioId, {
        nombre: nombreClean,
        email: emailClean,
        rol: formRol,
        alcance: alcanceClean,
        estado: formEstado,
      });
      setEditingUsuarioId(null);
      setFormError(null);
      showToast(`Usuario ${nombreClean} actualizado.`);
      return;
    }

    const creado = agregarUsuario({
      nombre: nombreClean,
      email: emailClean,
      rol: formRol,
      alcance: alcanceClean,
      estado: formEstado,
    });
    setIsAddingInline(false);
    setFormError(null);
    showToast(`Usuario ${creado.nombre} creado (${creado.rol}).`);
  };

  const toolbarActions: ToolbarActionItem[] = [
    {
      label: "Nuevo usuario",
      icon: <UserPlus className="h-3.5 w-3.5" />,
      variant: "primary",
      onClick: openNuevoUsuarioInline,
    },
  ];

  const columns: DataTableColumn<UsuarioSistema>[] = [
    {
      key: "usuario",
      header: "Usuario",
      sortValue: (row) => row.nombre,
      render: (row) => {
        const isInlineEditingRow =
          row.id === DRAFT_USUARIO_ID || row.id === editingUsuarioId;
        if (isInlineEditingRow) {
          return (
            <div className="space-y-0.5">
              <input
                type="text"
                autoFocus
                value={formNombre}
                onChange={(e) => {
                  setFormNombre(e.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder="Nombre y apellido"
                aria-label="Nombre y apellido"
                className="w-full border-0 bg-transparent p-0 text-sm font-medium text-[#101828] placeholder:text-[#98a2b3] outline-none focus:outline-none focus:ring-0"
              />
              <input
                type="email"
                value={formEmail}
                onChange={(e) => {
                  setFormEmail(e.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder="correo@dominio.com"
                aria-label="Email"
                className="w-full border-0 bg-transparent p-0 text-xs text-[#667085] placeholder:text-[#98a2b3] outline-none focus:outline-none focus:ring-0"
              />
            </div>
          );
        }
        return (
          <div>
            <p className="font-medium text-[#101828]">{row.nombre}</p>
            <p className="text-xs text-[#667085]">{row.email}</p>
          </div>
        );
      },
    },
    {
      key: "rol",
      header: "Rol",
      sortValue: (row) => row.rol,
      render: (row) => {
        const isInlineEditingRow =
          row.id === DRAFT_USUARIO_ID || row.id === editingUsuarioId;
        if (isInlineEditingRow) {
          return (
            <InlineSelectMenu
              value={formRol}
              options={ROL_OPTIONS}
              onChange={(nextRol) => handleFormRolChange(nextRol)}
              ariaLabel="Rol del usuario"
              variant="bordered"
            />
          );
        }
        return (
          <InlineSelectMenu
            value={row.rol}
            options={ROL_OPTIONS}
            onChange={(nextRol) => {
              actualizarUsuario(row.id, { rol: nextRol });
              showToast(`Rol de ${row.nombre} actualizado a ${nextRol}.`);
            }}
            ariaLabel={`Rol de ${row.nombre}`}
            variant="subtle"
          />
        );
      },
    },
    {
      key: "alcance",
      header: "Alcance",
      sortValue: (row) => row.alcance,
      render: (row) => {
        const isInlineEditingRow =
          row.id === DRAFT_USUARIO_ID || row.id === editingUsuarioId;
        if (isInlineEditingRow) {
          return (
            <input
              type="text"
              value={formAlcance}
              onChange={(e) => {
                setFormAlcance(e.target.value);
                if (formError) setFormError(null);
              }}
              placeholder={defaultAlcanceForRol(formRol)}
              aria-label="Alcance"
              className="w-full border-0 bg-transparent p-0 text-sm text-[#101828] placeholder:text-[#98a2b3] outline-none focus:outline-none focus:ring-0"
            />
          );
        }
        return <span className="text-sm text-[#344054]">{row.alcance}</span>;
      },
    },
    {
      key: "estado",
      header: "Estado",
      sortValue: (row) => row.estado,
      render: (row) => {
        const isInlineEditingRow =
          row.id === DRAFT_USUARIO_ID || row.id === editingUsuarioId;
        if (isInlineEditingRow) {
          return (
            <InlineSelectMenu
              value={formEstado}
              options={ESTADO_OPTIONS}
              onChange={(nextEstado) => {
                setFormEstado(nextEstado);
                if (formError) setFormError(null);
              }}
              ariaLabel="Estado del usuario"
              variant="bordered"
            />
          );
        }
        return (
          <StatusBadge
            status={row.estado}
            variant={getEstadoVariant(row.estado)}
          />
        );
      },
    },
    {
      key: "ultimoAcceso",
      header: "Ultimo acceso",
      sortValue: (row) => row.ultimoAcceso,
      render: (row) => (
        <span className="text-xs whitespace-nowrap text-[#667085]">
          {row.id === DRAFT_USUARIO_ID ? "Recien creado" : row.ultimoAcceso}
        </span>
      ),
    },
    {
      key: "acciones",
      header: "Acciones",
      align: "right",
      stickyRight: true,
      draggable: false,
      render: (row) => {
        const isInlineEditingRow =
          row.id === DRAFT_USUARIO_ID || row.id === editingUsuarioId;
        if (isInlineEditingRow) {
          return (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={cancelInline}
                aria-label={
                  editingUsuarioId
                    ? "Cancelar edicion de usuario"
                    : "Cancelar nuevo usuario"
                }
                title="Cancelar"
                className="rounded-lg p-1.5 text-[#667085] transition-colors hover:bg-[#f2f4f7] hover:text-[#101828]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        }

        const items: RowActionItem[] = [
          {
            label: "Editar",
            icon: <Pencil className="h-3.5 w-3.5" />,
            onClick: () => startEditUsuario(row),
          },
          row.estado === "Activo"
            ? {
                label: "Desactivar",
                icon: <Ban className="h-3.5 w-3.5" />,
                onClick: () => {
                  cambiarEstadoUsuario(row.id, "Inactivo");
                  showToast(`${row.nombre} paso a estado Inactivo.`);
                },
              }
            : {
                label: "Activar",
                icon: <CheckCircle2 className="h-3.5 w-3.5" />,
                variant: "primary",
                onClick: () => {
                  cambiarEstadoUsuario(row.id, "Activo");
                  showToast(`${row.nombre} activado correctamente.`);
                },
              },
          ...(row.estado === "Pendiente"
            ? [
                {
                  label: "Reenviar invitacion (demo)",
                  icon: <Mail className="h-3.5 w-3.5" />,
                  onClick: () =>
                    showToast(`Invitacion reenviada a ${row.email} (demo).`),
                },
              ]
            : []),
          {
            label: "Eliminar",
            icon: <Trash2 className="h-3.5 w-3.5" />,
            variant: "danger",
            onClick: () => {
              eliminarUsuario(row.id);
              showToast(`Usuario ${row.nombre} eliminado.`);
            },
          },
        ];

        return (
          <div className="flex justify-end">
            <RowActionsMenu
              items={items}
              ariaLabel={`Acciones para ${row.nombre}`}
            />
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <FloatingToast message={toastMsg} onClose={() => setToastMsg(null)} />
      <FloatingToast
        message={formError}
        variant="error"
        onClose={() => setFormError(null)}
      />

      {/* Resumen de Roles */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-[#e4e7ec] bg-white p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#c2d6ff] bg-[#ecf3ff] text-[#465fff]">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[#101828]">
                  Administrador
                </p>
                <p className="text-xs text-[#667085]">
                  {roleCounts.Administrador}{" "}
                  {roleCounts.Administrador === 1 ? "usuario" : "usuarios"}
                </p>
              </div>
            </div>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-[#475467]">
            Control total de desarrollos, liquidaciones, configuracion y
            usuarios.
          </p>
        </div>

        <div className="rounded-xl border border-[#e4e7ec] bg-white p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#e4e7ec] bg-[#f9fafb] text-[#344054]">
                <UserCog className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[#101828]">Operador</p>
                <p className="text-xs text-[#667085]">
                  {roleCounts.Operador}{" "}
                  {roleCounts.Operador === 1 ? "usuario" : "usuarios"}
                </p>
              </div>
            </div>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-[#475467]">
            Carga de reservas, gastos extraordinarios y notas de cierre mensual.
          </p>
        </div>

        <div className="rounded-xl border border-[#e4e7ec] bg-white p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700">
                <Eye className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[#101828]">Inversor</p>
                <p className="text-xs text-[#667085]">
                  {roleCounts.Inversor}{" "}
                  {roleCounts.Inversor === 1 ? "usuario" : "usuarios"}
                </p>
              </div>
            </div>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-[#475467]">
            Acceso de solo lectura a sus liquidaciones y comprobantes en el
            Portal.
          </p>
        </div>
      </div>

      {/* FilterBar + DataTable */}
      <div className="space-y-3">
        <FilterBar
          tabs={[
            { key: "todos", label: "Todos", count: roleCounts.todos },
            {
              key: "Administrador",
              label: "Administrador",
              count: roleCounts.Administrador,
            },
            { key: "Operador", label: "Operador", count: roleCounts.Operador },
            { key: "Inversor", label: "Inversor", count: roleCounts.Inversor },
          ]}
          activeTab={activeTab}
          onTabChange={setActiveTab}
          searchValue={searchValue}
          onSearchChange={setSearchValue}
          searchPlaceholder="Buscar por nombre, email o alcance..."
          searchAutoFocus
          filters={[
            {
              key: "estado",
              label: "Estado",
              value: estadoFilter,
              onChange: setEstadoFilter,
              options: [
                { value: "Activo", label: "Activo" },
                { value: "Pendiente", label: "Pendiente" },
                { value: "Inactivo", label: "Inactivo" },
              ],
              allLabel: "Todos los estados",
            },
          ]}
          onClearFilters={() => {
            setActiveTab("todos");
            setSearchValue("");
            setEstadoFilter("all");
          }}
          toolbarActions={toolbarActions}
        />

        <DataTable
          columns={columns}
          data={tableData}
          rowKey={(row) => row.id}
          storageKey="roles_usuarios"
          emptyText="No se encontraron usuarios con los filtros actuales."
        />
      </div>

      <PendingChangesPopup
        visible={isAddingInline || editingUsuarioId !== null}
        discardLabel="Cancelar"
        saveLabel={editingUsuarioId ? "Guardar cambios" : "Crear usuario"}
        ariaLabel={editingUsuarioId ? "Editar usuario" : "Nuevo usuario"}
        onDiscard={cancelInline}
        onSave={handleSaveInline}
      />
    </div>
  );
}
