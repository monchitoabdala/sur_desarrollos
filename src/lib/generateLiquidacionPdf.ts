import { jsPDF } from "jspdf";
import type { ResumenPoolMes } from "@/context/SurDataContext";
import type {
  ConfiguracionDeducciones,
  EstadoPagoInversor,
} from "@/data/sur-mock";
import {
  LOS_SAUCES_LOGO_ASPECT_RATIO,
  LOS_SAUCES_LOGO_DATA_URL,
} from "@/lib/losSaucesLogoData";

export interface GastoExtraPdfItem {
  concepto: string;
  categoria?: string;
  depto?: string;
  monto: number;
}

export interface BuildLiquidacionPdfParams {
  desarrolloNombre: string;
  fideicomiso: string;
  ubicacion: string;
  resumen: ResumenPoolMes;
  deducciones: ConfiguracionDeducciones;
  inversorNombre: string;
  inversorEmail: string;
  banco: string;
  cbu: string;
  porcentajeTotal: number;
  unidadesLabel: string;
  montoLiquidarTotal: number;
  estadoPago: EstadoPagoInversor | string;
  mailType: "liquidacion" | "cobro";
  gastosExtraItems?: GastoExtraPdfItem[];
  pendienteCobrarMes?: number;
  comentarioAdicional?: string;
}

export interface BuildLiquidacionPdfResult {
  blob: Blob;
  fileName: string;
}

const PAGE_WIDTH = 210;
const MARGIN_X = 22;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2; // 166mm
const RIGHT_X = PAGE_WIDTH - MARGIN_X; // 188mm
const CENTER_X = PAGE_WIDTH / 2; // 105mm
const PAGE_CONTENT_BOTTOM_Y = 264;

const COLOR_INK: [number, number, number] = [16, 24, 40]; // #101828
const COLOR_SECONDARY: [number, number, number] = [71, 84, 103]; // #475467
const COLOR_MUTED: [number, number, number] = [102, 112, 133]; // #667085
const COLOR_SUBTLE: [number, number, number] = [152, 162, 179]; // #98a2b3
const COLOR_BORDER: [number, number, number] = [228, 231, 236]; // #e4e7ec
const COLOR_POSITIVE: [number, number, number] = [2, 122, 72]; // #027a48

function formatMoney(value: number): string {
  return `$${Math.round(value).toLocaleString("es-AR")}`;
}

function slugifyPart(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 48);
}

function formatEmissionDate(date: Date): string {
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();
  return `${day}/${month}/${year}`;
}

function fitText(doc: jsPDF, text: string, maxWidth: number): string {
  if (!text) return "";
  if (doc.getTextWidth(text) <= maxWidth) return text;
  const ellipsis = "...";
  let current = text;
  while (
    current.length > 1 &&
    doc.getTextWidth(`${current}${ellipsis}`) > maxWidth
  ) {
    current = current.slice(0, -1);
  }
  return `${current}${ellipsis}`;
}

function drawMinimalFooter(
  doc: jsPDF,
  pageNumber: number,
  totalPages: number,
  emissionDate: string,
): void {
  const lineY = 274;
  doc.setDrawColor(...COLOR_BORDER);
  doc.setLineWidth(0.25);
  doc.line(MARGIN_X, lineY, RIGHT_X, lineY);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...COLOR_MUTED);
  doc.text(`Emitido el ${emissionDate}`, MARGIN_X, 280);

  doc.text(`${pageNumber} / ${totalPages}`, RIGHT_X, 280, {
    align: "right",
  });
}

function drawMinimalHeader(
  doc: jsPDF,
  params: BuildLiquidacionPdfParams,
): void {
  const logoH = 9;
  const logoW = logoH * LOS_SAUCES_LOGO_ASPECT_RATIO;
  doc.addImage(LOS_SAUCES_LOGO_DATA_URL, "PNG", MARGIN_X, 14, logoW, logoH);

  const periodLabel = params.resumen.mes || params.resumen.label;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...COLOR_INK);
  doc.text(
    fitText(doc, `Pool de Rentas · ${periodLabel}`, 110),
    RIGHT_X,
    17.5,
    { align: "right" },
  );

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...COLOR_MUTED);
  doc.text(fitText(doc, params.inversorNombre, 110), RIGHT_X, 22.2, {
    align: "right",
  });

  doc.setDrawColor(...COLOR_BORDER);
  doc.setLineWidth(0.25);
  doc.line(MARGIN_X, 27, RIGHT_X, 27);
}

