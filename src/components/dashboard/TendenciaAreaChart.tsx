"use client";

import React from "react";
import {
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Mail,
  Maximize2,
  Minimize2,
  Plus,
  X,
  Zap,
} from "lucide-react";
import { ResumenPoolMes, useSurData } from "@/context/SurDataContext";
import { MESES_POOL, MesPool } from "@/data/sur-mock";
import { ActionButton, FloatingToast, ToolbarActionsButton } from "@/components/ui";
import {
  AutomatizacionesModal,
  DEFAULT_AUTOMATIZACIONES_CONFIG,
  type AutomatizacionesConfig,
} from "./AutomatizacionesModal";

type Rango = "3m" | "6m" | "12m" | "all" | "custom" | `year-${string}`;

const DEFAULT_W = 1000;
const H = 310;
const PAD = { top: 22, right: 20, bottom: 24, left: 46 };
const C1 = "#465fff";
const C3 = "#667085";
const C_NETO_POS = "#12b76a";
const C_NETO_NEG = "#f04438";
const MONTH_NAMES_SHORT = [
  "Ene",
  "Feb",
  "Mar",
  "Abr",
  "May",
  "Jun",
  "Jul",
  "Ago",
  "Sep",
  "Oct",
  "Nov",
  "Dic",
];

function formatCompact(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `$${(value / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `$${Math.round(value / 1_000)}k`;
  return `$${Math.round(value)}`;
}

function formatArs(value: number): string {
  return `$${Math.round(value).toLocaleString("es-AR")}`;
}

function linearPath(pts: { x: number; y: number }[]): string {
  if (pts.length === 0) return "";
  return pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x},${p.y}`).join(" ");
}

