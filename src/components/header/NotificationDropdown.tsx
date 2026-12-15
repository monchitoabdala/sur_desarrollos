"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell, Check, X } from "lucide-react";

interface SurNotification {
  id: string;
  initials: string;
  title: string;
  action: string;
  target: string;
  category: string;
  time: string;
  href: string;
  status: "warning" | "info" | "success" | "neutral";
}

const SUR_NOTIFICATIONS: SurNotification[] = [
  {
    id: "notif-1",
    initials: "VE",
    title: "Vista Energy",
    action: "tiene una factura pendiente de cobro en",
    target: "Pool Los Sauces I",
    category: "Cobranzas",
    time: "Hace 15 min",
    href: "/facturacion",
    status: "warning",
  },
  {
    id: "notif-2",
    initials: "LQ",
    title: "Liquidación mensual",
    action: "cierra el período operativo de",
    target: "Inversores Pool",
    category: "Liquidación",
    time: "Hace 1 h",
    href: "/liquidacion",
    status: "info",
  },
  {
    id: "notif-3",
    initials: "YP",
    title: "YPF / AESA",
    action: "confirmó nueva estadía corporativa en",
    target: "2B · 12 noches",
    category: "Reservas",
    time: "Hace 3 h",
    href: "/unidades",
    status: "success",
  },
  {
    id: "notif-4",
    initials: "AN",
    title: "Administración Neuquén",
    action: "cargó comprobante de gastos en",
    target: "Servicios y Seguros",
    category: "Gastos",
    time: "Ayer",
    href: "/gastos",
    status: "neutral",
  },
];

const STATUS_DOT_CLASS: Record<SurNotification["status"], string> = {
  warning: "bg-amber-500",
  info: "bg-[#465fff]",
  success: "bg-emerald-500",
  neutral: "bg-gray-400",
};