function drawPageOne(
  doc: jsPDF,
  params: BuildLiquidacionPdfParams,
): void {
  const {
    desarrolloNombre,
    fideicomiso,
    ubicacion,
    resumen,
    inversorNombre,
    porcentajeTotal,
    unidadesLabel,
    montoLiquidarTotal,
    estadoPago,
    mailType,
  } = params;

  // Logo oficial de Los Sauces centrado
  const logoH = 28;
  const logoW = logoH * LOS_SAUCES_LOGO_ASPECT_RATIO;
  const logoX = (PAGE_WIDTH - logoW) / 2;
  const logoY = 42;
  doc.addImage(LOS_SAUCES_LOGO_DATA_URL, "PNG", logoX, logoY, logoW, logoH);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...COLOR_MUTED);
  doc.text("Sur Desarrollos · Pool de Rentas", CENTER_X, 78, {
    align: "center",
  });

  // Separador corto y fino centrado
  doc.setDrawColor(...COLOR_BORDER);
  doc.setLineWidth(0.35);
  doc.line(CENTER_X - 14, 88, CENTER_X + 14, 88);

  // Título protagonista centrado y período
  const mainTitle =
    mailType === "cobro" ? "Confirmación de Cobro" : "Liquidación Mensual";
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.setTextColor(...COLOR_INK);
  doc.text(mainTitle, CENTER_X, 108, { align: "center" });

  const periodText = resumen.mes || resumen.label;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(17);
  doc.setTextColor(...COLOR_SECONDARY);
  doc.text(fitText(doc, periodText, CONTENT_WIDTH), CENTER_X, 119, {
    align: "center",
  });

  // Subtítulo limpio con desarrollo, fideicomiso y ubicación
  let y = 138;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(...COLOR_INK);
  doc.text(fitText(doc, desarrolloNombre, CONTENT_WIDTH), CENTER_X, y, {
    align: "center",
  });

  y += 6;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...COLOR_SECONDARY);
  doc.text(fitText(doc, fideicomiso, CONTENT_WIDTH), CENTER_X, y, {
    align: "center",
  });

  if (ubicacion) {
    y += 5.5;
    doc.setFontSize(8.5);
    doc.setTextColor(...COLOR_MUTED);
    doc.text(fitText(doc, ubicacion, CONTENT_WIDTH), CENTER_X, y, {
      align: "center",
    });
  }

  // Bloque inferior/medio minimalista y aireado
  const blockTop = 194;
  const blockBottom = 234;
  doc.setDrawColor(...COLOR_BORDER);
  doc.setLineWidth(0.3);
  doc.line(MARGIN_X, blockTop, RIGHT_X, blockTop);
  doc.line(MARGIN_X, blockBottom, RIGHT_X, blockBottom);

  // Columna izquierda: Inversor
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(...COLOR_MUTED);
  doc.text("INVERSOR", MARGIN_X, blockTop + 11);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(...COLOR_INK);
  doc.text(fitText(doc, inversorNombre, 88), MARGIN_X, blockTop + 19.5);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.8);
  doc.setTextColor(...COLOR_SECONDARY);
  doc.text(
    fitText(doc, `${unidadesLabel} · ${porcentajeTotal}%`, 88),
    MARGIN_X,
    blockTop + 26.5,
  );

  // Columna derecha: Monto a liquidar
  const isPaid = String(estadoPago).toLowerCase() === "pagado";
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(...COLOR_MUTED);
  doc.text("MONTO A LIQUIDAR", RIGHT_X, blockTop + 11, { align: "right" });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(...COLOR_INK);
  doc.text(
    fitText(doc, formatMoney(montoLiquidarTotal), 72),
    RIGHT_X,
    blockTop + 20.5,
    { align: "right" },
  );

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...(isPaid ? COLOR_POSITIVE : COLOR_MUTED));
  doc.text(`Estado: ${String(estadoPago)}`, RIGHT_X, blockTop + 27, {
    align: "right",
  });

  const pendiente = params.pendienteCobrarMes ?? 0;
  if (pendiente > 0) {
    const noteY = blockBottom + 9;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...COLOR_MUTED);
    doc.text(
      fitText(
        doc,
        `Pendiente a cobrar del mes (no percibido aún): ${formatMoney(pendiente)}`,
        CONTENT_WIDTH,
      ),
      MARGIN_X,
      noteY,
    );
  }
}

