"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell, X } from "lucide-react";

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
    target: "Depto 2B · 12 noches",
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
  const [notifying, setNotifying] = useState(true);
  const containerRef = useRef<HTMLDivElement>(null);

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
    setIsOpen((prev) => {
      const next = !prev;
      if (next) {
        setNotifying(false);
      }
      return next;
    });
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
        {notifying && (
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
          <div className="flex items-center justify-between pb-3">
            <h5 className="text-base font-semibold text-gray-800">
              Notificaciones
            </h5>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Cerrar notificaciones"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="h-px bg-gray-200" />

          <div className="custom-scrollbar max-h-80 overflow-y-auto py-1">
            <div className="flex flex-col">
              {SUR_NOTIFICATIONS.map((item) => (
                <Link
                  key={item.id}
                  href={item.href}
                  onClick={() => setIsOpen(false)}
                  className="flex items-start gap-3 rounded-lg border-b border-gray-100 p-3 transition-colors last:border-b-0 hover:bg-gray-100"
                >
                  <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-gray-200 bg-gray-50 text-xs font-semibold text-gray-700">
                    {item.initials}
                    <span
                      className={`absolute right-0 bottom-0 h-2.5 w-2.5 rounded-full border-2 border-white ${STATUS_DOT_CLASS[item.status]}`}
                    />
                  </div>

                  <span className="block flex-1 text-left">
                    <span className="mb-1.5 block text-sm leading-snug text-gray-500">
                      <span className="font-medium text-gray-800">
                        {item.title}
                      </span>{" "}
                      <span>{item.action}</span>{" "}
                      <span className="font-medium text-gray-800">
                        {item.target}
                      </span>
                    </span>
                    <span className="flex items-center gap-2 text-xs text-gray-500">
                      <span>{item.category}</span>
                      <span className="h-1 w-1 rounded-full bg-gray-400" />
                      <span>{item.time}</span>
                    </span>
                  </span>
                </Link>
              ))}
            </div>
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