export function TendenciaAreaChart() {
  const {
    resumenHistorico,
    resumenMes,
    inversoresLiquidacion,
    selectedMes,
    setSelectedMes,
    desarrolloActual,
    marcarMailEnviadoMes,
  } = useSurData();
  const availableYears = React.useMemo(
    () =>
      Array.from(new Set(resumenHistorico.map((r) => r.mes.slice(0, 4)))).sort(),
    [resumenHistorico],
  );
  const [rango, setRango] = React.useState<Rango>("12m");
  const [customFrom, setCustomFrom] = React.useState<string>("2026-01");
  const [customTo, setCustomTo] = React.useState<string>("2026-12");
  const [calOpen, setCalOpen] = React.useState(false);
  const [calYear, setCalYear] = React.useState<string>(
    () => availableYears[0] ?? "2026",
  );
  const [pendingStart, setPendingStart] = React.useState<string | null>(null);
  const [hoverMes, setHoverMes] = React.useState<string | null>(null);
  const calRef = React.useRef<HTMLDivElement>(null);
  const [showIngresos, setShowIngresos] = React.useState(true);
  const [showGastos, setShowGastos] = React.useState(true);
  const [showNeto, setShowNeto] = React.useState(true);
  const [hover, setHover] = React.useState<number | null>(null);

  React.useEffect(() => {
    if (!calOpen) return;

    const handleMouseDown = (e: MouseEvent) => {
      if (calRef.current && !calRef.current.contains(e.target as Node)) {
        setCalOpen(false);
        setPendingStart(null);
        setHoverMes(null);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setCalOpen(false);
        setPendingStart(null);
        setHoverMes(null);
      }
    };

    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [calOpen]);

  const toggleSeries = (target: "ingresos" | "gastos" | "neto") => {
    const activeCount =
      Number(showIngresos) + Number(showGastos) + Number(showNeto);
    if (target === "ingresos") {
      if (showIngresos && activeCount <= 1) return;
      setShowIngresos((v) => !v);
    } else if (target === "gastos") {
      if (showGastos && activeCount <= 1) return;
      setShowGastos((v) => !v);
    } else {
      if (showNeto && activeCount <= 1) return;
      setShowNeto((v) => !v);
    }
  };
  const [tooltipMes, setTooltipMes] = React.useState<string | null>(null);
  const [isDragging, setIsDragging] = React.useState(false);
  const dragStartXRef = React.useRef<number | null>(null);
  const didDragRef = React.useRef<boolean>(false);
  const chartContainerRef = React.useRef<HTMLDivElement>(null);
  const placeholderRef = React.useRef<HTMLDivElement>(null);
  const sectionRef = React.useRef<HTMLElement>(null);
  const fsRafRef = React.useRef<number | null>(null);
  const fsTimerRef = React.useRef<number | null>(null);
  type FullscreenPhase = "idle" | "entering" | "open" | "exiting";
  const [fsPhase, setFsPhase] = React.useState<FullscreenPhase>("idle");
  const [fsStyle, setFsStyle] = React.useState<React.CSSProperties | null>(null);
  const [placeholderHeight, setPlaceholderHeight] = React.useState<number | null>(null);
  const [fsBackdropVisible, setFsBackdropVisible] = React.useState(false);
  const isFullscreen = fsPhase !== "idle";
  const isFullscreenChrome = fsPhase === "entering" || fsPhase === "open";
  const [chartWidth, setChartWidth] = React.useState<number>(DEFAULT_W);
  const [chartHeight, setChartHeight] = React.useState<number>(H);

  const cancelFsTimers = React.useCallback(() => {
    if (fsRafRef.current !== null) {
      cancelAnimationFrame(fsRafRef.current);
      fsRafRef.current = null;
    }
    if (fsTimerRef.current !== null) {
      window.clearTimeout(fsTimerRef.current);
      fsTimerRef.current = null;
    }
  }, []);

  React.useEffect(() => {
    return () => cancelFsTimers();
  }, [cancelFsTimers]);

  const openFullscreen = React.useCallback(() => {
    cancelFsTimers();
    setTooltipMes(null);
    const rect = sectionRef.current?.getBoundingClientRect();
    if (!rect) {
      setFsPhase("open");
      setFsStyle(null);
      setFsBackdropVisible(true);
      return;
    }
    setPlaceholderHeight((prev) => prev ?? rect.height);
    setFsStyle({
      top: rect.top,
      left: rect.left,
      width: rect.width,
      height: rect.height,
      borderRadius: 12,
    });
    setFsBackdropVisible(false);
    setFsPhase("entering");

    fsRafRef.current = requestAnimationFrame(() => {
      fsRafRef.current = requestAnimationFrame(() => {
        setFsBackdropVisible(true);
        setFsStyle({
          top: 0,
          left: 0,
          width: window.innerWidth,
          height: window.innerHeight,
          borderRadius: 0,
        });
      });
    });

    fsTimerRef.current = window.setTimeout(() => {
      fsTimerRef.current = null;
      setFsPhase("open");
      setFsStyle(null);
    }, 320);
  }, [cancelFsTimers]);

  const closeFullscreen = React.useCallback(() => {
    if (fsPhase === "idle" || fsPhase === "exiting") return;
    cancelFsTimers();
    setTooltipMes(null);
    setFsBackdropVisible(false);
    const cur = sectionRef.current?.getBoundingClientRect();
    const target = placeholderRef.current?.getBoundingClientRect();
    if (!cur || !target) {
      setFsPhase("idle");
      setFsStyle(null);
      setPlaceholderHeight(null);
      return;
    }
    setFsStyle({
      top: cur.top,
      left: cur.left,
      width: cur.width,
      height: cur.height,
      borderRadius: 0,
    });
    setFsPhase("exiting");

    fsRafRef.current = requestAnimationFrame(() => {
      fsRafRef.current = requestAnimationFrame(() => {
        setFsStyle({
          top: target.top,
          left: target.left,
          width: target.width,
          height: target.height,
          borderRadius: 12,
        });
      });
    });

    fsTimerRef.current = window.setTimeout(() => {
      fsTimerRef.current = null;
      setFsPhase("idle");
      setFsStyle(null);
      setPlaceholderHeight(null);
    }, 300);
  }, [cancelFsTimers, fsPhase]);

  React.useEffect(() => {
    const el = chartContainerRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      const cs = window.getComputedStyle(el);
      const padX = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
      const padY = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
      const measuredW = Math.round(rect.width - padX);
      if (measuredW > 0) {
        setChartWidth(measuredW);
      }
      if (isFullscreen) {
        const measuredH = Math.max(H, Math.round(rect.height - padY));
        setChartHeight(measuredH);
      } else {
        setChartHeight(H);
      }
    };

    updateSize();

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const measuredW = Math.round(entry.contentRect.width);
        if (measuredW > 0) {
          setChartWidth(measuredW);
        }
        if (isFullscreen) {
          const measuredH = Math.max(H, Math.round(entry.contentRect.height));
          setChartHeight(measuredH);
        }
      }
    });

    observer.observe(el);
    return () => observer.disconnect();
  }, [isFullscreen]);

  React.useEffect(() => {
    if (!isFullscreen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeFullscreen();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isFullscreen, closeFullscreen]);

  const [mailModalOpen, setMailModalOpen] = React.useState(false);
  const [mailSimulado, setMailSimulado] = React.useState(false);
  const [autoModalOpen, setAutoModalOpen] = React.useState(false);
  const [autoConfig, setAutoConfig] = React.useState<AutomatizacionesConfig>(
    DEFAULT_AUTOMATIZACIONES_CONFIG,
  );
  const [toastMsg, setToastMsg] = React.useState<string | null>(null);
  const toastTimerRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = React.useCallback((message: string) => {
    setToastMsg(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
      toastTimerRef.current = null;
    }, 3200);
  }, []);

  const handleExportCsv = () => {
    const totalDeducciones =
      resumenMes.deduccionComercializadora +
      resumenMes.deduccionFiduciario +
      resumenMes.deduccionServiciosSeguros +
      resumenMes.gastosExtraordinarios;
    const rows = [
      ["Periodo", "Desarrollo", "Concepto", "Importe ARS"],
      [resumenMes.label, desarrolloActual.nombre, "Ingresos cobrados", String(resumenMes.cobradoNeto)],
      [resumenMes.label, desarrolloActual.nombre, "Comercializadora y Mant.", String(-resumenMes.deduccionComercializadora)],
      [resumenMes.label, desarrolloActual.nombre, "Fiduciario", String(-resumenMes.deduccionFiduciario)],
      [resumenMes.label, desarrolloActual.nombre, "Servicios y Seguros", String(-resumenMes.deduccionServiciosSeguros)],
      [resumenMes.label, desarrolloActual.nombre, "Gastos fijos y extraordinarios", String(-resumenMes.gastosExtraordinarios)],
      [resumenMes.label, desarrolloActual.nombre, "Total deducciones", String(-totalDeducciones)],
      [resumenMes.label, desarrolloActual.nombre, "Neto distribuible", String(resumenMes.totalDistribuible)],
    ];
    const csv = rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `resumen-${resumenMes.mes}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const {
    data,
    startGlobalIdx,
    endGlobalIdx,
    windowSize,
    canPan,
  } = React.useMemo(() => {
    const total = resumenHistorico.length;
    if (total === 0) {
      return {
        data: [] as ResumenPoolMes[],
        startGlobalIdx: 0,
        endGlobalIdx: 0,
        windowSize: 0,
        canPan: false,
      };
    }

    let desiredRadius = 6;
    if (rango === "3m") desiredRadius = 1;
    else if (rango === "6m") desiredRadius = 3;
    else if (rango === "12m") desiredRadius = 6;
    else if (rango === "all") desiredRadius = 11;
    else if (rango.startsWith("year-")) desiredRadius = 5;
    else if (rango === "custom") {
      const rawFrom = resumenHistorico.findIndex((r) => r.mes === customFrom);
      const rawTo = resumenHistorico.findIndex((r) => r.mes === customTo);
      const iFrom = rawFrom >= 0 ? rawFrom : 0;
      const iTo = rawTo >= 0 ? rawTo : total - 1;
      desiredRadius = Math.max(1, Math.floor(Math.abs(iTo - iFrom) / 2));
    }

    const foundCenter = resumenHistorico.findIndex(
      (r) => r.mes === selectedMes,
    );
    const centerIdx = foundCenter >= 0 ? foundCenter : 0;

    let startG: number;
    let endG: number;
    if (centerIdx === 0) {
      const win = Math.min(desiredRadius * 2 + 1, total);
      startG = 0;
      endG = win;
    } else if (centerIdx === total - 1) {
      const win = Math.min(desiredRadius * 2 + 1, total);
      startG = Math.max(0, total - win);
      endG = total;
    } else {
      const effectiveRadius = Math.max(
        1,
        Math.min(desiredRadius, centerIdx, total - 1 - centerIdx),
      );
      startG = centerIdx - effectiveRadius;
      endG = centerIdx + effectiveRadius + 1;
    }

    const sliced = resumenHistorico.slice(startG, endG);
    return {
      data: sliced,
      startGlobalIdx: startG,
      endGlobalIdx: endG,
      windowSize: sliced.length,
      canPan: total > 1,
    };
  }, [resumenHistorico, rango, selectedMes, customFrom, customTo]);

  const W = Math.max(320, chartWidth);
  const svgH = isFullscreen ? chartHeight : H;
  const padRight = isFullscreen ? 0 : PAD.right;
  const minVal = Math.min(
    0,
    ...data.map((d) => (showNeto ? d.totalDistribuible : 0)),
  );
  const maxVal = Math.max(
    1,
    ...data.map((d) =>
      Math.max(
        showIngresos ? d.cobradoNeto : 0,
        showGastos ? d.totalDeducciones : 0,
        showNeto ? d.totalDistribuible : 0,
      ),
    ),
  );
  const valRange = Math.max(1, maxVal - minVal);
  const innerW = W - PAD.left - padRight;
  const innerH = svgH - PAD.top - PAD.bottom;
  const insetX = data.length <= 3 ? Math.round(innerW * 0.1) : 22;
  const plotLeft = PAD.left + insetX;
  const plotRight = W - padRight - insetX;
  const plotW = Math.max(1, plotRight - plotLeft);
  const xAt = (i: number) =>
    plotLeft + (data.length <= 1 ? plotW / 2 : (i / (data.length - 1)) * plotW);
  const yAt = (v: number) =>
    PAD.top + innerH - ((v - minVal) / valRange) * innerH;
  const focusHalfW = Math.min(
    28,
    Math.max(18, (data.length > 1 ? innerW / (data.length - 1) : innerW) * 0.42),
  );
  const spansMultipleYears =
    data.length > 1 &&
    data[0].mes.slice(0, 4) !== data[data.length - 1].mes.slice(0, 4);
  const showYearSuffix = spansMultipleYears || data.length > 12;
  const pillW = showYearSuffix ? 50 : 40;

  const pts1 = data.map((d, i) => ({ x: xAt(i), y: yAt(d.cobradoNeto) }));
  const pts2 = data.map((d, i) => ({ x: xAt(i), y: yAt(d.totalDistribuible) }));
  const pts3 = data.map((d, i) => ({ x: xAt(i), y: yAt(d.totalDeducciones) }));

  const prevNeighbor =
    startGlobalIdx > 0 ? resumenHistorico[startGlobalIdx - 1] : null;
  const nextNeighbor =
    endGlobalIdx < resumenHistorico.length
      ? resumenHistorico[endGlobalIdx]
      : null;

  const extendToEdges = (
    pts: { x: number; y: number }[],
    leftVal: number | null,
    rightVal: number | null,
  ) => {
    if (pts.length === 0) return [];
    const leftY =
      leftVal !== null ? (yAt(leftVal) + pts[0].y) / 2 : pts[0].y;
    const rightY =
      rightVal !== null
        ? (yAt(rightVal) + pts[pts.length - 1].y) / 2
        : pts[pts.length - 1].y;
    return [
      { x: PAD.left, y: leftY },
      ...pts,
      { x: W - padRight, y: rightY },
    ];
  };
  const extPts1 = extendToEdges(
    pts1,
    prevNeighbor ? prevNeighbor.cobradoNeto : null,
    nextNeighbor ? nextNeighbor.cobradoNeto : null,
  );
  const extPts2 = extendToEdges(
    pts2,
    prevNeighbor ? prevNeighbor.totalDistribuible : null,
    nextNeighbor ? nextNeighbor.totalDistribuible : null,
  );
  const extPts3 = extendToEdges(
    pts3,
    prevNeighbor ? prevNeighbor.totalDeducciones : null,
    nextNeighbor ? nextNeighbor.totalDeducciones : null,
  );
  const baseY = yAt(0);

  const dragStartSelIdxRef = React.useRef<number>(0);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canPan || e.button !== 0) return;
    dragStartXRef.current = e.clientX;
    const selIdx = resumenHistorico.findIndex((r) => r.mes === selectedMes);
    dragStartSelIdxRef.current = selIdx >= 0 ? selIdx : 0;
    didDragRef.current = false;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartXRef.current === null) return;
    const dx = e.clientX - dragStartXRef.current;
    if (!didDragRef.current) {
      if (Math.abs(dx) <= 5) return;
      didDragRef.current = true;
      setIsDragging(true);
      setHover(null);
      setTooltipMes(null);
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    const stepPx = Math.max(36, Math.min(120, plotW / Math.max(2, windowSize - 1)));
    const deltaMonths = -Math.round(dx / stepPx);
    const total = resumenHistorico.length;
    if (total > 0) {
      const nextSelIdx = Math.min(
        total - 1,
        Math.max(0, dragStartSelIdxRef.current + deltaMonths),
      );
      const nextMes = resumenHistorico[nextSelIdx]?.mes;
      if (nextMes && nextMes !== selectedMes) {
        setSelectedMes(nextMes);
      }
    }
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartXRef.current === null) return;
    dragStartXRef.current = null;
    setIsDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const selectAndCenterMes = (mesId: MesPool) => {
    setSelectedMes(mesId);
    if (isFullscreenChrome) {
      setTooltipMes((prev) => (prev === mesId ? null : mesId));
    } else {
      setTooltipMes(null);
    }
  };

  const areaPath = (pts: { x: number; y: number }[]) =>
    pts.length < 2
      ? ""
      : `${linearPath(pts)} L${pts[pts.length - 1].x},${baseY} L${pts[0].x},${baseY} Z`;

  const gridLines = [0, 0.33, 0.66, 1].map((f) => {
    const val = minVal + valRange * f;
    return {
      y: yAt(val),
      label: formatCompact(val),
    };
  });

  const selectedIdx = data.findIndex((d) => d.mes === selectedMes);

  const renderPointValueLabels = (i: number) => {
    const d = data[i];
    if (!d) return null;
    const ptIng = pts1[i];
    const ptNet = pts2[i];
    const ptGas = pts3[i];
    const gastosCollidesIng =
      showIngresos && Math.abs(ptGas.y - ptIng.y) < 15;
    const gastosCollidesNet =
      showNeto && Math.abs(ptGas.y - ptNet.y) < 15;
    const isSelected = i === selectedIdx;

    return (
      <g key={`vals-${d.mes}`} pointerEvents="none">
        {showIngresos && d.cobradoNeto > 0 && (
          <text
            x={ptIng.x}
            y={Math.max(14, ptIng.y - 10)}
            textAnchor="middle"
            fontSize={isSelected ? 10.5 : 9}
            fontWeight={isSelected ? 600 : 500}
            fill={isSelected ? "#101828" : "#98a2b3"}
          >
            {formatCompact(d.cobradoNeto)}
          </text>
        )}
        {showGastos &&
          d.totalDeducciones > 0 &&
          !gastosCollidesIng &&
          !gastosCollidesNet && (
            <text
              x={ptGas.x}
              y={Math.max(14, ptGas.y - 9)}
              textAnchor="middle"
              fontSize={isSelected ? 10.5 : 9}
              fontWeight={isSelected ? 600 : 500}
              fill={isSelected ? "#475467" : "#98a2b3"}
            >
              {formatCompact(d.totalDeducciones)}
            </text>
          )}
        {showNeto && d.totalDistribuible !== 0 && (
          <text
            x={ptNet.x}
            y={Math.max(14, ptNet.y - (isSelected ? 13 : 10))}
            textAnchor="middle"
            fontSize={isSelected ? 10.5 : 9}
            fontWeight={isSelected ? 600 : 500}
            fill={
              isSelected
                ? d.totalDistribuible >= 0
                  ? "#047857"
                  : "#be123c"
                : "#98a2b3"
            }
          >
            {formatCompact(d.totalDistribuible)}
          </text>
        )}
      </g>
    );
  };

  const currentMesKey = React.useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  }, []);

  React.useEffect(() => {
    if (tooltipMes === null) return;

    const handleMouseDown = (e: MouseEvent) => {
      if (
        chartContainerRef.current &&
        !chartContainerRef.current.contains(e.target as Node)
      ) {
        setTooltipMes(null);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setTooltipMes(null);
      }
    };

    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [tooltipMes]);

  const tooltipIdx = tooltipMes
    ? data.findIndex((d) => d.mes === tooltipMes)
    : -1;
  const hd = tooltipIdx !== -1 ? data[tooltipIdx] : null;
  const hdLabel = hd
    ? (MESES_POOL.find((m) => m.id === hd.mes)?.label ?? hd.label)
    : "";
  const hdCostos = hd
    ? hd.deduccionComercializadora +
      hd.deduccionFiduciario +
      hd.deduccionServiciosSeguros +
      hd.gastosExtraordinarios
    : 0;
  const hdCobranzaPct =
    hd && hd.facturadoTotal > 0
      ? Math.round((hd.cobradoNeto / hd.facturadoTotal) * 100)
      : 0;
  const hdMargenPct =
    hd && hd.cobradoNeto > 0
      ? ((hd.totalDistribuible / hd.cobradoNeto) * 100).toFixed(1)
      : "0.0";

  const tipLeftPct = tooltipIdx !== -1 ? (xAt(tooltipIdx) / W) * 100 : 0;
  const flip = tipLeftPct > 60;
  const selectedMonthShort =
    MONTH_NAMES_SHORT[Number(selectedMes.slice(5, 7)) - 1] ??
    resumenMes.label.split(" ")[0].slice(0, 3);
  const selectedMesTag = `${selectedMonthShort} ${selectedMes.slice(2, 4)}`;

  return (
    <>
      <div
        ref={placeholderRef}
        style={placeholderHeight !== null ? { height: placeholderHeight } : undefined}
      >
        {isFullscreen && (
          <div
            aria-hidden="true"
            onClick={closeFullscreen}
            className={`fixed inset-0 z-40 bg-[#101828]/25 transition-opacity duration-300 ${
              fsPhase === "open" || (fsPhase === "entering" && fsBackdropVisible)
                ? "opacity-100"
                : "opacity-0"
            }`}
          />
        )}
        <section
          ref={sectionRef}
          style={fsStyle ?? undefined}
          className={
            fsPhase === "idle"
              ? "w-full rounded-xl border border-[#e4e7ec] bg-white p-5"
              : fsPhase === "open"
                ? "fixed inset-0 z-50 flex flex-col bg-white p-0"
                : "fixed z-50 flex flex-col overflow-hidden border border-[#e4e7ec] bg-white p-0 transition-[top,left,width,height,border-radius] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
          }
        >
        <div
          className={
            isFullscreen
              ? "flex flex-col gap-3 border-b border-[#e4e7ec] px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              : "mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
          }
        >
          <div className="flex items-center gap-2">
            <span className="font-heading text-base font-semibold tracking-tight text-[#101828]">
              {selectedMesTag}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5">
            <div
              role="group"
              aria-label="Rangos rapidos de fechas"
              className="inline-flex min-h-9 flex-wrap items-center rounded-lg border border-[#e4e7ec] bg-[#f9fafb] p-0.5 text-xs"
            >
              {(
                [
                  { id: "3m", label: "3M" },
                  { id: "6m", label: "6M" },
                  { id: "12m", label: "12M" },
                  ...availableYears.map((yr) => ({
                    id: `year-${yr}` as Rango,
                    label: yr,
                  })),
                  { id: "all", label: "Todo" },
                ] as Array<{ id: Rango; label: string }>
              ).map((item) => {
                const active = rango === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setRango(item.id);
                      if (item.id.startsWith("year-")) {
                        const yr = item.id.slice(5);
                        if (!selectedMes.startsWith(`${yr}-`)) {
                          const midTarget =
                            resumenHistorico.find((r) => r.mes === `${yr}-07`) ??
                            resumenHistorico.find((r) =>
                              r.mes.startsWith(`${yr}-`),
                            );
                          if (midTarget) setSelectedMes(midTarget.mes);
                        }
                      }
                      setHover(null);
                      setTooltipMes(null);
                    }}
                    className={`inline-flex h-[30px] items-center rounded-md px-2.5 font-medium transition-colors ${
                      active
                        ? "bg-white text-[#101828] shadow-xs"
                        : "text-[#667085] hover:text-[#344054]"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            {(() => {
              const activeFrom =
                rango === "custom" ? customFrom : (data[0]?.mes ?? customFrom);
              const activeTo =
                rango === "custom"
                  ? customTo
                  : (data[data.length - 1]?.mes ?? customTo);
              const fromLabel =
                MESES_POOL.find((m) => m.id === activeFrom)?.shortLabel ??
                activeFrom;
              const toLabel =
                MESES_POOL.find((m) => m.id === activeTo)?.shortLabel ??
                activeTo;
              const calYearIdx = availableYears.indexOf(calYear);
              const canPrevYear = calYearIdx > 0;
              const canNextYear =
                calYearIdx >= 0 && calYearIdx < availableYears.length - 1;

              const previewStart = pendingStart
                ? hoverMes && hoverMes < pendingStart
                  ? hoverMes
                  : pendingStart
                : activeFrom;
              const previewEnd = pendingStart
                ? hoverMes && hoverMes > pendingStart
                  ? hoverMes
                  : pendingStart
                : activeTo;

              return (
                <div ref={calRef} className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      if (!calOpen) {
                        const yr = activeFrom.slice(0, 4);
                        if (availableYears.includes(yr)) setCalYear(yr);
                        setPendingStart(null);
                        setHoverMes(null);
                      }
                      setCalOpen((v) => !v);
                    }}
                    aria-expanded={calOpen}
                    aria-label="Seleccionar rango de meses"
                    className={`inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-xs font-medium transition-colors ${
                      calOpen || rango === "custom"
                        ? "border-[#465fff] bg-[#ecf3ff]/40 text-[#101828]"
                        : "border-[#e4e7ec] bg-white text-[#344054] hover:border-[#d0d5dd]"
                    }`}
                  >
                    <Calendar className="h-3.5 w-3.5 shrink-0 text-[#667085]" />
                    <span className="tabular-nums">
                      {fromLabel} a {toLabel}
                    </span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 text-[#98a2b3] transition-transform ${
                        calOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  {calOpen && (
                    <div className="absolute top-full right-0 z-40 mt-1.5 w-[272px] rounded-xl border border-[#e4e7ec] bg-white p-3.5 shadow-theme-lg">
                      <div className="mb-3 flex items-center justify-between">
                        <button
                          type="button"
                          disabled={!canPrevYear}
                          onClick={() => {
                            if (canPrevYear) {
                              setCalYear(availableYears[calYearIdx - 1]);
                            }
                          }}
                          aria-label="Año anterior"
                          className="rounded-lg p-1 text-[#475467] transition-colors hover:bg-[#f2f4f7] disabled:opacity-30"
                        >
                          <ChevronLeft className="h-4 w-4" />
                        </button>
                        <span className="text-xs font-semibold text-[#101828]">
                          {calYear}
                        </span>
                        <button
                          type="button"
                          disabled={!canNextYear}
                          onClick={() => {
                            if (canNextYear) {
                              setCalYear(availableYears[calYearIdx + 1]);
                            }
                          }}
                          aria-label="Año siguiente"
                          className="rounded-lg p-1 text-[#475467] transition-colors hover:bg-[#f2f4f7] disabled:opacity-30"
                        >
                          <ChevronRight className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-3 gap-1.5">
                        {MONTH_NAMES_SHORT.map((shortName, mIdx) => {
                          const mesId = `${calYear}-${String(mIdx + 1).padStart(2, "0")}`;
                          const exists = MESES_POOL.some((m) => m.id === mesId);
                          const isEndpoint =
                            mesId === previewStart || mesId === previewEnd;
                          const inRange =
                            mesId > previewStart && mesId < previewEnd;

                          return (
                            <button
                              key={mesId}
                              type="button"
                              disabled={!exists}
                              onMouseEnter={() => {
                                if (pendingStart) setHoverMes(mesId);
                              }}
                              onClick={() => {
                                if (!pendingStart) {
                                  setPendingStart(mesId);
                                  setHoverMes(mesId);
                                  return;
                                }
                                const nextFrom =
                                  mesId < pendingStart ? mesId : pendingStart;
                                const nextTo =
                                  mesId > pendingStart ? mesId : pendingStart;
                                setCustomFrom(nextFrom);
                                setCustomTo(nextTo);
                                setRango("custom");
                                const iF = resumenHistorico.findIndex(
                                  (r) => r.mes === nextFrom,
                                );
                                const iT = resumenHistorico.findIndex(
                                  (r) => r.mes === nextTo,
                                );
                                if (iF >= 0 && iT >= 0) {
                                  const mid =
                                    resumenHistorico[Math.floor((iF + iT) / 2)];
                                  if (mid) setSelectedMes(mid.mes);
                                }
                                setHover(null);
                                setTooltipMes(null);
                                setPendingStart(null);
                                setHoverMes(null);
                                setCalOpen(false);
                              }}
                              className={`rounded-lg py-1.5 text-xs font-medium transition-colors disabled:opacity-30 ${
                                isEndpoint
                                  ? "bg-[#465fff] text-white"
                                  : inRange
                                    ? "bg-[#ecf3ff] text-[#465fff]"
                                    : "text-[#344054] hover:bg-[#f2f4f7]"
                              }`}
                            >
                              {shortName}
                            </button>
                          );
                        })}
                      </div>

                      <p className="mt-2.5 border-t border-[#f2f4f7] pt-2 text-center text-[11px] text-[#667085]">
                        {pendingStart
                          ? "Elegi mes de fin"
                          : "Elegi mes de inicio"}
                      </p>
                    </div>
                  )}
                </div>
              );
            })()}

            <ToolbarActionsButton
              label="Acciones"
              items={[
                {
                  label: "Cargar liquidacion",
                  icon: <Plus className="h-4 w-4" />,
                  href: "/liquidacion/nueva",
                  variant: "primary",
                },
                {
                  label: "Enviar liquidacion por mail",
                  icon: <Mail className="h-4 w-4" />,
                  separated: true,
                  onClick: () => {
                    setMailSimulado(false);
                    setMailModalOpen(true);
                  },
                },
                {
                  label: "Automatizaciones",
                  icon: <Zap className="h-4 w-4" />,
                  onClick: () => setAutoModalOpen(true),
                },
                {
                  label: "Exportar resumen (CSV)",
                  icon: <Download className="h-4 w-4" />,
                  separated: true,
                  onClick: handleExportCsv,
                },
              ]}
            />

            <button
              type="button"
              onClick={() => (isFullscreenChrome ? closeFullscreen() : openFullscreen())}
              title={isFullscreenChrome ? "Salir de pantalla completa" : "Pantalla completa"}
              aria-label={isFullscreenChrome ? "Salir de pantalla completa" : "Pantalla completa"}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#e4e7ec] bg-white text-[#475467] transition-colors hover:bg-[#f9fafb] hover:text-[#101828]"
            >
              {isFullscreenChrome ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div
          ref={chartContainerRef}
          className={`relative w-full select-none touch-none ${
            isFullscreen ? "flex-1 min-h-0 px-4 pt-3" : ""
          } ${canPan ? (isDragging ? "cursor-grabbing" : "cursor-grab") : ""}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onMouseLeave={() => {
            setHover(null);
            if (!didDragRef.current) {
              dragStartXRef.current = null;
            }
          }}
        >
          <svg
            viewBox={`0 0 ${W} ${svgH}`}
            style={{ height: svgH }}
            className="block w-full"
            role="img"
            aria-label="Grafico de area de ingresos cobrados y neto distribuible"
          >
            {gridLines.map((g) => (
              <g key={g.y}>
                <line
                  x1={PAD.left}
                  x2={W - padRight}
                  y1={g.y}
                  y2={g.y}
                  stroke="#f2f4f7"
                  strokeWidth={1}
                  strokeDasharray="4 4"
                />
                <text
                  x={PAD.left - 8}
                  y={g.y + 4}
                  textAnchor="end"
                  fontSize={11}
                  fill="#98a2b3"
                >
                  {g.label}
                </text>
              </g>
            ))}

            {showIngresos && (
              <path d={areaPath(extPts1)} fill={C1} fillOpacity={0.08} />
            )}
            {showNeto && (
              <path d={areaPath(extPts2)} fill={C_NETO_POS} fillOpacity={0.13} />
            )}

            {data.map((d, i) => {
              if (i === selectedIdx) return null;
              return (
                <line
                  key={`vline-${d.mes}`}
                  x1={xAt(i)}
                  x2={xAt(i)}
                  y1={PAD.top}
                  y2={baseY}
                  stroke={hover === i ? "#98a2b3" : "#d0d5dd"}
                  strokeWidth={hover === i ? 1.25 : 1}
                  strokeDasharray="3 3"
                  pointerEvents="none"
                />
              );
            })}

            {showIngresos && (
              <path d={linearPath(extPts1)} fill="none" stroke={C1} strokeWidth={2} />
            )}
            {showGastos && (
              <path
                d={linearPath(extPts3)}
                fill="none"
                stroke={C3}
                strokeWidth={1.75}
                strokeDasharray="5 3"
              />
            )}
            {showNeto &&
              (data.some((d) => d.totalDistribuible < 0) ? (
                extPts2.slice(0, -1).map((p0, idx) => {
                  const p1 = extPts2[idx + 1];
                  const segNeg = p0.y > baseY + 0.01 || p1.y > baseY + 0.01;
                  return (
                    <line
                      key={`neto-seg-${idx}`}
                      x1={p0.x}
                      y1={p0.y}
                      x2={p1.x}
                      y2={p1.y}
                      stroke={segNeg ? C_NETO_NEG : C_NETO_POS}
                      strokeWidth={2}
                      strokeLinecap="round"
                    />
                  );
                })
              ) : (
                <path
                  d={linearPath(extPts2)}
                  fill="none"
                  stroke={C_NETO_POS}
                  strokeWidth={2}
                />
              ))}

            {data.map((d, i) => {
              if (i === selectedIdx) return null;
              const netoColor =
                data[i].totalDistribuible >= 0 ? C_NETO_POS : C_NETO_NEG;
              return (
                <g
                  key={`pts-${d.mes}`}
                  pointerEvents="none"
                  opacity={hover === i ? 1 : 0.72}
                >
                  {showIngresos && (
                    <circle
                      cx={pts1[i].x}
                      cy={pts1[i].y}
                      r={hover === i ? 4.5 : 3.25}
                      fill="#fff"
                      stroke={C1}
                      strokeWidth={2}
                    />
                  )}
                  {showGastos && (
                    <circle
                      cx={pts3[i].x}
                      cy={pts3[i].y}
                      r={hover === i ? 4 : 3}
                      fill="#fff"
                      stroke={C3}
                      strokeWidth={1.75}
                    />
                  )}
                  {showNeto && (
                    <circle
                      cx={pts2[i].x}
                      cy={pts2[i].y}
                      r={hover === i ? 4.5 : 3.25}
                      fill="#fff"
                      stroke={netoColor}
                      strokeWidth={2}
                    />
                  )}
                </g>
              );
            })}

            {(() => {
              const labelStep =
                data.length > 14 ? Math.ceil(data.length / 12) : 1;

              return data.map((_, i) => {
                if (i === selectedIdx || i % labelStep !== 0) return null;
                return renderPointValueLabels(i);
              });
            })()}

            {selectedIdx !== -1 && (() => {
              const cx = xAt(selectedIdx);
              const veilH = Math.max(baseY, PAD.top + innerH) + 4;
              const rightVeilX = Math.min(W - padRight, cx + focusHalfW);
              const netoColor =
                data[selectedIdx].totalDistribuible >= 0
                  ? C_NETO_POS
                  : C_NETO_NEG;

              return (
                <>
                  <rect
                    x={PAD.left}
                    y={0}
                    width={Math.max(0, cx - focusHalfW - PAD.left)}
                    height={veilH}
                    fill="#ffffff"
                    fillOpacity={0.55}
                    pointerEvents="none"
                  />
                  <rect
                    x={rightVeilX}
                    y={0}
                    width={Math.max(0, W - padRight - rightVeilX)}
                    height={veilH}
                    fill="#ffffff"
                    fillOpacity={0.55}
                    pointerEvents="none"
                  />
                  <line
                    x1={cx}
                    x2={cx}
                    y1={PAD.top}
                    y2={baseY}
                    stroke="#98a2b3"
                    strokeOpacity={0.35}
                    strokeWidth={1}
                    pointerEvents="none"
                  />
                  <g pointerEvents="none">
                    {showIngresos && (
                      <circle
                        cx={pts1[selectedIdx].x}
                        cy={pts1[selectedIdx].y}
                        r={5}
                        fill={C1}
                        stroke="#fff"
                        strokeWidth={2}
                      />
                    )}
                    {showGastos && (
                      <circle
                        cx={pts3[selectedIdx].x}
                        cy={pts3[selectedIdx].y}
                        r={4.5}
                        fill={C3}
                        stroke="#fff"
                        strokeWidth={2}
                      />
                    )}
                    {showNeto && (
                      <>
                        <circle
                          cx={pts2[selectedIdx].x}
                          cy={pts2[selectedIdx].y}
                          r={9}
                          fill={netoColor}
                          fillOpacity={0.14}
                        />
                        <circle
                          cx={pts2[selectedIdx].x}
                          cy={pts2[selectedIdx].y}
                          r={5}
                          fill={netoColor}
                          stroke="#fff"
                          strokeWidth={2}
                        />
                      </>
                    )}
                  </g>
                </>
              );
            })()}

            {selectedIdx !== -1 && renderPointValueLabels(selectedIdx)}

            {(() => {
              const minLabelWidth = showYearSuffix ? 54 : 44;
              const maxTicks = Math.max(2, Math.floor(innerW / minLabelWidth));
              const step =
                data.length <= maxTicks ? 1 : Math.ceil(data.length / maxTicks);

              return data.map((d, i) => {
                const isSelected = d.mes === selectedMes;
                const isCurrent = d.mes === currentMesKey;
                if (i % step !== 0 && !isCurrent && !isSelected) return null;
                const shortMonth = d.label.split(" ")[0].slice(0, 3);
                const axisLabel = showYearSuffix
                  ? `${shortMonth} ${d.mes.slice(2, 4)}`
                  : shortMonth;
                return (
                  <g key={d.mes} pointerEvents="none">
                    {isSelected && (
                      <rect
                        x={xAt(i) - pillW / 2}
                        y={svgH - 18}
                        width={pillW}
                        height={17}
                        rx={8.5}
                        fill="#101828"
                      />
                    )}
                    {isCurrent && !isSelected && (
                      <rect
                        x={xAt(i) - pillW / 2}
                        y={svgH - 18}
                        width={pillW}
                        height={17}
                        rx={8.5}
                        fill="#f2f4f7"
                        stroke="#e4e7ec"
                        strokeWidth={1}
                      />
                    )}
                    <text
                      x={xAt(i)}
                      y={svgH - 6}
                      textAnchor="middle"
                      fontSize={11}
                      fontWeight={isSelected ? 700 : isCurrent ? 600 : 400}
                      fill={
                        isSelected
                          ? "#ffffff"
                          : isCurrent
                            ? "#344054"
                            : selectedIdx !== -1
                              ? "#98a2b3"
                              : "#667085"
                      }
                    >
                      {axisLabel}
                    </text>
                  </g>
                );
              });
            })()}

            {data.map((d, i) => {
              const prevX = i === 0 ? PAD.left : (xAt(i - 1) + xAt(i)) / 2;
              const nextX =
                i === data.length - 1
                  ? W - padRight
                  : (xAt(i) + xAt(i + 1)) / 2;
              const fullLabel =
                MESES_POOL.find((m) => m.id === d.mes)?.label ?? d.label;

              return (
                <rect
                  key={d.mes}
                  x={prevX}
                  y={PAD.top}
                  width={Math.max(1, nextX - prevX)}
                  height={svgH - PAD.top}
                  fill="transparent"
                  className={`outline-none ${
                    isDragging
                      ? "cursor-grabbing"
                      : canPan
                        ? "cursor-grab"
                        : "cursor-pointer"
                  }`}
                  role="button"
                  tabIndex={0}
                  aria-pressed={d.mes === selectedMes}
                  aria-label={`Seleccionar ${fullLabel}`}
                  onMouseEnter={() => {
                    if (!isDragging) setHover(i);
                  }}
                  onClick={() => {
                    if (didDragRef.current) {
                      didDragRef.current = false;
                      return;
                    }
                    selectAndCenterMes(d.mes as MesPool);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      selectAndCenterMes(d.mes as MesPool);
                    }
                  }}
                />
              );
            })}
          </svg>

          {isFullscreenChrome && hd && (
            <div
              className="pointer-events-none absolute top-1/2 z-30 w-48 -translate-y-1/2 rounded-xl border border-[#e4e7ec] bg-white p-2.5 shadow-lg"
              style={{
                left: `${tipLeftPct}%`,
                transform: flip
                  ? "translateX(calc(-100% - 12px))"
                  : "translateX(12px)",
              }}
            >
              <div className="mb-1.5 flex items-center justify-between border-b border-[#f2f4f7] pb-1">
                <span className="text-[11px] font-medium text-[#101828]">
                  {hdLabel}
                </span>
                <span className="text-[10px] font-medium text-[#667085]">
                  {hdCobranzaPct}% cob.
                </span>
              </div>

              <div className="space-y-1 text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="h-3 w-[3px] rounded-full"
                      style={{ backgroundColor: C1 }}
                    />
                    <span className="text-[#667085]">Ingresos cobrados</span>
                  </div>
                  <span className="font-medium tabular-nums text-[#101828]">
                    {formatArs(hd.cobradoNeto)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="h-3 w-[3px] rounded-full"
                      style={{ backgroundColor: C3 }}
                    />
                    <span className="text-[#667085]">Costos</span>
                  </div>
                  <span className="font-medium tabular-nums text-[#101828]">
                    {formatArs(hdCostos)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="h-3 w-[3px] rounded-full"
                      style={{
                        backgroundColor:
                          hd.totalDistribuible >= 0 ? C_NETO_POS : C_NETO_NEG,
                      }}
                    />
                    <span className="text-[#667085]">Neto distribuible</span>
                  </div>
                  <span
                    className="font-medium tabular-nums"
                    style={{
                      color:
                        hd.totalDistribuible >= 0 ? C_NETO_POS : C_NETO_NEG,
                    }}
                  >
                    {formatArs(hd.totalDistribuible)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-[#f2f4f7] pt-1 text-[10px] text-[#667085]">
                  <span>Margen neto</span>
                  <span className="font-medium tabular-nums text-[#101828]">
                    {hdMargenPct}%
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        <div
          className={
            isFullscreen
              ? "flex flex-wrap items-center justify-center gap-5 border-t border-[#f2f4f7] py-2.5 text-xs text-[#667085]"
              : "mt-2 flex flex-wrap items-center justify-center gap-5 text-xs text-[#667085]"
          }
        >
          <button
            type="button"
            onClick={() => toggleSeries("ingresos")}
            aria-pressed={showIngresos}
            className={`flex cursor-pointer items-center gap-1.5 transition-opacity ${
              showIngresos ? "opacity-100" : "opacity-40 line-through"
            }`}
          >
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: C1 }}
            />
            Ingresos cobrados
          </button>
          <button
            type="button"
            onClick={() => toggleSeries("gastos")}
            aria-pressed={showGastos}
            className={`flex cursor-pointer items-center gap-1.5 transition-opacity ${
              showGastos ? "opacity-100" : "opacity-40 line-through"
            }`}
          >
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: C3 }}
            />
            Gastos y deducciones
          </button>
          <button
            type="button"
            onClick={() => toggleSeries("neto")}
            aria-pressed={showNeto}
            className={`flex cursor-pointer items-center gap-1.5 transition-opacity ${
              showNeto ? "opacity-100" : "opacity-40 line-through"
            }`}
          >
            <span
              className="h-2 w-2 rounded-full"
              style={{
                backgroundColor:
                  resumenMes.totalDistribuible >= 0 ? C_NETO_POS : C_NETO_NEG,
              }}
            />
            Neto distribuible
          </button>
        </div>
        </section>
      </div>

      {mailModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#101828]/50 p-4"
          onClick={() => setMailModalOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-xl border border-[#e4e7ec] bg-white shadow-theme-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#e4e7ec] px-5 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-heading text-base font-medium text-[#101828]">
                    Enviar liquidacion por mail
                  </h2>
                  <span className="rounded-full border border-[#e4e7ec] bg-[#f9fafb] px-2 py-0.5 text-[11px] font-medium text-[#667085]">
                    Modo demo
                  </span>
                </div>
                <p className="text-xs text-[#667085]">
                  Vista previa de envio a inversores de {desarrolloActual.nombreCorto}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMailModalOpen(false)}
                className="rounded-lg p-1.5 text-[#667085] hover:bg-gray-100 hover:text-[#101828]"
                aria-label="Cerrar modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 p-5">
              <div className="space-y-2.5 rounded-xl border border-[#e4e7ec] bg-[#f9fafb]/60 p-4 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#667085]">Destinatarios</span>
                  <span className="font-medium text-[#101828]">
                    {inversoresLiquidacion.length} inversores del pool ({desarrolloActual.nombreCorto})
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#667085]">Asunto</span>
                  <span className="font-medium text-[#101828]">
                    Liquidacion Pool {resumenMes.label} ({desarrolloActual.nombreCorto})
                  </span>
                </div>
                <div className="border-t border-[#e4e7ec] pt-2.5">
                  <p className="mb-1.5 font-medium text-[#344054]">
                    Resumen incluido en el correo:
                  </p>
                  <div className="flex items-center justify-between text-[#667085]">
                    <span>Ingresos cobrados</span>
                    <span className="font-medium tabular-nums text-[#101828]">
                      {formatArs(resumenMes.cobradoNeto)}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[#667085]">
                    <span>Neto distribuible</span>
                    <span className="font-semibold tabular-nums text-[#465fff]">
                      {formatArs(resumenMes.totalDistribuible)}
                    </span>
                  </div>
                </div>
              </div>

              {mailSimulado && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs font-medium text-emerald-700">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>
                    Simulacion completada: se preparo el envio demo para{" "}
                    {inversoresLiquidacion.length} inversores (sin envio real).
                  </span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 border-t border-[#e4e7ec] pt-4">
                <ActionButton
                  variant="outline"
                  size="sm"
                  onClick={() => setMailModalOpen(false)}
                >
                  Cerrar
                </ActionButton>
                <ActionButton
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    marcarMailEnviadoMes(resumenMes.mes);
                    setMailSimulado(true);
                  }}
                >
                  Simular envio
                </ActionButton>
              </div>
            </div>
          </div>
        </div>
      )}

      <AutomatizacionesModal
        open={autoModalOpen}
        desarrolloNombre={desarrolloActual.nombreCorto}
        config={autoConfig}
        onClose={() => setAutoModalOpen(false)}
        onSave={(nextConfig) => {
          setAutoConfig(nextConfig);
          setAutoModalOpen(false);
          showToast("Automatizaciones del pool actualizadas.");
        }}
      />

      <FloatingToast message={toastMsg} onClose={() => setToastMsg(null)} />
    </>
  );
}