function drawPageTwo(
  doc: jsPDF,
  params: BuildLiquidacionPdfParams,
): void {
  const {
    resumen,
    deducciones,
    banco,
    cbu,
    porcentajeTotal,
    montoLiquidarTotal,
    estadoPago,
    gastosExtraItems,
  } = params;

  doc.addPage();
  drawMinimalHeader(doc, params);

  let y = 40;

  // 1. Resumen del Pool (Criterio Percibido)
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(...COLOR_INK);
  doc.text("Resumen del Pool", MARGIN_X, y);

  y += 5.5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...COLOR_MUTED);
  doc.text("Criterio percibido sobre ingresos efectivamente cobrados", MARGIN_X, y);

  y += 9;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(...COLOR_SUBTLE);
  doc.text("CONCEPTO", MARGIN_X, y);
  doc.text("IMPORTE", RIGHT_X, y, { align: "right" });

  y += 3;
  doc.setDrawColor(...COLOR_BORDER);
  doc.setLineWidth(0.3);
  doc.line(MARGIN_X, y, RIGHT_X, y);

  const poolRows: {
    concepto: string;
    importe: string;
    isTotal?: boolean;
    subItems?: GastoExtraPdfItem[];
  }[] = [
    {
      concepto: "Ingresos cobrados",
      importe: formatMoney(resumen.cobradoNeto),
    },
    {
      concepto: `Comercializadora y mantenimiento (${deducciones.comercializadoraMantenimiento}%)`,
      importe: `-${formatMoney(resumen.deduccionComercializadora)}`,
    },
    {
      concepto: `Honorarios fiduciario (${deducciones.fiduciario}%)`,
      importe: `-${formatMoney(resumen.deduccionFiduciario)}`,
    },
    {
      concepto: `Prestadora de servicios y seguros (${deducciones.prestadoraServiciosSeguros}%)`,
      importe: `-${formatMoney(resumen.deduccionServiciosSeguros)}`,
    },
    {
      concepto: "Gastos Fijos del Pool",
      importe: `-${formatMoney(resumen.gastosFijos)}`,
    },
    {
      concepto: "Gastos Extraordinarios",
      importe: `-${formatMoney(resumen.gastosExtraordinariosUnicos)}`,
      subItems: gastosExtraItems,
    },
    {
      concepto: "Neto Distribuible del Pool",
      importe: formatMoney(resumen.totalDistribuible),
      isTotal: true,
    },
  ];

  const rowHeight = 10.5;
  poolRows.forEach((row) => {
    if (y + rowHeight > PAGE_CONTENT_BOTTOM_Y) {
      doc.addPage();
      drawMinimalHeader(doc, params);
      y = 40;
    }

    if (row.isTotal) {
      doc.setDrawColor(...COLOR_INK);
      doc.setLineWidth(0.4);
      doc.line(MARGIN_X, y, RIGHT_X, y);
    }

    const textY = y + 6.8;
    doc.setFont("helvetica", row.isTotal ? "bold" : "normal");
    doc.setFontSize(row.isTotal ? 10 : 9);
    doc.setTextColor(...(row.isTotal ? COLOR_INK : COLOR_SECONDARY));
    doc.text(fitText(doc, row.concepto, 118), MARGIN_X, textY);

    doc.setFont("helvetica", row.isTotal ? "bold" : "normal");
    doc.setFontSize(row.isTotal ? 10.5 : 9);
    doc.setTextColor(...COLOR_INK);
    doc.text(row.importe, RIGHT_X, textY, { align: "right" });

    if (row.subItems && row.subItems.length > 0) {
      y += 9.2;
      row.subItems.forEach((item) => {
        if (y + 5.2 > PAGE_CONTENT_BOTTOM_Y) {
          doc.addPage();
          drawMinimalHeader(doc, params);
          y = 40;
        }
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.8);
        doc.setTextColor(...COLOR_MUTED);
        doc.text(fitText(doc, `  · ${item.concepto}`, 118), MARGIN_X, y);
        doc.text(`-${formatMoney(item.monto)}`, RIGHT_X, y, {
          align: "right",
        });
        y += 5;
      });
      y += 1.5;
    } else {
      y += rowHeight;
    }

    doc.setDrawColor(...COLOR_BORDER);
    doc.setLineWidth(0.25);
    doc.line(MARGIN_X, y, RIGHT_X, y);
  });

  const pendienteMes = params.pendienteCobrarMes ?? 0;
  if (pendienteMes > 0) {
    const noteHeight = 9.5;
    if (y + noteHeight > PAGE_CONTENT_BOTTOM_Y) {
      doc.addPage();
      drawMinimalHeader(doc, params);
      y = 40;
    }

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.3);
    doc.setTextColor(...COLOR_MUTED);
    doc.text(
      fitText(doc, "Pendiente a cobrar del mes (no percibido aún)", 118),
      MARGIN_X,
      y + 6,
    );
    doc.text(formatMoney(pendienteMes), RIGHT_X, y + 6, { align: "right" });

    y += noteHeight;
    doc.setDrawColor(...COLOR_BORDER);
    doc.setLineWidth(0.25);
    doc.line(MARGIN_X, y, RIGHT_X, y);
  }

  // 2. Liquidación del Inversor (~92mm de alto total)
  const investorSectionHeight = 92;
  if (y + 18 + investorSectionHeight > PAGE_CONTENT_BOTTOM_Y) {
    doc.addPage();
    drawMinimalHeader(doc, params);
    y = 40;
  } else {
    y += 18;
  }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(...COLOR_INK);
  doc.text("Liquidación del Inversor", MARGIN_X, y);

  // Cálculo limpio entre líneas finas
  y += 7;
  doc.setDrawColor(...COLOR_BORDER);
  doc.setLineWidth(0.3);
  doc.line(MARGIN_X, y, RIGHT_X, y);

  const calcBlockH = 22;
  const colW = CONTENT_WIDTH / 3;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...COLOR_MUTED);
  doc.text("NETO DEL POOL", MARGIN_X, y + 7);
  doc.text("PARTICIPACIÓN", MARGIN_X + colW * 1.5, y + 7, { align: "center" });
  doc.text("MONTO A LIQUIDAR", RIGHT_X, y + 7, { align: "right" });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...COLOR_INK);
  doc.text(formatMoney(resumen.totalDistribuible), MARGIN_X, y + 15.5);

  doc.setFont("helvetica", "normal");
  doc.setTextColor(...COLOR_SUBTLE);
  doc.text("×", MARGIN_X + colW * 0.95, y + 15.5, { align: "center" });

  doc.setFont("helvetica", "bold");
  doc.setTextColor(...COLOR_INK);
  doc.text(`${porcentajeTotal}%`, MARGIN_X + colW * 1.5, y + 15.5, {
    align: "center",
  });

  doc.setFont("helvetica", "normal");
  doc.setTextColor(...COLOR_SUBTLE);
  doc.text("=", MARGIN_X + colW * 2.05, y + 15.5, { align: "center" });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(...COLOR_INK);
  doc.text(formatMoney(montoLiquidarTotal), RIGHT_X, y + 15.5, {
    align: "right",
  });

  y += calcBlockH;
  doc.setDrawColor(...COLOR_BORDER);
  doc.setLineWidth(0.3);
  doc.line(MARGIN_X, y, RIGHT_X, y);

  // Datos de transferencia compactos
  y += 12;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(...COLOR_SUBTLE);
  doc.text("DATOS DE TRANSFERENCIA", MARGIN_X, y);

  y += 4;
  const isPaid = String(estadoPago).toLowerCase() === "pagado";
  const transferRows: { label: string; value: string; isStatus?: boolean }[] = [
    { label: "Banco", value: banco },
    { label: "CBU / Alias", value: cbu },
    { label: "Estado", value: String(estadoPago), isStatus: true },
  ];

  transferRows.forEach((row) => {
    doc.setDrawColor(...COLOR_BORDER);
    doc.setLineWidth(0.25);
    doc.line(MARGIN_X, y, RIGHT_X, y);

    const textY = y + 6.5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.8);
    doc.setTextColor(...COLOR_MUTED);
    doc.text(row.label, MARGIN_X, textY);

    doc.setFont("helvetica", row.isStatus ? "bold" : "normal");
    doc.setFontSize(8.8);
    if (row.isStatus && isPaid) {
      doc.setTextColor(...COLOR_POSITIVE);
    } else {
      doc.setTextColor(...COLOR_INK);
    }
    doc.text(fitText(doc, row.value, 110), RIGHT_X, textY, { align: "right" });

    y += 9.5;
  });

  doc.setDrawColor(...COLOR_BORDER);
  doc.setLineWidth(0.25);
  doc.line(MARGIN_X, y, RIGHT_X, y);
}

