"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ChevronDown,
  FileText,
  LogOut,
  Settings,
  UserCircle,
} from "lucide-react";

interface UserDropdownProps {
  onSignOut?: () => void;
}

export function UserDropdown({ onSignOut }: UserDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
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

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-label="Menú de usuario"
        className="flex items-center text-gray-700 transition-colors hover:text-gray-900"
      >
        <span className="mr-2.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#dde9ff] bg-[#ecf3ff] text-sm font-semibold text-[#465fff] sm:mr-3 sm:h-11 sm:w-11">
          TM
        </span>

        <span className="mr-1.5 hidden text-sm font-medium text-gray-700 sm:block">
          Thomas
        </span>

        <ChevronDown
          className={`h-4 w-4 text-gray-500 transition-transform duration-200 ${
            isOpen ? "rotate-180" : "rotate-0"
          }`}
        />
      </button>

      {isOpen && (
        <div
          role="menu"
          aria-label="Opciones de cuenta"
          className="absolute right-0 z-50 mt-3 w-[260px] rounded-2xl border border-gray-200 bg-white p-3 shadow-theme-lg"
        >
          <div className="px-3 py-2">
            <span className="block text-sm font-medium text-gray-800">
              Thomas Mac Cormack
            </span>
            <span className="mt-0.5 block text-xs text-gray-500">
              Sur Desarrollos · Administración
            </span>
          </div>

          <div className="my-2 h-px bg-gray-100" />

          <div className="flex flex-col gap-1">
            <Link
              href="/portal"
              role="menuitem"
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100 hover:text-gray-900"
            >
              <UserCircle className="h-5 w-5 text-gray-500" />
              <span>Portal del inversor</span>
            </Link>

            <Link
              href="/liquidacion"
              role="menuitem"
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100 hover:text-gray-900"
            >
              <Settings className="h-5 w-5 text-gray-500" />
              <span>Liquidaciones y pool</span>
            </Link>

            <Link
              href="/facturacion"
              role="menuitem"
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100 hover:text-gray-900"
            >
              <FileText className="h-5 w-5 text-gray-500" />
              <span>Control de cobros</span>
            </Link>
          </div>

          <div className="my-2 h-px bg-gray-100" />

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setIsOpen(false);
              onSignOut?.();
            }}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-red-600 transition-colors hover:bg-red-50"
          >
            <LogOut className="h-5 w-5" />
            <span>Cerrar sesión</span>
          </button>
        </div>
      )}
    </div>
  );
}
