"use client";

import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  Check,
  ChevronDown,
  ChevronRight,
  FileText,
  Landmark,
  LayoutDashboard,
  Receipt,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  UserCog,
  Users,
  X,
} from "lucide-react";
import {
  DemoAuthGate,
  DEMO_AUTH_STORAGE_KEY,
  clearDemoSession,
} from "@/components/DemoAuthGate";
import { AppHeader } from "@/components/header/AppHeader";
import { FloatingToast } from "@/components/ui";
import { useSurData } from "@/context/SurDataContext";
import {
  DesarrolloId,
  EstadoReserva,
  MESES_POOL,
  MesPool,
  MonedaOperacion,
} from "@/data/sur-mock";

const NAV_SECTIONS = [
  {
    title: "Pool y Resultados",
    items: [{ href: "/", label: "Tendencia del Pool", icon: LayoutDashboard }],
  },
  {
    title: "Operaciones",
    items: [
      { href: "/liquidacion", label: "Inversores", icon: Landmark },
      { href: "/unidades", label: "Unidades", icon: Building2 },
      { href: "/facturacion", label: "Control de Cobros", icon: FileText },
      { href: "/gastos", label: "Gastos", icon: Receipt },
    ],
  },
  {
    title: "Portal",
    items: [{ href: "/portal", label: "Portal Inversor", icon: Users }],
  },
];

const SETTINGS_SECTIONS = [
  {
    title: "Cuenta",
    items: [{ href: "/perfil", label: "Mi Perfil", icon: UserCog }],
  },
  {
    title: "Administración",
    items: [
      { href: "/roles", label: "Usuarios y Roles", icon: ShieldCheck },
      {
        href: "/configuracion",
        label: "Parámetros del Pool",
        icon: SlidersHorizontal,
      },
    ],
  },
];

const EMPRESAS_CORPORATIVAS = [
  "YPF / AESA",
  "Vista Energy",
  "Tecpetrol",
  "Chevron",
  "Techint",
  "YPF",
  "Pan American Energy",
];

const DEMO_AUTH_EVENT = "sur-demo-auth-change";

function subscribeDemoAuth(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(DEMO_AUTH_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(DEMO_AUTH_EVENT, callback);
  };
}

function getDemoAuthSnapshot(): "authenticated" | "unauthenticated" {
  try {
    return window.sessionStorage.getItem(DEMO_AUTH_STORAGE_KEY) === "1"
      ? "authenticated"
      : "unauthenticated";
  } catch {
    return "unauthenticated";
  }
}