function drawPageThree(
  doc: jsPDF,
  params: BuildLiquidacionPdfParams,
  emissionDate: string,
): void {
  const { resumen } = params;

  doc.addPage();
  drawMinimalHeader(doc, params);

  let y = 40;

  // 1. Cuentas por Cobrar (Informativo)
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(...COLOR_INK);
  doc.text("Cuentas por Cobrar", MARGIN_X, y);

  y += 5.5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...COLOR_MUTED);
  doc.text("Resumen informativo de facturación y cobranza del período", MARGIN_X, y);

  y += 9;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(...COLOR_SUBTLE);
  doc.text("CONCEPTO", MARGIN_X, y);
  doc.text("IMPORTE", RIGHT_X, y, { align: "right" });

  y += 3;
  doc.setDrawColor(...COLOR_BORDER);
  doc.setLineWidth(0.3);
  doc.line(MARGIN_X, y, RIGHT_X, y);

  const cxcRows = [
    {
      label: "Facturado total",
      value: formatMoney(resumen.facturadoTotal),
    },
    {
      label: "Cobrado neto",
      value: formatMoney(resumen.cobradoNeto),
    },
    {
      label: "Pendiente a cobrar",
      value: formatMoney(resumen.pendienteCobrar),
    },
  ];

  const rowHeight = 10.5;
  cxcRows.forEach((row) => {
    const textY = y + 6.8;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(...COLOR_SECONDARY);
    doc.text(fitText(doc, row.label, 118), MARGIN_X, textY);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(...COLOR_INK);
    doc.text(row.value, RIGHT_X, textY, { align: "right" });

    y += rowHeight;
    doc.setDrawColor(...COLOR_BORDER);
    doc.setLineWidth(0.25);
    doc.line(MARGIN_X, y, RIGHT_X, y);
  });

  // 2. Nota breve sobre criterio percibido
  y += 18;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(...COLOR_INK);
  doc.text("Criterio Percibido", MARGIN_X, y);

  y += 5.5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.8);
  doc.setTextColor(...COLOR_SECONDARY);
  const noteLines = doc.splitTextToSize(
    "Las liquidaciones mensuales se calculan exclusivamente sobre los ingresos efectivamente cobrados en el período. Los saldos pendientes se incorporan a la base distribuible en el mes en que se verifica su acreditación.",
    CONTENT_WIDTH,
  );
  doc.text(noteLines, MARGIN_X, y);

  const lineHeightMm = 4.2;
  y += noteLines.length * lineHeightMm;

  // 3. Comentario adicional (opcional)
  const comentario = params.comentarioAdicional?.trim();
  const sigY = 236;
  const sigSafeLimitY = sigY - 14;

  if (comentario) {
    const normalizedComment = comentario.replace(/\r\n/g, "\n");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.8);
    const commentLines = doc.splitTextToSize(
      normalizedComment,
      CONTENT_WIDTH,
    ) as string[];

    y += 14;

    const minBlockStartHeight = 5.5 + lineHeightMm;

    if (y + minBlockStartHeight > sigSafeLimitY) {
      doc.addPage();
      drawMinimalHeader(doc, params);
      y = 40;
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(...COLOR_INK);
    doc.text("Comentario adicional", MARGIN_X, y);

    y += 5.5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.8);
    doc.setTextColor(...COLOR_SECONDARY);

    for (const line of commentLines) {
      if (y + lineHeightMm > PAGE_CONTENT_BOTTOM_Y) {
        doc.addPage();
        drawMinimalHeader(doc, params);
        y = 40;
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.8);
        doc.setTextColor(...COLOR_SECONDARY);
      }
      doc.text(line, MARGIN_X, y);
      y += lineHeightMm;
    }
  }

  // 4. Cierre tipográfico limpio al pie
  if (y > sigSafeLimitY) {
    doc.addPage();
    drawMinimalHeader(doc, params);
  }
  doc.setDrawColor(...COLOR_BORDER);
  doc.setLineWidth(0.35);
  doc.line(MARGIN_X, sigY, MARGIN_X + 54, sigY);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(...COLOR_INK);
  doc.text("Administración · Sur Desarrollos", MARGIN_X, sigY + 6.5);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...COLOR_MUTED);
  doc.text(`Fecha de emisión: ${emissionDate}`, MARGIN_X, sigY + 12);
}

export function buildLiquidacionPdf(
  params: BuildLiquidacionPdfParams,
): BuildLiquidacionPdfResult {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const emissionDate = formatEmissionDate(new Date());

  drawPageOne(doc, params);
  drawPageTwo(doc, params);
  drawPageThree(doc, params, emissionDate);

  const totalPages = doc.getNumberOfPages();
  for (let page = 1; page <= totalPages; page++) {
    doc.setPage(page);
    drawMinimalFooter(doc, page, totalPages, emissionDate);
  }

  const blob = doc.output("blob");
  const prefix = params.mailType === "cobro" ? "Comprobante" : "Liquidacion";
  const safeMes = slugifyPart(params.resumen.mes || params.resumen.label);
  const safeInvestor = slugifyPart(params.inversorNombre) || "Inversor";
  const fileName = `${prefix}_${safeMes}_${safeInvestor}.pdf`;

  return { blob, fileName };
}
