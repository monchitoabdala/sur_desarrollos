"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import { Eye, EyeOff, KeyRound } from "lucide-react";
import { authClient } from "@/lib/auth-client";

export const DEMO_AUTH_STORAGE_KEY = "sur_demo_auth";
const DEMO_EMAIL = "admin@surdesarrollos.com.ar";
const DEMO_PASSWORD = "SurDemo2026!";

export function clearDemoSession(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(DEMO_AUTH_STORAGE_KEY);
  } catch {
    // Ignore storage access errors
  }
  void authClient.signOut().catch(() => {
    // Ignore sign-out network errors during local cleanup
  });
}

function markLocalSessionActive(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(DEMO_AUTH_STORAGE_KEY, "1");
  } catch {
    // Ignore storage access errors
  }
}

interface DemoAuthGateProps {
  onSuccess: () => void;
}

export function DemoAuthGate({ onSuccess }: DemoAuthGateProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void authClient
      .getSession()
      .then((res) => {
        if (!active) return;
        if (res.data?.session) {
          markLocalSessionActive();
          onSuccess();
        }
      })
      .catch(() => {
        // Ignore session probe errors when backend/DB is offline
      });
    return () => {
      active = false;
    };
  }, [onSuccess]);

  const handleFillDemo = () => {
    setEmail(DEMO_EMAIL);
    setPassword(DEMO_PASSWORD);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail || !password) {
      setError("Ingresá tu correo y contraseña.");
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const signInResult = await authClient.signIn.email({
        email: normalizedEmail,
        password,
      });

      if (!signInResult.error) {
        markLocalSessionActive();
        onSuccess();
        return;
      }

      // If demo account is not yet seeded in Postgres, provision it cleanly once
      if (normalizedEmail === DEMO_EMAIL && password === DEMO_PASSWORD) {
        const signUpResult = await authClient.signUp.email({
          email: normalizedEmail,
          password,
          name: "Admin Sur Desarrollos",
        });

        if (!signUpResult.error) {
          markLocalSessionActive();
          onSuccess();
          return;
        }
      }

      setError(
        signInResult.error.message ||
          "Credenciales incorrectas. Verificá los datos o usá el acceso demo.",
      );
    } catch {
      setError("No se pudo conectar con el servidor de autenticación.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f9fafb] px-4 py-8 text-[#101828]">
      <div className="w-full max-w-[400px] rounded-2xl border border-[#e4e7ec] bg-white p-7 shadow-theme-lg">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3.5 flex h-12 w-12 items-center justify-center overflow-hidden rounded-xl border border-[#e4e7ec] bg-white p-1.5">
            <Image
              src="/images/los-sauces-logo.png"
              alt="Sur Desarrollos"
              width={317}
              height={207}
              priority
              className="h-full w-full object-contain"
            />
          </div>
          <h1 className="font-heading text-lg font-semibold tracking-tight text-[#101828]">
            Sur Desarrollos
          </h1>
          <p className="mt-1 text-xs font-medium text-[#667085]">
            Acceso al Pool de Rentas · RDLS 1
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="demo-auth-email"
              className="mb-1.5 block text-xs font-medium text-[#344054]"
            >
              Correo electrónico
            </label>
            <input
              id="demo-auth-email"
              type="email"
              autoComplete="email"
              required
              disabled={isSubmitting}
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError(null);
              }}
              placeholder="nombre@surdesarrollos.com.ar"
              className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3.5 py-2.5 text-sm text-[#101828] placeholder:text-[#98a2b3] focus:border-[#465fff] focus:outline-none disabled:opacity-60"
            />
          </div>

          <div>
            <label
              htmlFor="demo-auth-password"
              className="mb-1.5 block text-xs font-medium text-[#344054]"
            >
              Contraseña
            </label>
            <div className="relative">
              <input
                id="demo-auth-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                disabled={isSubmitting}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Ingresá tu contraseña"
                className="w-full rounded-lg border border-[#e4e7ec] bg-white py-2.5 pl-3.5 pr-10 text-sm text-[#101828] placeholder:text-[#98a2b3] focus:border-[#465fff] focus:outline-none disabled:opacity-60"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Ocultar contraseña" : "Ver contraseña"}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-[#667085] transition-colors hover:text-[#101828]"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-[#fecdca] bg-[#fef3f2] px-3 py-2 text-xs font-medium text-[#b42318]"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-lg bg-[#465fff] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#3641f5] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? "Ingresando..." : "Ingresar"}
          </button>
        </form>

        <button
          type="button"
          onClick={handleFillDemo}
          disabled={isSubmitting}
          className="mt-4 w-full rounded-xl border border-[#e4e7ec] bg-[#f9fafb] p-3.5 text-left transition-colors hover:border-[#465fff]/40 hover:bg-[#f5f7ff] disabled:opacity-60"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold tracking-wider text-[#667085] uppercase">
              Acceso demo
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#465fff]">
              <KeyRound className="h-3.5 w-3.5" />
              <span>Click para completar</span>
            </span>
          </div>
          <div className="mt-2 space-y-1 text-xs text-[#344054]">
            <p className="truncate font-mono text-[12px] text-[#101828]">
              {DEMO_EMAIL}
            </p>
            <p className="font-mono text-[12px] text-[#667085]">
              {DEMO_PASSWORD}
            </p>
          </div>
        </button>
      </div>
    </div>
  );
}
