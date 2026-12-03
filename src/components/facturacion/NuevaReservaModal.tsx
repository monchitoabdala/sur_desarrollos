"use client";

import React, { useState } from "react";
import { X } from "lucide-react";
import { useSurData } from "@/context/SurDataContext";
import {
  EstadoReserva,
  MESES_POOL,
  MesPool,
  MonedaOperacion,
} from "@/data/sur-mock";

const DEPTOS_RDLS = ["1A", "1B", "1C", "1D", "2A", "2B", "3A"];
const EMPRESAS_CORPORATIVAS = [
  "YPF / AESA",
  "Vista Energy",
  "Tecpetrol",
  "Chevron",
  "Techint",
  "YPF",
  "Pan American Energy",
];

interface NuevaReservaModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: (mensaje: string) => void;
}

export function NuevaReservaModal({
  open,
  onClose,
  onSuccess,
}: NuevaReservaModalProps) {
  const { selectedMes, setSelectedMes, agregarReserva } = useSurData();

  const [mes, setMes] = useState<MesPool>(selectedMes);
  const [empresa, setEmpresa] = useState("YPF / AESA");
  const [huesped, setHuesped] = useState("");
  const [depto, setDepto] = useState("1A");
  const [noches, setNoches] = useState("10");
  const [moneda, setMoneda] = useState<MonedaOperacion>("USD");
  const [tarifaDiaria, setTarifaDiaria] = useState("110");
  const [tipoCambio, setTipoCambio] = useState("1520");
  const [estado, setEstado] = useState<EstadoReserva>("Pendiente");

  if (!open) return null;

  const nochesNum = Math.max(1, Number(noches) || 0);
  const tarifaNum = Math.max(0, Number(tarifaDiaria) || 0);
  const tcNum = moneda === "USD" ? Math.max(1, Number(tipoCambio) || 1) : 1;
  const estimadoArs = Math.round(nochesNum * tarifaNum * tcNum);

  const handleSubmit = (e: React.FormEvent) => {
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
    onClose();
    onSuccess?.(
      `Reserva ${creada.codigo} (${creada.empresa} · Depto ${creada.depto}) cargada al pool.`,
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#101828]/50 p-4">
      <div className="w-full max-w-lg rounded-xl border border-[#e4e7ec] bg-white shadow-theme-lg">
        <div className="flex items-center justify-between border-b border-[#e4e7ec] px-5 py-4">
          <div>
            <h2 className="font-heading text-base font-semibold text-[#101828]">
              Carga Administradora (Neuquen)
            </h2>
            <p className="text-xs text-[#667085]">
              Registrar nueva reserva o factura corporativa en RDLS 1
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#667085] hover:bg-gray-100 hover:text-[#101828]"
            aria-label="Cerrar modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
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
                Departamento
              </label>
              <select
                value={depto}
                onChange={(e) => setDepto(e.target.value)}
                className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828]"
              >
                {DEPTOS_RDLS.map((d) => (
                  <option key={d} value={d}>
                    Depto {d}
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
                list="facturacion-empresas-corp"
                value={empresa}
                onChange={(e) => setEmpresa(e.target.value)}
                placeholder="Ej. Vista Energy"
                required
                className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828]"
              />
              <datalist id="facturacion-empresas-corp">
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
                  } else if (next === "USD" && Number(tarifaDiaria) >= 1000) {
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
              <p className="text-[11px] text-[#667085]">
                IVA 21% ref.: $
                {Math.round(estimadoArs * 0.21).toLocaleString("es-AR")}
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
              onClick={onClose}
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
  );
}
