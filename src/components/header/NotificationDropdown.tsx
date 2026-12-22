"use client";

import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Bell, Check, X } from "lucide-react";
import { useSurData } from "@/context/SurDataContext";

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

const READ_STORAGE_KEY = "sur_notifications_read_ids";
const CLEARED_STORAGE_KEY = "sur_notifications_cleared_ids";

const STATUS_DOT_CLASS: Record<SurNotification["status"], string> = {
  warning: "bg-amber-500",
  info: "bg-[#465fff]",
  success: "bg-emerald-500",
  neutral: "bg-gray-400",
};

const storageListeners = new Set<() => void>();

function subscribeStorage(callback: () => void): () => void {
  storageListeners.add(callback);
  const handleStorage = (event: StorageEvent) => {
    if (event.key === READ_STORAGE_KEY || event.key === CLEARED_STORAGE_KEY) {
      callback();
    }
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", handleStorage);
  }
  return () => {
    storageListeners.delete(callback);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", handleStorage);
    }
  };
}

function getStorageSnapshot(key: string): string {
  if (typeof window === "undefined") return "[]";
  try {
    return window.localStorage.getItem(key) ?? "[]";
  } catch {
    return "[]";
  }
}

function parseStoredIds(raw: string): Set<string> {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((item): item is string => typeof item === "string"));
  } catch {
    return new Set();
  }
}

function writeStoredIds(key: string, ids: Set<string>): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(Array.from(ids)));
  } catch {
    // Ignore storage quota or privacy mode errors
  }
  storageListeners.forEach((listener) => listener());
}