export function NotificationDropdown() {
  const [isOpen, setIsOpen] = useState(false);
  const [readIds, setReadIds] = useState<Set<string>>(() => new Set());
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(() => new Set());
  const containerRef = useRef<HTMLDivElement>(null);

  const visibleNotifications = SUR_NOTIFICATIONS.filter(
    (n) => !dismissedIds.has(n.id)
  );
  const hasUnread = visibleNotifications.some((n) => !readIds.has(n.id));

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const handleToggle = () => {
    setIsOpen((prev) => !prev);
  };

  const handleMarkAsRead = (id: string) => {
    setReadIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

  const handleDismiss = (id: string) => {
    setDismissedIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

  const handleMarkAllAsRead = () => {
    setReadIds((prev) => {
      const next = new Set(prev);
      visibleNotifications.forEach((n) => next.add(n.id));
      return next;
    });
  };

  const handleClearAll = () => {
    setDismissedIds((prev) => {
      const next = new Set(prev);
      visibleNotifications.forEach((n) => next.add(n.id));
      return next;
    });
  };

  const handleRestoreDemo = () => {
    setDismissedIds(new Set());
    setReadIds(new Set());
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={isOpen}
        aria-label="Abrir notificaciones"
        className="relative flex h-10 w-10 items-center justify-center rounded-[10px] border border-gray-200 bg-white text-gray-500 shadow-theme-xs transition-colors hover:bg-gray-50 hover:text-gray-700 sm:h-11 sm:w-11"
      >
        {hasUnread && (
          <span className="absolute right-0 -top-0.5 z-10 flex h-2 w-2 translate-x-1/2 rounded-full bg-orange-400">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-orange-400 opacity-75" />
          </span>
        )}
        <Bell className="h-5 w-5" />
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label="Notificaciones"
          className="absolute right-0 z-50 mt-3 w-[340px] overflow-hidden rounded-2xl border border-gray-200 bg-white p-3 shadow-theme-lg sm:w-[361px]"
        >
          <div className="flex items-center justify-between gap-2 pb-3">
            <h5 className="text-base font-semibold text-gray-800">
              Notificaciones
            </h5>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleMarkAllAsRead}
                disabled={!hasUnread}
                className="rounded-md px-2 py-1 text-xs font-medium text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-800 disabled:pointer-events-none disabled:opacity-40"
              >
                Marcar leídas
              </button>
              <button
                type="button"
                onClick={handleClearAll}
                disabled={visibleNotifications.length === 0}
                className="rounded-md px-2 py-1 text-xs font-medium text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-800 disabled:pointer-events-none disabled:opacity-40"
              >
                Limpiar
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Cerrar notificaciones"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="h-px bg-gray-200" />

          <div className="custom-scrollbar max-h-80 overflow-y-auto py-1">
            {visibleNotifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-4 py-8 text-center">
                <p className="text-sm text-gray-500">
                  No tenés notificaciones pendientes
                </p>
                <button
                  type="button"
                  onClick={handleRestoreDemo}
                  className="mt-2 rounded-md px-2.5 py-1 text-xs font-medium text-[#465fff] transition-colors hover:bg-[#465fff]/10"
                >
                  Restaurar demo
                </button>
              </div>
            ) : (
              <div className="flex flex-col">
                {visibleNotifications.map((item) => {
                  const isRead = readIds.has(item.id);
                  return (
                    <Link
                      key={item.id}
                      href={item.href}
                      onClick={() => {
                        handleMarkAsRead(item.id);
                        setIsOpen(false);
                      }}
                      className={`group flex items-start gap-3 rounded-lg border-b border-gray-100 p-3 transition-colors last:border-b-0 hover:bg-gray-100 ${
                        isRead ? "bg-transparent" : "bg-[#465fff]/[0.03]"
                      }`}
                    >
                      <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-gray-200 bg-gray-50 text-xs font-semibold text-gray-700">
                        {item.initials}
                        <span
                          className={`absolute right-0 bottom-0 h-2.5 w-2.5 rounded-full border-2 border-white ${STATUS_DOT_CLASS[item.status]}`}
                        />
                      </div>

                      <span className="block min-w-0 flex-1 text-left">
                        <span
                          className={`mb-1.5 block text-sm leading-snug ${
                            isRead ? "text-gray-400" : "text-gray-600"
                          }`}
                        >
                          <span
                            className={
                              isRead
                                ? "font-medium text-gray-600"
                                : "font-medium text-gray-800"
                            }
                          >
                            {item.title}
                          </span>{" "}
                          <span>{item.action}</span>{" "}
                          <span
                            className={
                              isRead
                                ? "font-medium text-gray-600"
                                : "font-medium text-gray-800"
                            }
                          >
                            {item.target}
                          </span>
                        </span>
                        <span
                          className={`flex items-center gap-2 text-xs ${
                            isRead ? "text-gray-400" : "text-gray-500"
                          }`}
                        >
                          {!isRead && (
                            <span
                              className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#465fff]"
                              aria-hidden="true"
                            />
                          )}
                          <span>{item.category}</span>
                          <span className="h-1 w-1 rounded-full bg-gray-400" />
                          <span>{item.time}</span>
                        </span>
                      </span>

                      <span className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                        {!isRead && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              handleMarkAsRead(item.id);
                            }}
                            title="Marcar como leída"
                            aria-label="Marcar como leída"
                            className="flex h-6 w-6 items-center justify-center rounded-md text-gray-400 transition-colors hover:bg-gray-200/70 hover:text-gray-700"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            handleDismiss(item.id);
                          }}
                          title="Quitar notificación"
                          aria-label="Quitar notificación"
                          className="flex h-6 w-6 items-center justify-center rounded-md text-gray-400 transition-colors hover:bg-gray-200/70 hover:text-gray-700"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </span>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          <Link
            href="/facturacion"
            onClick={() => setIsOpen(false)}
            className="mt-2 flex h-10 w-full items-center justify-center rounded-[10px] border border-gray-300 bg-white px-4 text-sm font-medium text-gray-700 shadow-theme-xs transition-colors hover:bg-gray-50 hover:text-gray-800"
          >
            Ver todas las alertas
          </Link>
        </div>
      )}
    </div>
  );
}
