"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronRight,
  Menu,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { useSurData } from "@/context/SurDataContext";
import { NotificationDropdown } from "@/components/header/NotificationDropdown";
import { UserDropdown } from "@/components/header/UserDropdown";

interface AppHeaderProps {
  onOpenMobileSidebar: () => void;
  sidebarCollapsed?: boolean;
  onToggleSidebar?: () => void;
  onNotify?: (msg: string) => void;
  onLogout?: () => void;
}

const BREADCRUMB_LABELS: Record<string, string> = {
  "/": "Tendencia del Pool",
  "/liquidacion": "Inversores",
  "/liquidacion/nueva": "Cargar liquidacion",
  "/unidades": "Unidades",
  "/facturacion": "Control de Cobros",
  "/gastos": "Gastos",
  "/portal": "Portal Inversor",
  "/roles": "Usuarios y Roles",
  "/configuracion": "Parámetros del Pool",
  "/perfil": "Mi Perfil",
};

export function AppHeader({
  onOpenMobileSidebar,
  sidebarCollapsed = false,
  onToggleSidebar,
  onNotify,
  onLogout,
}: AppHeaderProps) {
  const pathname = usePathname();
  const { inversores } = useSurData();
  const [isApplicationMenuOpen, setIsApplicationMenuOpen] = useState(false);

  const normalizedPath =
    pathname && pathname.length > 1 && pathname.endsWith("/")
      ? pathname.slice(0, -1)
      : pathname || "/";
  const isHome = normalizedPath === "/";

  const breadcrumbTrail = (() => {
    if (isHome) {
      return [] as Array<{ label: string; href?: string }>;
    }
    if (normalizedPath.startsWith("/inversores/")) {
      const id = decodeURIComponent(
        normalizedPath.slice("/inversores/".length),
      );
      const investor = inversores.find((inv) => inv.id === id);
      return [
        { label: "Inversores", href: "/liquidacion" },
        { label: investor?.nombre ?? "Detalle" },
      ];
    }
    if (normalizedPath.startsWith("/unidades/")) {
      const codigo = decodeURIComponent(
        normalizedPath.slice("/unidades/".length),
      );
      return [
        { label: "Unidades", href: "/unidades" },
        { label: `Depto ${codigo}` },
      ];
    }
    return [{ label: BREADCRUMB_LABELS[normalizedPath] ?? "Tendencia del Pool" }];
  })();

  return (
    <header className="sticky top-0 z-30 flex w-full shrink-0 border-b border-[#e4e7ec] bg-white md:h-[76px] md:items-center">
      <div className="flex grow flex-col items-center justify-between md:h-full md:flex-row md:px-6">
        {/* Left side content */}
        <div className="flex w-full items-center justify-between gap-2 border-b border-[#e4e7ec] px-3 py-3 sm:gap-4 md:w-auto md:justify-normal md:border-b-0 md:px-0 md:py-0">
          {/* Mobile sidebar open button */}
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label="Abrir menú"
            className="flex h-10 w-10 items-center justify-center rounded-[10px] border border-[#e4e7ec] bg-white text-[#667085] shadow-theme-xs transition-colors hover:bg-[#f9fafb] hover:text-[#101828] lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>

          {/* Desktop sidebar collapse/expand button */}
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label={
              sidebarCollapsed
                ? "Expandir barra lateral"
                : "Colapsar barra lateral"
            }
            title={
              sidebarCollapsed
                ? "Expandir barra lateral"
                : "Colapsar barra lateral"
            }
            className="hidden h-9 w-9 items-center justify-center rounded-[10px] border border-[#e4e7ec] bg-white text-[#667085] shadow-theme-xs transition-colors hover:bg-[#f9fafb] hover:text-[#101828] lg:flex"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>

          {/* Mobile brand label */}
          <Link
            href="/"
            className="font-heading text-sm font-medium text-[#101828] md:hidden"
          >
            Sur Desarrollos
          </Link>

          {/* Mobile application menu toggle */}
          <button
            type="button"
            onClick={() => setIsApplicationMenuOpen((prev) => !prev)}
            aria-label="Mostrar acciones del encabezado"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-[#344054] transition-colors hover:bg-[#f9fafb] md:hidden"
          >
            <MoreHorizontal className="h-5 w-5" />
          </button>

          {/* TailAdmin Breadcrumbs */}
          <nav
            aria-label="Breadcrumb"
            className="hidden items-center gap-1.5 text-lg sm:text-xl md:flex"
          >
            {isHome ? (
              <span
                aria-current="page"
                className="whitespace-nowrap font-medium text-[#101828]"
              >
                Tendencia del Pool
              </span>
            ) : (
              <>
                <Link
                  href="/"
                  className="whitespace-nowrap font-medium text-[#667085] transition-colors hover:text-[#101828]"
                >
                  Tendencia del Pool
                </Link>
                {breadcrumbTrail.map((item, idx) => {
                  const isLast = idx === breadcrumbTrail.length - 1;
                  return (
                    <React.Fragment key={`${item.label}-${idx}`}>
                      <ChevronRight
                        className="h-5 w-5 shrink-0 text-[#667085]"
                        aria-hidden="true"
                      />
                      {isLast || !item.href ? (
                        <span
                          aria-current={isLast ? "page" : undefined}
                          className="whitespace-nowrap font-medium text-[#101828]"
                        >
                          {item.label}
                        </span>
                      ) : (
                        <Link
                          href={item.href}
                          className="whitespace-nowrap font-medium text-[#667085] transition-colors hover:text-[#101828]"
                        >
                          {item.label}
                        </Link>
                      )}
                    </React.Fragment>
                  );
                })}
              </>
            )}
          </nav>
        </div>

        {/* Right side content */}
        <div
          className={`${
            isApplicationMenuOpen ? "flex" : "hidden"
          } w-full items-center justify-end gap-2.5 px-4 py-3 shadow-theme-md md:flex md:w-auto md:gap-3 md:px-0 md:py-0 md:shadow-none`}
        >
          <div className="flex items-center gap-2.5 sm:gap-3">
            <NotificationDropdown />
            <UserDropdown
              onSignOut={
                onLogout ??
                (() =>
                  onNotify?.(
                    "Sesión activa en modo demostración Sur Desarrollos.",
                  ))
              }
            />
          </div>
        </div>
      </div>
    </header>
  );
}
