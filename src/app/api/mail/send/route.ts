import { NextRequest, NextResponse } from "next/server";
import nodemailer from "nodemailer";

interface AttachmentInput {
  fileName: string;
  contentBase64: string;
  contentType?: string;
}

interface MailSendBody {
  to?: string;
  cc?: string | string[];
  subject?: string;
  text?: string;
  html?: string;
  replyTo?: string;
  attachment?: AttachmentInput;
  attachments?: AttachmentInput[];
}

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function normalizeCcList(
  ccInput: string | string[] | undefined,
  toEmail: string,
): string[] {
  if (!ccInput) return [];
  const rawItems = Array.isArray(ccInput)
    ? ccInput
    : ccInput.split(/[,;]+/);
  const toLower = toEmail.trim().toLowerCase();
  const seen = new Set<string>();
  const result: string[] = [];

  for (const item of rawItems) {
    if (typeof item !== "string") continue;
    const cleaned = item.trim();
    const lower = cleaned.toLowerCase();
    if (!cleaned || !isValidEmail(cleaned)) continue;
    if (lower === toLower || seen.has(lower)) continue;
    seen.add(lower);
    result.push(cleaned);
  }

  return result;
}

function decodeBase64Attachment(input: AttachmentInput) {
  const cleaned = input.contentBase64.replace(/^data:[^;]+;base64,/, "");
  return {
    filename: input.fileName || "adjunto.pdf",
    content: Buffer.from(cleaned, "base64"),
    contentType: input.contentType || "application/pdf",
  };
}

export async function POST(request: NextRequest) {
  let body: MailSendBody;
  try {
    body = (await request.json()) as MailSendBody;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON request body" },
      { status: 400 },
    );
  }

  const to = body.to?.trim() ?? "";
  const subject = body.subject?.trim() ?? "";
  const text = body.text?.trim();
  const html = body.html?.trim();

  if (!to || !isValidEmail(to)) {
    return NextResponse.json(
      { ok: false, error: "Valid recipient email ('to') is required" },
      { status: 400 },
    );
  }

  const ccList = normalizeCcList(body.cc, to);

  if (!subject) {
    return NextResponse.json(
      { ok: false, error: "Email 'subject' is required" },
      { status: 400 },
    );
  }

  if (!text && !html) {
    return NextResponse.json(
      { ok: false, error: "Either 'text' or 'html' content is required" },
      { status: 400 },
    );
  }

  const rawAttachments: AttachmentInput[] = [];
  if (body.attachment) rawAttachments.push(body.attachment);
  if (Array.isArray(body.attachments)) rawAttachments.push(...body.attachments);

  const hostingerToken = process.env.HOSTINGER_MAIL_API_TOKEN?.trim();
  const hostingerMailboxId = process.env.HOSTINGER_MAILBOX_ID?.trim();
  const hostingerDisplayName =
    process.env.HOSTINGER_MAIL_FROM_NAME?.trim() || "Sur Desarrollos";

  if (hostingerToken && hostingerMailboxId) {
    try {
      const payload = {
        to: [to],
        ...(ccList.length > 0 ? { cc: ccList } : {}),
        displayName: hostingerDisplayName,
        subject,
        ...(text ? { text } : {}),
        ...(html ? { html } : {}),
        ...(rawAttachments.length > 0
          ? {
              attachments: rawAttachments.map((a) => ({
                filename: a.fileName || "adjunto.pdf",
                content: a.contentBase64.replace(/^data:[^;]+;base64,/, ""),
                contentType: a.contentType || "application/pdf",
              })),
            }
          : {}),
      };

      const apiUrl = `https://api.mail.hostinger.com/api/v1/mailboxes/${encodeURIComponent(hostingerMailboxId)}/send`;
      const apiRes = await fetch(apiUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${hostingerToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!apiRes.ok) {
        const errorBody = await apiRes.text().catch(() => "");
        console.error("[mail/send] Hostinger Mail API error:", {
          status: apiRes.status,
          body: errorBody,
        });
        return NextResponse.json(
          {
            ok: false,
            error: `Hostinger Mail API error (${apiRes.status}): ${errorBody || apiRes.statusText}`,
          },
          { status: 502 },
        );
      }

      const data = (await apiRes.json().catch(() => null)) as {
        id?: string;
        data?: { id?: string };
      } | null;

      return NextResponse.json({
        ok: true,
        mode: "hostinger_api",
        messageId: data?.id ?? data?.data?.id ?? `hm-${Date.now()}`,
        to,
        cc: ccList,
        subject,
        attachmentCount: rawAttachments.length,
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Failed to send email via Hostinger Mail API";
      console.error("[mail/send] Hostinger Mail API fetch error:", message);
      return NextResponse.json(
        { ok: false, error: message },
        { status: 502 },
      );
    }
  }

  const smtpHost = process.env.SMTP_HOST?.trim();
  const smtpPort = Number(process.env.SMTP_PORT || "587");
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.trim();
  const smtpFrom =
    process.env.SMTP_FROM?.trim() ||
    "Sur Desarrollos <reportes@surdesarrollos.com.ar>";
  const smtpSecure =
    process.env.SMTP_SECURE === "true" || smtpPort === 465;

  if (!smtpHost || !smtpUser || !smtpPass) {
    console.info("[mail/send] SMTP not configured; simulating delivery", {
      to,
      cc: ccList,
      subject,
      attachmentCount: rawAttachments.length,
      attachmentNames: rawAttachments.map((a) => a.fileName),
    });

    return NextResponse.json({
      ok: true,
      mode: "simulated",
      messageId: `sim-${Date.now()}`,
      to,
      cc: ccList,
      subject,
      attachmentCount: rawAttachments.length,
    });
  }

  try {
    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: Number.isFinite(smtpPort) ? smtpPort : 587,
      secure: smtpSecure,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
    });

    const attachments = rawAttachments.map(decodeBase64Attachment);

    const info = await transporter.sendMail({
      from: smtpFrom,
      to,
      ...(ccList.length > 0 ? { cc: ccList } : {}),
      subject,
      text,
      html,
      replyTo: body.replyTo?.trim() || undefined,
      attachments: attachments.length > 0 ? attachments : undefined,
    });

    return NextResponse.json({
      ok: true,
      mode: "smtp",
      messageId: info.messageId,
      accepted: info.accepted,
      rejected: info.rejected,
      attachmentCount: attachments.length,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to send email";
    console.error("[mail/send] SMTP error:", message);
    return NextResponse.json(
      { ok: false, error: message },
      { status: 500 },
    );
  }
}
