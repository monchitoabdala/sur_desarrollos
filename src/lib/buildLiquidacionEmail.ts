export interface GastoExtraEmailItem {
  concepto: string;
  categoria?: string;
  depto?: string;
  monto: number;
}

export interface BuildLiquidacionEmailParams {
  desarrolloNombre?: string;
  periodoLabel: string;
  inversorNombre: string;
  unidadesLabel?: string;
  porcentajeTotal: number;
  mailType: "liquidacion" | "cobro";
  ingresosCobrados: number;
  gastosTotal?: number;
  comercializadoraPct: number;
  deduccionComercializadora: number;
  fiduciarioPct: number;
  deduccionFiduciario: number;
  serviciosSegurosPct: number;
  deduccionServiciosSeguros: number;
  gastosFijos?: number;
  gastosExtraTotal?: number;
  gastosExtraItems?: GastoExtraEmailItem[];
  netoDistribuible: number;
  montoLiquidarTotal: number;
  pendienteCobrarMes?: number;
  estadoPago?: string;
  banco?: string;
  cbu?: string;
  comentarioAdicional?: string;
}

export interface BuildLiquidacionEmailResult {
  html: string;
  text: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatMoney(value: number): string {
  return `$${Math.round(value).toLocaleString("es-AR")}`;
}

function formatPct(value: number): string {
  return `${value.toFixed(1)}%`;
}

function pctOfIncome(amount: number, income: number): string {
  if (!income || income <= 0) return "0.0%";
  return formatPct((amount / income) * 100);
}

export function buildLiquidacionEmail(
  params: BuildLiquidacionEmailParams,
): BuildLiquidacionEmailResult {
  const desarrolloNombre = params.desarrolloNombre?.trim() || "Sur Desarrollos";
  const periodoLabel = params.periodoLabel.trim();
  const inversorNombre = params.inversorNombre.trim();
  const unidadesLabel = params.unidadesLabel?.trim() || "";
  const gastosFijos = params.gastosFijos ?? 0;
  const gastosExtraItems = params.gastosExtraItems ?? [];
  const gastosExtraTotal =
    params.gastosExtraTotal ??
    gastosExtraItems.reduce((sum, item) => sum + item.monto, 0);
  const gastosTotal =
    params.gastosTotal ??
    params.deduccionComercializadora +
      params.deduccionFiduciario +
      params.deduccionServiciosSeguros +
      gastosFijos;
  const pendienteCobrarMes = params.pendienteCobrarMes ?? 0;
  const comentario = params.comentarioAdicional?.trim() || "";
  const isCobro = params.mailType === "cobro";

  const titulo = isCobro
    ? "Confirmación de cobro"
    : "Liquidación mensual";
  const intro = isCobro
    ? `Te confirmamos el pago correspondiente al período ${periodoLabel} del pool de rentas.`
    : `Compartimos el resumen de tu liquidación correspondiente al período ${periodoLabel} del pool de rentas.`;

  const participacionMeta = [
    unidadesLabel,
    `${formatPct(params.porcentajeTotal)} de participación`,
  ]
    .filter(Boolean)
    .join(" · ");

  const safeCommentHtml = comentario
    ? escapeHtml(comentario.replace(/\r\n/g, "\n")).replace(/\n/g, "<br />")
    : "";

  const extraSubRowsHtml = gastosExtraItems
    .map(
      (item) => `
        <tr>
          <td style="padding:4px 8px 4px 16px;font-size:13px;line-height:1.4;color:#667085;vertical-align:top;">${escapeHtml(item.concepto)}${item.depto ? ` (${escapeHtml(item.depto)})` : ""}</td>
          <td style="padding:4px 12px 4px 8px;font-size:12px;line-height:1.4;color:#98a2b3;text-align:right;white-space:nowrap;vertical-align:top;"></td>
          <td style="padding:4px 0 4px 8px;font-size:13px;line-height:1.4;color:#667085;text-align:right;white-space:nowrap;vertical-align:top;">- ${escapeHtml(formatMoney(item.monto))}</td>
        </tr>`,
    )
    .join("");

  const gastosFijosSubRowHtml =
    gastosFijos > 0
      ? `
        <tr>
          <td style="padding:4px 8px 4px 16px;font-size:13px;line-height:1.4;color:#667085;vertical-align:top;">Gastos fijos del pool</td>
          <td style="padding:4px 12px 4px 8px;font-size:12px;line-height:1.4;color:#98a2b3;text-align:right;white-space:nowrap;vertical-align:top;">${escapeHtml(pctOfIncome(gastosFijos, params.ingresosCobrados))}</td>
          <td style="padding:4px 0 4px 8px;font-size:13px;line-height:1.4;color:#667085;text-align:right;white-space:nowrap;vertical-align:top;">- ${escapeHtml(formatMoney(gastosFijos))}</td>
        </tr>`
      : "";

  const gastosExtraSectionHtml =
    gastosExtraTotal > 0 || gastosExtraItems.length > 0
      ? `
        <tr>
          <td style="padding:10px 8px 4px 0;border-top:1px solid #e4e7ec;font-size:14px;line-height:1.4;color:#344054;font-weight:500;vertical-align:top;">Gastos extraordinarios</td>
          <td style="padding:10px 12px 4px 8px;border-top:1px solid #e4e7ec;font-size:13px;line-height:1.4;color:#667085;text-align:right;white-space:nowrap;vertical-align:top;">${escapeHtml(pctOfIncome(gastosExtraTotal, params.ingresosCobrados))}</td>
          <td style="padding:10px 0 4px 8px;border-top:1px solid #e4e7ec;font-size:14px;line-height:1.4;color:#101828;text-align:right;white-space:nowrap;vertical-align:top;">- ${escapeHtml(formatMoney(gastosExtraTotal))}</td>
        </tr>
        ${extraSubRowsHtml}
        <tr>
          <td colspan="3" style="padding:0;height:6px;font-size:0;line-height:0;">&nbsp;</td>
        </tr>`
      : "";

  const pendienteRowHtml =
    pendienteCobrarMes > 0
      ? `
        <tr>
          <td style="padding:10px 8px 10px 0;border-top:1px solid #e4e7ec;font-size:13px;line-height:1.4;color:#667085;vertical-align:top;">Pendiente a cobrar (informativo)</td>
          <td style="padding:10px 12px 10px 8px;border-top:1px solid #e4e7ec;font-size:13px;line-height:1.4;color:#98a2b3;text-align:right;white-space:nowrap;vertical-align:top;"></td>
          <td style="padding:10px 0 10px 8px;border-top:1px solid #e4e7ec;font-size:13px;line-height:1.4;color:#475467;text-align:right;white-space:nowrap;vertical-align:top;">${escapeHtml(formatMoney(pendienteCobrarMes))}</td>
        </tr>`
      : "";

  const commentBlockHtml = comentario
    ? `
      <div style="margin:24px 0 0 0;padding-top:16px;border-top:1px solid #e4e7ec;">
        <p style="margin:0 0 6px 0;font-size:12px;font-weight:600;letter-spacing:0.04em;text-transform:uppercase;color:#667085;">Comentario adicional</p>
        <p style="margin:0;font-size:14px;line-height:1.6;color:#344054;">${safeCommentHtml}</p>
      </div>`
    : "";

  const transferLines: string[] = [];
  if (params.banco?.trim()) transferLines.push(`Banco: ${params.banco.trim()}`);
  if (params.cbu?.trim()) transferLines.push(`CBU o Alias: ${params.cbu.trim()}`);
  if (params.estadoPago?.trim()) transferLines.push(`Estado: ${params.estadoPago.trim()}`);

  const transferBlockHtml =
    transferLines.length > 0
      ? `
      <div style="margin:24px 0 0 0;padding-top:16px;border-top:1px solid #e4e7ec;">
        <p style="margin:0 0 6px 0;font-size:12px;font-weight:600;letter-spacing:0.04em;text-transform:uppercase;color:#667085;">Datos de transferencia</p>
        ${transferLines
          .map(
            (line) =>
              `<p style="margin:0 0 4px 0;font-size:14px;line-height:1.5;color:#344054;">${escapeHtml(line)}</p>`,
          )
          .join("")}
      </div>`
      : "";

  const html = `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>${escapeHtml(titulo)} ${escapeHtml(periodoLabel)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#ffffff;color:#101828;font-family:Arial,Helvetica,sans-serif;-webkit-font-smoothing:antialiased;">
    <div style="max-width:600px;margin:0 auto;padding:20px 12px;">
      <p style="margin:0 0 4px 0;font-size:12px;font-weight:600;letter-spacing:0.04em;text-transform:uppercase;color:#667085;">${escapeHtml(desarrolloNombre)}</p>
      <h1 style="margin:0 0 12px 0;font-size:22px;line-height:1.25;font-weight:700;color:#101828;">${escapeHtml(titulo)} · ${escapeHtml(periodoLabel)}</h1>
      <p style="margin:0 0 8px 0;font-size:15px;line-height:1.55;color:#344054;">Hola ${escapeHtml(inversorNombre)},</p>
      <p style="margin:0 0 20px 0;font-size:15px;line-height:1.55;color:#475467;">${escapeHtml(intro)}</p>

      <div style="margin:0 0 24px 0;padding:14px 0;border-top:1px solid #101828;border-bottom:1px solid #101828;">
        <p style="margin:0 0 4px 0;font-size:12px;font-weight:600;letter-spacing:0.04em;text-transform:uppercase;color:#667085;">Monto a liquidar</p>
        <p style="margin:0;font-size:28px;line-height:1.2;font-weight:700;color:#101828;">${escapeHtml(formatMoney(params.montoLiquidarTotal))}</p>
        <p style="margin:6px 0 0 0;font-size:13px;line-height:1.4;color:#667085;">${escapeHtml(participacionMeta)}</p>
      </div>

      <p style="margin:0 0 10px 0;font-size:12px;font-weight:600;letter-spacing:0.04em;text-transform:uppercase;color:#667085;">Resumen del pool</p>
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse;">
        <thead>
          <tr>
            <th align="left" style="padding:0 8px 8px 0;border-bottom:1px solid #e4e7ec;font-size:11px;font-weight:600;letter-spacing:0.04em;text-transform:uppercase;color:#98a2b3;">Concepto</th>
            <th align="right" style="padding:0 12px 8px 8px;border-bottom:1px solid #e4e7ec;font-size:11px;font-weight:600;letter-spacing:0.04em;text-transform:uppercase;color:#98a2b3;white-space:nowrap;">%</th>
            <th align="right" style="padding:0 0 8px 8px;border-bottom:1px solid #e4e7ec;font-size:11px;font-weight:600;letter-spacing:0.04em;text-transform:uppercase;color:#98a2b3;white-space:nowrap;">Importe</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="padding:10px 8px 10px 0;font-size:14px;line-height:1.4;color:#101828;font-weight:500;vertical-align:top;">Ingresos cobrados</td>
            <td style="padding:10px 12px 10px 8px;font-size:13px;line-height:1.4;color:#667085;text-align:right;white-space:nowrap;vertical-align:top;">100.0%</td>
            <td style="padding:10px 0 10px 8px;font-size:14px;line-height:1.4;color:#027a48;font-weight:600;text-align:right;white-space:nowrap;vertical-align:top;">+ ${escapeHtml(formatMoney(params.ingresosCobrados))}</td>
          </tr>
          <tr>
            <td style="padding:10px 8px 4px 0;border-top:1px solid #e4e7ec;font-size:14px;line-height:1.4;color:#344054;font-weight:500;vertical-align:top;">Gastos y deducciones</td>
            <td style="padding:10px 12px 4px 8px;border-top:1px solid #e4e7ec;font-size:13px;line-height:1.4;color:#667085;text-align:right;white-space:nowrap;vertical-align:top;">${escapeHtml(pctOfIncome(gastosTotal, params.ingresosCobrados))}</td>
            <td style="padding:10px 0 4px 8px;border-top:1px solid #e4e7ec;font-size:14px;line-height:1.4;color:#101828;text-align:right;white-space:nowrap;vertical-align:top;">- ${escapeHtml(formatMoney(gastosTotal))}</td>
          </tr>
          <tr>
            <td style="padding:4px 8px 4px 16px;font-size:13px;line-height:1.4;color:#667085;vertical-align:top;">Comercializadora y mantenimiento</td>
            <td style="padding:4px 12px 4px 8px;font-size:12px;line-height:1.4;color:#98a2b3;text-align:right;white-space:nowrap;vertical-align:top;">${escapeHtml(formatPct(params.comercializadoraPct))}</td>
            <td style="padding:4px 0 4px 8px;font-size:13px;line-height:1.4;color:#667085;text-align:right;white-space:nowrap;vertical-align:top;">- ${escapeHtml(formatMoney(params.deduccionComercializadora))}</td>
          </tr>
          <tr>
            <td style="padding:4px 8px 4px 16px;font-size:13px;line-height:1.4;color:#667085;vertical-align:top;">Fiduciario</td>
            <td style="padding:4px 12px 4px 8px;font-size:12px;line-height:1.4;color:#98a2b3;text-align:right;white-space:nowrap;vertical-align:top;">${escapeHtml(formatPct(params.fiduciarioPct))}</td>
            <td style="padding:4px 0 4px 8px;font-size:13px;line-height:1.4;color:#667085;text-align:right;white-space:nowrap;vertical-align:top;">- ${escapeHtml(formatMoney(params.deduccionFiduciario))}</td>
          </tr>
          <tr>
            <td style="padding:4px 8px 4px 16px;font-size:13px;line-height:1.4;color:#667085;vertical-align:top;">Servicios y seguros</td>
            <td style="padding:4px 12px 4px 8px;font-size:12px;line-height:1.4;color:#98a2b3;text-align:right;white-space:nowrap;vertical-align:top;">${escapeHtml(formatPct(params.serviciosSegurosPct))}</td>
            <td style="padding:4px 0 4px 8px;font-size:13px;line-height:1.4;color:#667085;text-align:right;white-space:nowrap;vertical-align:top;">- ${escapeHtml(formatMoney(params.deduccionServiciosSeguros))}</td>
          </tr>
          ${gastosFijosSubRowHtml}
          <tr>
            <td colspan="3" style="padding:0;height:6px;font-size:0;line-height:0;">&nbsp;</td>
          </tr>
          ${gastosExtraSectionHtml}
          <tr>
            <td style="padding:12px 8px 12px 0;border-top:1px solid #101828;font-size:14px;line-height:1.4;color:#101828;font-weight:700;vertical-align:top;">Neto distribuible</td>
            <td style="padding:12px 12px 12px 8px;border-top:1px solid #101828;font-size:13px;line-height:1.4;color:#475467;font-weight:600;text-align:right;white-space:nowrap;vertical-align:top;">${escapeHtml(pctOfIncome(params.netoDistribuible, params.ingresosCobrados))}</td>
            <td style="padding:12px 0 12px 8px;border-top:1px solid #101828;font-size:14px;line-height:1.4;color:#101828;font-weight:700;text-align:right;white-space:nowrap;vertical-align:top;">${escapeHtml(formatMoney(params.netoDistribuible))}</td>
          </tr>
          ${pendienteRowHtml}
        </tbody>
      </table>

      ${commentBlockHtml}
      ${transferBlockHtml}

      <p style="margin:24px 0 0 0;padding-top:16px;border-top:1px solid #e4e7ec;font-size:13px;line-height:1.5;color:#667085;">
        Adjuntamos el detalle completo en PDF.<br />
        Administración · ${escapeHtml(desarrolloNombre)}
      </p>
    </div>
  </body>
</html>`;

  const textLines: string[] = [
    `${desarrolloNombre}`,
    `${titulo} · ${periodoLabel}`,
    "",
    `Hola ${inversorNombre},`,
    intro,
    "",
    `Monto a liquidar: ${formatMoney(params.montoLiquidarTotal)}`,
    participacionMeta,
    "",
    "Resumen del pool:",
    `Ingresos cobrados (100.0%): + ${formatMoney(params.ingresosCobrados)}`,
    `Gastos y deducciones (${pctOfIncome(gastosTotal, params.ingresosCobrados)}): menos ${formatMoney(gastosTotal)}`,
    `  Comercializadora y mantenimiento (${formatPct(params.comercializadoraPct)}): menos ${formatMoney(params.deduccionComercializadora)}`,
    `  Fiduciario (${formatPct(params.fiduciarioPct)}): menos ${formatMoney(params.deduccionFiduciario)}`,
    `  Servicios y seguros (${formatPct(params.serviciosSegurosPct)}): menos ${formatMoney(params.deduccionServiciosSeguros)}`,
  ];

  if (gastosFijos > 0) {
    textLines.push(
      `  Gastos fijos del pool (${pctOfIncome(gastosFijos, params.ingresosCobrados)}): menos ${formatMoney(gastosFijos)}`,
    );
  }

  if (gastosExtraTotal > 0 || gastosExtraItems.length > 0) {
    textLines.push(
      `Gastos extraordinarios (${pctOfIncome(gastosExtraTotal, params.ingresosCobrados)}): menos ${formatMoney(gastosExtraTotal)}`,
    );
    for (const item of gastosExtraItems) {
      const label = item.depto ? `${item.concepto} (${item.depto})` : item.concepto;
      textLines.push(`  ${label}: menos ${formatMoney(item.monto)}`);
    }
  }

  textLines.push(
    `Neto distribuible (${pctOfIncome(params.netoDistribuible, params.ingresosCobrados)}): ${formatMoney(params.netoDistribuible)}`,
  );

  if (pendienteCobrarMes > 0) {
    textLines.push(
      `Pendiente a cobrar (informativo): ${formatMoney(pendienteCobrarMes)}`,
    );
  }

  if (comentario) {
    textLines.push("", "Comentario adicional:", comentario.replace(/\r\n/g, "\n"));
  }

  if (transferLines.length > 0) {
    textLines.push("", "Datos de transferencia:", ...transferLines);
  }

  textLines.push(
    "",
    "Adjuntamos el detalle completo en PDF.",
    `Administración · ${desarrolloNombre}`,
  );

  return {
    html,
    text: textLines.join("\n"),
  };
}