function getDemoAuthServerSnapshot(): "pending" {
  return "pending";
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    desarrollos,
    selectedDesarrollo,
    setSelectedDesarrollo,
    desarrolloActual,
    selectedMes,
    setSelectedMes,
    agregarReserva,
  } = useSurData();

  const isSettingsRoute =
    pathname === "/roles" ||
    pathname === "/configuracion" ||
    pathname === "/perfil";

  const authState = useSyncExternalStore(
    subscribeDemoAuth,
    getDemoAuthSnapshot,
    getDemoAuthServerSnapshot,
  );
  const authChecked = authState !== "pending";
  const isAuthenticated = authState === "authenticated";
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [desarrolloMenuOpen, setDesarrolloMenuOpen] = useState(false);
  const desarrolloMenuRef = useRef<HTMLDivElement>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [zoomPercent, setZoomPercent] = useState(100);
  const [showZoomBadge, setShowZoomBadge] = useState(false);
  const zoomBadgeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Form state: Carga Administradora (Neuquen)
  const [mes, setMes] = useState<MesPool>(selectedMes);
  const [empresa, setEmpresa] = useState("YPF / AESA");
  const [huesped, setHuesped] = useState("");
  const [depto, setDepto] = useState(desarrolloActual.deptos[0] ?? "1A");
  const [noches, setNoches] = useState("10");
  const [moneda, setMoneda] = useState<MonedaOperacion>("USD");
  const [tarifaDiaria, setTarifaDiaria] = useState("110");
  const [tipoCambio, setTipoCambio] = useState("1520");
  const [estado, setEstado] = useState<EstadoReserva>("Pendiente");

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove("dark");
    root.classList.add("light");
    root.style.colorScheme = "light";
  }, []);

  const updateZoom = useCallback(
    (nextZoom: number | ((prev: number) => number)) => {
      setZoomPercent((prev) => {
        const target = typeof nextZoom === "function" ? nextZoom(prev) : nextZoom;
        return Math.min(130, Math.max(60, target));
      });
      setShowZoomBadge(true);
      if (zoomBadgeTimerRef.current) {
        clearTimeout(zoomBadgeTimerRef.current);
      }
      zoomBadgeTimerRef.current = setTimeout(() => {
        setShowZoomBadge(false);
        zoomBadgeTimerRef.current = null;
      }, 1400);
    },
    [],
  );

  useEffect(() => {
    const handleWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      if (e.deltaY === 0) return;
      const step = e.deltaY < 0 ? 5 : -5;
      updateZoom((prev) => prev + step);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (!e.ctrlKey || e.metaKey) return;
      if (e.key === "0") {
        e.preventDefault();
        updateZoom(100);
      } else if (e.key === "+" || e.key === "=") {
        e.preventDefault();
        updateZoom((prev) => prev + 5);
      } else if (e.key === "-" || e.key === "_") {
        e.preventDefault();
        updateZoom((prev) => prev - 5);
      }
    };

    window.addEventListener("wheel", handleWheel, { passive: false });
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("wheel", handleWheel);
      window.removeEventListener("keydown", handleKeyDown);
      if (zoomBadgeTimerRef.current) {
        clearTimeout(zoomBadgeTimerRef.current);
        zoomBadgeTimerRef.current = null;
      }
      (
        document.documentElement.style as CSSStyleDeclaration & {
          zoom?: string;
        }
      ).zoom = "";
    };
  }, [updateZoom]);

  useEffect(() => {
    (
      document.documentElement.style as CSSStyleDeclaration & {
        zoom?: string;
      }
    ).zoom = zoomPercent === 100 ? "" : `${zoomPercent}%`;
  }, [zoomPercent]);

  const handleResetZoom = () => {
    updateZoom(100);
  };

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        desarrolloMenuRef.current &&
        !desarrolloMenuRef.current.contains(event.target as Node)
      ) {
        setDesarrolloMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelectDesarrollo = (id: DesarrolloId) => {
    setSelectedDesarrollo(id);
    setDesarrolloMenuOpen(false);
  };

  const showConfirmation = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  const nochesNum = Math.max(1, Number(noches) || 0);
  const tarifaNum = Math.max(0, Number(tarifaDiaria) || 0);
  const tcNum = moneda === "USD" ? Math.max(1, Number(tipoCambio) || 1) : 1;
  const estimadoArs = Math.round(nochesNum * tarifaNum * tcNum);

  const handleSubmitReserva = (e: React.FormEvent) => {
    e.preventDefault();
    if (!empresa.trim() || nochesNum <= 0 || tarifaNum <= 0) return;

    const creada = agregarReserva({
      mes,
      empresa: empresa.trim(),
      huesped: huesped.trim() || "Personal Corporativo",
      depto,
      noches: nochesNum,
      moneda,
      tarifaDiaria: tarifaNum,
      tipoCambio: tcNum,
      estado,
      origen: "Administracion Neuquen",
    });

    setSelectedMes(mes);
    setHuesped("");
    setModalOpen(false);
    showConfirmation(
      `Reserva ${creada.codigo} (${creada.empresa} - ${creada.depto}) cargada al pool.`,
    );
  };

  const handleLoginSuccess = () => {
    window.dispatchEvent(new Event(DEMO_AUTH_EVENT));
  };

  const handleLogout = () => {
    clearDemoSession();
    window.dispatchEvent(new Event(DEMO_AUTH_EVENT));
  };

  if (!authChecked) {
    return <div className="min-h-screen bg-[#f9fafb]" />;
  }

  if (!isAuthenticated) {
    return <DemoAuthGate onSuccess={handleLoginSuccess} />;
  }

  return (
    <div className="flex min-h-screen bg-[#f9fafb] text-[#101828]">
      {/* Mobile Sidebar Backdrop */}
      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#101828]/40 backdrop-blur-[1px] lg:hidden"
          onClick={() => setMobileSidebarOpen(false)}
        />
      )}

      {/* Clean White TailAdmin Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[260px] flex-col border-r border-[#e4e7ec] bg-white transition-[width,transform] duration-200 lg:sticky lg:top-0 lg:h-screen lg:shrink-0 lg:translate-x-0 ${
          sidebarCollapsed ? "lg:w-[76px]" : "lg:w-[260px]"
        } ${mobileSidebarOpen ? "translate-x-0" : "-translate-x-full"}`}
      >
        {/* Sidebar Desarrollo Selector Header */}
        <div className="flex h-[76px] shrink-0 items-center justify-between gap-2 border-b border-[#e4e7ec] px-3">
          <div ref={desarrolloMenuRef} className="relative min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setDesarrolloMenuOpen((prev) => !prev)}
              aria-expanded={desarrolloMenuOpen}
              aria-haspopup="listbox"
              className={`flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-[#f9fafb] ${
                sidebarCollapsed ? "lg:justify-center lg:px-0" : ""
              }`}
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#e4e7ec] bg-white p-1">
                <Image
                  src="/images/los-sauces-logo.png"
                  alt={desarrolloActual.nombre}
                  width={317}
                  height={207}
                  priority
                  className="h-full w-full object-contain"
                />
              </span>
              <div
                className={`min-w-0 flex-1 leading-tight ${
                  sidebarCollapsed ? "lg:hidden" : ""
                }`}
              >
                <div className="flex items-center gap-1">
                  <span className="truncate font-heading text-[13px] font-medium tracking-tight text-[#101828]">
                    {desarrolloActual.nombre}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#667085]" />
                </div>
                <p className="mt-0.5 truncate text-[11px] font-medium text-[#667085]">
                  Sur Desarrollos · {desarrolloActual.unidadesTotales} unidades
                </p>
              </div>
            </button>

            {desarrolloMenuOpen && (
              <div
                role="listbox"
                aria-label="Seleccionar desarrollo"
                className={`absolute left-0 top-full z-50 mt-1.5 w-60 rounded-xl border border-[#e4e7ec] bg-white p-1.5 shadow-theme-lg ${
                  sidebarCollapsed ? "lg:left-full lg:top-0 lg:ml-2 lg:mt-0" : ""
                }`}
              >
                <p className="px-2.5 py-1.5 text-[11px] font-medium tracking-wider text-[#667085] uppercase">
                  Proyectos Sur Desarrollos
                </p>
                <div className="space-y-0.5">
                  {desarrollos.map((desarrollo) => {
                    const isSelected = desarrollo.id === selectedDesarrollo;
                    return (
                      <button
                        key={desarrollo.id}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => handleSelectDesarrollo(desarrollo.id)}
                        className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition-colors ${
                          isSelected
                            ? "bg-[#ecf3ff] text-[#101828]"
                            : "text-[#344054] hover:bg-[#f9fafb]"
                        }`}
                      >
                        <div className="min-w-0 leading-tight">
                          <p className="truncate text-xs font-medium text-[#101828]">
                            {desarrollo.nombre}
                          </p>
                          <p className="mt-0.5 truncate text-[11px] text-[#667085]">
                            {desarrollo.unidadesTotales} unidades ·{" "}
                            {desarrollo.estado}
                          </p>
                        </div>
                        {isSelected && (
                          <Check className="h-4 w-4 shrink-0 text-[#465fff]" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(false)}
            className="shrink-0 rounded-lg p-1.5 text-[#667085] hover:bg-gray-100 hover:text-[#101828] lg:hidden"
            aria-label="Cerrar menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation */}
        <div className="custom-scrollbar flex-1 overflow-y-auto px-4 py-5">
          {isSettingsRoute ? (
            <nav className="space-y-5">
              <div>
                <Link
                  href="/"
                  onClick={() => setMobileSidebarOpen(false)}
                  title={sidebarCollapsed ? "Volver al panel" : undefined}
                  className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-[#667085] transition-colors hover:bg-[#f9fafb] hover:text-[#101828] ${
                    sidebarCollapsed ? "lg:justify-center lg:px-0" : ""
                  }`}
                >
                  <ArrowLeft className="h-4 w-4 shrink-0" />
                  <span className={sidebarCollapsed ? "lg:hidden" : undefined}>
                    Volver al panel
                  </span>
                </Link>
                <div className="mt-3 h-px bg-[#e4e7ec]" />
              </div>

              {SETTINGS_SECTIONS.map((section, sectionIdx) => (
                <div key={section.title}>
                  {sectionIdx > 0 && (
                    <div
                      className={`hidden ${
                        sidebarCollapsed ? "lg:block" : ""
                      } my-2 h-px bg-[#e4e7ec]`}
                    />
                  )}
                  <p
                    className={`px-3 mb-1.5 text-[11px] font-semibold tracking-wider text-[#98a2b3] uppercase ${
                      sidebarCollapsed ? "lg:hidden" : ""
                    }`}
                  >
                    {section.title}
                  </p>
                  <div className="space-y-1">
                    {section.items.map((item) => {
                      const Icon = item.icon;
                      const active = pathname === item.href;
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setMobileSidebarOpen(false)}
                          title={sidebarCollapsed ? item.label : undefined}
                          className={`group menu-item ${
                            active ? "menu-item-active" : "menu-item-inactive"
                          } ${
                            sidebarCollapsed ? "lg:justify-center lg:px-0" : ""
                          }`}
                        >
                          <Icon
                            className={`h-[18px] w-[18px] shrink-0 ${
                              active
                                ? "menu-item-icon-active"
                                : "menu-item-icon-inactive"
                            }`}
                          />
                          <span
                            className={
                              sidebarCollapsed ? "lg:hidden" : undefined
                            }
                          >
                            {item.label}
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}
            </nav>
          ) : (
            <nav className="space-y-5">
              {NAV_SECTIONS.map((section, sectionIdx) => (
                <div key={section.title}>
                  {sectionIdx > 0 && (
                    <div
                      className={`hidden ${
                        sidebarCollapsed ? "lg:block" : ""
                      } my-2 h-px bg-[#e4e7ec]`}
                    />
                  )}
                  <p
                    className={`px-3 mb-1.5 text-[11px] font-semibold tracking-wider text-[#98a2b3] uppercase ${
                      sidebarCollapsed ? "lg:hidden" : ""
                    }`}
                  >
                    {section.title}
                  </p>
                  <div className="space-y-1">
                    {section.items.map((item) => {
                      const Icon = item.icon;
                      const active = pathname === item.href;
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setMobileSidebarOpen(false)}
                          title={sidebarCollapsed ? item.label : undefined}
                          className={`group menu-item ${
                            active ? "menu-item-active" : "menu-item-inactive"
                          } ${
                            sidebarCollapsed ? "lg:justify-center lg:px-0" : ""
                          }`}
                        >
                          <Icon
                            className={`h-[18px] w-[18px] shrink-0 ${
                              active
                                ? "menu-item-icon-active"
                                : "menu-item-icon-inactive"
                            }`}
                          />
                          <span
                            className={
                              sidebarCollapsed ? "lg:hidden" : undefined
                            }
                          >
                            {item.label}
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}
            </nav>
          )}
        </div>

        {/* Bottom Settings */}
        {!isSettingsRoute && (
          <div className="border-t border-[#e4e7ec] p-3">
            <Link
              href="/perfil"
              onClick={() => setMobileSidebarOpen(false)}
              title={sidebarCollapsed ? "Settings" : undefined}
              className={`group menu-item menu-item-inactive w-full ${
                sidebarCollapsed ? "lg:justify-center lg:px-0" : "justify-between"
              }`}
            >
              <span className="flex items-center gap-3">
                <Settings className="menu-item-icon-inactive h-[18px] w-[18px] shrink-0" />
                <span className={sidebarCollapsed ? "lg:hidden" : undefined}>
                  Settings
                </span>
              </span>
              <ChevronRight
                className={`h-4 w-4 shrink-0 text-[#98a2b3] transition-colors group-hover:text-[#667085] ${
                  sidebarCollapsed ? "lg:hidden" : ""
                }`}
              />
            </Link>
          </div>
        )}
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Clean White TailAdmin Header */}
        <AppHeader
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebar={() => setSidebarCollapsed((v) => !v)}
          onNotify={showConfirmation}
          onLogout={handleLogout}
        />

        <FloatingToast message={toastMsg} onClose={() => setToastMsg(null)} />

        <main className="flex-1 p-4 sm:p-6">{children}</main>
      </div>

      {/* Modal: Carga Administradora (Neuquen) */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#101828]/50 p-4">
          <div className="w-full max-w-lg rounded-xl border border-[#e4e7ec] bg-white shadow-theme-lg">
            <div className="flex items-center justify-between border-b border-[#e4e7ec] px-5 py-4">
              <div>
                <h2 className="font-heading text-base font-semibold text-[#101828]">
                  Carga Administradora (Neuquen)
                </h2>
                <p className="text-xs text-[#667085]">
                  Registrar nueva reserva o factura corporativa en{" "}
                  {desarrolloActual.nombreCorto}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-[#667085] hover:bg-gray-100 hover:text-[#101828]"
                aria-label="Cerrar modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitReserva} className="space-y-4 p-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#344054]">
                    Periodo de Liquidacion
                  </label>
                  <select
                    value={mes}
                    onChange={(e) => setMes(e.target.value as MesPool)}
                    className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828]"
                  >
                    {MESES_POOL.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#344054]">
                    Unidad
                  </label>
                  <select
                    value={depto}
                    onChange={(e) => setDepto(e.target.value)}
                    className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828]"
                  >
                    {desarrolloActual.deptos.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#344054]">
                    Empresa Corporativa
                  </label>
                  <input
                    list="empresas-corp"
                    value={empresa}
                    onChange={(e) => setEmpresa(e.target.value)}
                    placeholder="Ej. Vista Energy"
                    required
                    className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828]"
                  />
                  <datalist id="empresas-corp">
                    {EMPRESAS_CORPORATIVAS.map((emp) => (
                      <option key={emp} value={emp} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#344054]">
                    Huesped / Sector
                  </label>
                  <input
                    type="text"
                    value={huesped}
                    onChange={(e) => setHuesped(e.target.value)}
                    placeholder="Ej. Supervision Campo"
                    className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#344054]">
                    Moneda
                  </label>
                  <select
                    value={moneda}
                    onChange={(e) => {
                      const next = e.target.value as MonedaOperacion;
                      setMoneda(next);
                      if (next === "ARS" && Number(tarifaDiaria) < 1000) {
                        setTarifaDiaria("125000");
                      } else if (
                        next === "USD" &&
                        Number(tarifaDiaria) >= 1000
                      ) {
                        setTarifaDiaria("110");
                      }
                    }}
                    className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828]"
                  >
                    <option value="USD">USD</option>
                    <option value="ARS">ARS</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#344054]">
                    Noches
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={noches}
                    onChange={(e) => setNoches(e.target.value)}
                    required
                    className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#344054]">
                    Tarifa / Noche
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={tarifaDiaria}
                    onChange={(e) => setTarifaDiaria(e.target.value)}
                    required
                    className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#344054]">
                    Tipo Cambio
                  </label>
                  <input
                    type="number"
                    min={1}
                    disabled={moneda === "ARS"}
                    value={moneda === "ARS" ? "1" : tipoCambio}
                    onChange={(e) => setTipoCambio(e.target.value)}
                    className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828] disabled:bg-gray-50 disabled:text-[#667085]"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-3 rounded-xl border border-[#e4e7ec] bg-[#f9fafb] p-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-medium text-[#667085]">
                    Neto a incorporar al Pool (ARS)
                  </p>
                  <p className="font-heading text-lg font-semibold text-[#101828]">
                    ${estimadoArs.toLocaleString("es-AR")}
                  </p>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#344054]">
                    Estado Inicial
                  </label>
                  <select
                    value={estado}
                    onChange={(e) => setEstado(e.target.value as EstadoReserva)}
                    className="rounded-lg border border-[#e4e7ec] bg-white px-3 py-1.5 text-xs font-medium text-[#101828]"
                  >
                    <option value="Pendiente">Pendiente</option>
                    <option value="Cobrado">Cobrado</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-[#e4e7ec] pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-[#e4e7ec] bg-white px-4 py-2 text-sm font-medium text-[#344054] hover:bg-[#f9fafb]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#465fff] px-4 py-2 text-sm font-medium text-white hover:bg-[#3641f5]"
                >
                  Registrar Reserva
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {showZoomBadge && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-lg border border-[#e4e7ec] bg-white px-3 py-1.5 text-xs font-medium text-[#101828] shadow-theme-md"
        >
          <span className="tabular-nums">{zoomPercent}%</span>
          {zoomPercent !== 100 && (
            <button
              type="button"
              onClick={handleResetZoom}
              className="rounded border border-[#e4e7ec] bg-[#f9fafb] px-1.5 py-0.5 text-[11px] font-medium text-[#344054] transition-colors hover:bg-[#f2f4f7] hover:text-[#101828]"
            >
              Reset
            </button>
          )}
        </div>
      )}
    </div>
  );
}