function getInitials(label: string): string {
  const words = label
    .trim()
    .split(/\s+/)
    .filter((word) => word.length > 0);
  if (words.length === 0) return "SR";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

function formatArs(value: number): string {
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(value);
}

export function NotificationDropdown() {
  const {
    selectedMes,
    reservasMes,
    resumenMes,
    inversores,
    inversoresLiquidacion,
    gastosExtra,
  } = useSurData();

  const [isOpen, setIsOpen] = useState(false);
  const readRaw = useSyncExternalStore(
    subscribeStorage,
    () => getStorageSnapshot(READ_STORAGE_KEY),
    () => "[]"
  );
  const clearedRaw = useSyncExternalStore(
    subscribeStorage,
    () => getStorageSnapshot(CLEARED_STORAGE_KEY),
    () => "[]"
  );
  const readIds = useMemo(() => parseStoredIds(readRaw), [readRaw]);
  const clearedIds = useMemo(() => parseStoredIds(clearedRaw), [clearedRaw]);
  const containerRef = useRef<HTMLDivElement>(null);

  const alerts = useMemo<SurNotification[]>(() => {
    const items: SurNotification[] = [];

    // 1. Facturas pendientes de cobro
    const pendientes = reservasMes.filter((r) => r.estado === "Pendiente");
    if (pendientes.length > 0 && pendientes.length <= 3) {
      for (const reserva of pendientes) {
        items.push({
          id: `factura-pendiente-${reserva.id}`,
          initials: getInitials(reserva.empresa),
          title: reserva.empresa,
          action: "tiene una factura pendiente de cobro en",
          target: `Depto ${reserva.depto}`,
          category: "Cobranzas",
          time: reserva.fechaEmision || resumenMes.label,
          href: "/facturacion",
          status: "warning",
        });
      }
    } else if (pendientes.length > 3) {
      items.push({
        id: `facturas-pendientes-${selectedMes}-${pendientes.length}`,
        initials: "FC",
        title: `${pendientes.length} facturas pendientes`,
        action: "de cobro registradas en",
        target: resumenMes.label,
        category: "Cobranzas",
        time: resumenMes.label,
        href: "/facturacion",
        status: "warning",
      });
    }

    // 2. Transferencias pendientes del mes
    if (resumenMes.totalDistribuible > 0) {
      const pendingTransfers = inversoresLiquidacion.filter(
        (inv) => inv.porcentaje > 0 && inv.estadoPago === "Pendiente"
      ).length;
      if (pendingTransfers > 0) {
        const plural = pendingTransfers === 1 ? "liquidación pendiente" : "liquidaciones pendientes";
        items.push({
          id: `transferencias-pendientes-${selectedMes}-${pendingTransfers}`,
          initials: "LQ",
          title: `${pendingTransfers} ${plural}`,
          action: "de transferencia ·",
          target: resumenMes.label,
          category: "Liquidación",
          time: resumenMes.label,
          href: "/",
          status: "info",
        });
      }
    }

    // 3. Inversores con datos incompletos (email o CBU faltante)
    const uniqueInvestors = new Map<string, { hasEmail: boolean; hasCbu: boolean }>();
    for (const inv of inversores) {
      const key =
        inv.cuit?.trim() ||
        inv.email?.trim().toLowerCase() ||
        inv.nombre.trim().toLowerCase();
      if (!key) continue;
      const existing = uniqueInvestors.get(key) ?? { hasEmail: false, hasCbu: false };
      uniqueInvestors.set(key, {
        hasEmail: existing.hasEmail || Boolean(inv.email?.trim()),
        hasCbu: existing.hasCbu || Boolean(inv.cbu?.trim()),
      });
    }
    let incompleteCount = 0;
    for (const info of uniqueInvestors.values()) {
      if (!info.hasEmail || !info.hasCbu) incompleteCount += 1;
    }
    if (incompleteCount > 0) {
      const plural = incompleteCount === 1 ? "inversor" : "inversores";
      items.push({
        id: `inversores-incompletos-${incompleteCount}`,
        initials: "IN",
        title: `${incompleteCount} ${plural} sin email o CBU cargado`,
        action: "en",
        target: "Inversores",
        category: "Liquidación",
        time: "Actual",
        href: "/liquidacion",
        status: "warning",
      });
    }

    // 4. Gastos extraordinarios únicos del mes
    const gastosUnicosMes = gastosExtra.filter(
      (g) => g.mes === selectedMes && g.frecuencia === "Unico"
    );
    if (gastosUnicosMes.length > 0) {
      const totalMonto = gastosUnicosMes.reduce(
        (sum, g) => sum + (Number.isFinite(g.monto) ? g.monto : 0),
        0
      );
      const plural =
        gastosUnicosMes.length === 1
          ? "gasto extraordinario"
          : "gastos extraordinarios";
      items.push({
        id: `gastos-unicos-${selectedMes}-${gastosUnicosMes.length}-${Math.round(totalMonto)}`,
        initials: "GE",
        title: `${gastosUnicosMes.length} ${plural}`,
        action: `en ${resumenMes.label} por`,
        target: formatArs(totalMonto),
        category: "Gastos",
        time: resumenMes.label,
        href: "/gastos",
        status: "neutral",
      });
    }

    return items;
  }, [
    selectedMes,
    reservasMes,
    resumenMes,
    inversores,
    inversoresLiquidacion,
    gastosExtra,
  ]);

  const visibleNotifications = alerts.filter((n) => !clearedIds.has(n.id));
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
    if (readIds.has(id)) return;
    const next = new Set(readIds);
    next.add(id);
    writeStoredIds(READ_STORAGE_KEY, next);
  };

  const handleDismiss = (id: string) => {
    if (clearedIds.has(id)) return;
    const next = new Set(clearedIds);
    next.add(id);
    writeStoredIds(CLEARED_STORAGE_KEY, next);
  };

  const handleMarkAllAsRead = () => {
    const next = new Set(readIds);
    visibleNotifications.forEach((n) => next.add(n.id));
    writeStoredIds(READ_STORAGE_KEY, next);
  };

  const handleClearAll = () => {
    const next = new Set(clearedIds);
    visibleNotifications.forEach((n) => next.add(n.id));
    writeStoredIds(CLEARED_STORAGE_KEY, next);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={isOpen}
        aria-label="Abrir notificaciones"
        className="relative flex h-10 w-10 items-center justify-center rounded-[10px] border border-[#e4e7ec] bg-white text-gray-500 shadow-theme-xs transition-colors hover:bg-gray-50 hover:text-gray-700 focus:outline-none sm:h-11 sm:w-11"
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
          className="absolute right-0 z-50 mt-3 w-[340px] overflow-hidden rounded-2xl border border-[#e4e7ec] bg-white p-3 shadow-theme-lg sm:w-[361px]"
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

          <div className="h-px bg-[#e4e7ec]" />

          <div className="custom-scrollbar max-h-80 overflow-y-auto py-1">
            {visibleNotifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-4 py-8 text-center">
                <p className="text-sm text-gray-500">
                  No tenés notificaciones pendientes
                </p>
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
                      <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#e4e7ec] bg-gray-50 text-xs font-semibold text-gray-700">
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
            className="mt-2 flex h-10 w-full items-center justify-center rounded-[10px] border border-[#e4e7ec] bg-white px-4 text-sm font-medium text-gray-700 shadow-theme-xs transition-colors hover:bg-gray-50 hover:text-gray-800"
          >
            Ver todas las alertas
          </Link>
        </div>
      )}
    </div>
  );
}
