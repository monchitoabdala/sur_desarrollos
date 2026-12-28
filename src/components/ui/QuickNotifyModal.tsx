"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Check,
  Copy,
  ExternalLink,
  Loader2,
  Mail,
  MessageSquare,
  Send,
  X,
} from "lucide-react";
import { ActionButton } from "./ActionButton";
import { useMailCcList } from "@/lib/mail-cc-config";

export interface QuickNotifyRecipient {
  id: string;
  nombre: string;
  email?: string;
}

export interface QuickNotifyModalProps {
  open: boolean;
  channel: "mail" | "whatsapp";
  recipients: QuickNotifyRecipient[];
  contextLabel?: string;
  defaultSubject?: string;
  defaultMessage?: string;
  showAdditionalComment?: boolean;
  defaultAdditionalComment?: string;
  onAdditionalCommentSubmit?: (comment: string) => Promise<void> | void;
  buildMailPayload?: (args: {
    subject: string;
    message: string;
    additionalComment: string;
    recipient: QuickNotifyRecipient;
  }) => Promise<{
    html?: string;
    text?: string;
    attachment?: {
      fileName: string;
      contentBase64: string;
      contentType: string;
    };
  } | null>;
  onClose: () => void;
  onSent?: (summary: string) => void;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isValidEmail(email?: string): email is string {
  return Boolean(email && EMAIL_REGEX.test(email.trim()));
}

export function QuickNotifyModal({
  open,
  channel,
  recipients,
  contextLabel,
  defaultSubject = "",
  defaultMessage = "",
  showAdditionalComment = false,
  defaultAdditionalComment = "",
  onAdditionalCommentSubmit,
  buildMailPayload,
  onClose,
  onSent,
}: QuickNotifyModalProps) {
  if (!open) return null;

  return (
    <QuickNotifyModalContent
      key={`${channel}:${defaultSubject}:${defaultMessage}:${defaultAdditionalComment}`}
      channel={channel}
      recipients={recipients}
      contextLabel={contextLabel}
      defaultSubject={defaultSubject}
      defaultMessage={defaultMessage}
      showAdditionalComment={showAdditionalComment}
      defaultAdditionalComment={defaultAdditionalComment}
      onAdditionalCommentSubmit={onAdditionalCommentSubmit}
      buildMailPayload={buildMailPayload}
      onClose={onClose}
      onSent={onSent}
    />
  );
}

type QuickNotifyModalContentProps = Omit<QuickNotifyModalProps, "open">;

function QuickNotifyModalContent({
  channel,
  recipients,
  contextLabel,
  defaultSubject = "",
  defaultMessage = "",
  showAdditionalComment = false,
  defaultAdditionalComment = "",
  onAdditionalCommentSubmit,
  buildMailPayload,
  onClose,
  onSent,
}: QuickNotifyModalContentProps) {
  const [activeChannel, setActiveChannel] = useState<"mail" | "whatsapp">(
    channel,
  );
  const [subject, setSubject] = useState(defaultSubject);
  const [message, setMessage] = useState(defaultMessage);
  const [additionalComment, setAdditionalComment] = useState(
    defaultAdditionalComment,
  );
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const ccList = useMailCcList();

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !sending) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [sending, onClose]);

  const validEmailRecipients = useMemo(
    () => recipients.filter((r) => isValidEmail(r.email)),
    [recipients],
  );

  const recipientsSummaryLabel = useMemo(() => {
    if (recipients.length === 0) return "destinatarios";
    if (recipients.length === 1) return recipients[0].nombre;
    return `${recipients.length} inversores`;
  }, [recipients]);

  const handleChannelChange = (next: "mail" | "whatsapp") => {
    if (sending) return;
    setActiveChannel(next);
    setError(null);
    setCopied(false);
  };

  const handleSendMail = async (event: React.FormEvent) => {
    event.preventDefault();
    if (sending) return;

    const trimmedSubject = subject.trim();
    const trimmedMessage = message.trim();
    const trimmedAdditionalComment = additionalComment.trim();

    if (validEmailRecipients.length === 0) {
      setError("Ninguno de los destinatarios tiene un email valido.");
      return;
    }
    if (!trimmedSubject) {
      setError("Ingresa un asunto para el correo.");
      return;
    }
    if (!trimmedMessage) {
      setError("Ingresa un mensaje para enviar.");
      return;
    }

    setSending(true);
    setError(null);

    try {
      if (onAdditionalCommentSubmit) {
        await onAdditionalCommentSubmit(trimmedAdditionalComment);
      }

      const results = await Promise.all(
        validEmailRecipients.map(async (recipient) => {
          const email = recipient.email!.trim();
          try {
            const customPayload = buildMailPayload
              ? await buildMailPayload({
                  subject: trimmedSubject,
                  message: trimmedMessage,
                  additionalComment: trimmedAdditionalComment,
                  recipient,
                })
              : null;

            const requestBody: Record<string, unknown> = {
              to: email,
              cc: ccList,
              subject: trimmedSubject,
              text: customPayload?.text ?? trimmedMessage,
            };

            if (customPayload?.html) {
              requestBody.html = customPayload.html;
            }
            if (customPayload?.attachment) {
              requestBody.attachment = customPayload.attachment;
            }

            const response = await fetch("/api/mail/send", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(requestBody),
            });

            const data = (await response.json().catch(() => null)) as {
              ok?: boolean;
              error?: string;
            } | null;

            if (!response.ok || data?.ok === false) {
              return {
                recipient,
                ok: false,
                error: data?.error || `HTTP ${response.status}`,
              };
            }

            return { recipient, ok: true };
          } catch (err) {
            return {
              recipient,
              ok: false,
              error: err instanceof Error ? err.message : "Error de red",
            };
          }
        }),
      );

      const succeeded = results.filter((r) => r.ok);
      const failed = results.filter((r) => !r.ok);

      if (failed.length === 0) {
        const label =
          succeeded.length === 1
            ? succeeded[0].recipient.nombre
            : `${succeeded.length} inversores`;
        onSent?.(`Email enviado a ${label}.`);
        onClose();
        return;
      }

      if (succeeded.length > 0) {
        const failedNames = failed.map((f) => f.recipient.nombre).join(", ");
        onSent?.(
          `Email enviado a ${succeeded.length} de ${validEmailRecipients.length} inversores.`,
        );
        setError(
          `Se enviaron ${succeeded.length} correos, pero fallo el envio a: ${failedNames}.`,
        );
        return;
      }

      setError(
        failed[0]?.error
          ? `No se pudo enviar el correo: ${failed[0].error}`
          : "No se pudo enviar el correo.",
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo guardar el comentario adicional.",
      );
    } finally {
      setSending(false);
    }
  };

  const handleCopyWhatsApp = async () => {
    const trimmedMessage = message.trim();
    if (!trimmedMessage) {
      setError("Ingresa un mensaje para copiar.");
      return;
    }

    setError(null);
    try {
      await navigator.clipboard.writeText(trimmedMessage);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      onSent?.(`Mensaje de WhatsApp copiado para ${recipientsSummaryLabel}.`);
    } catch {
      setError("No se pudo copiar al portapapeles.");
    }
  };

  const handleOpenWhatsApp = () => {
    const trimmedMessage = message.trim();
    if (!trimmedMessage) {
      setError("Ingresa un mensaje para enviar por WhatsApp.");
      return;
    }

    setError(null);
    const url = `https://wa.me/?text=${encodeURIComponent(trimmedMessage)}`;
    window.open(url, "_blank", "noopener,noreferrer");
    onSent?.(`WhatsApp abierto para ${recipientsSummaryLabel}.`);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#101828]/50 p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget && !sending) {
          onClose();
        }
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-notify-modal-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-[#e4e7ec] bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#e4e7ec] px-5 py-3.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2
                id="quick-notify-modal-title"
                className="font-heading text-base font-semibold text-[#101828]"
              >
                Notificar inversor
              </h2>
              {contextLabel && (
                <span className="inline-flex items-center rounded-md border border-[#e4e7ec] bg-[#f9fafb] px-2 py-0.5 text-[11px] font-medium text-[#475467]">
                  {contextLabel}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-[#667085]">
              Envia un aviso rapido por correo electronico o WhatsApp.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (!sending) onClose();
            }}
            disabled={sending}
            aria-label="Cerrar modal"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#667085] transition-colors hover:bg-[#f9fafb] hover:text-[#101828] disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <form
          onSubmit={handleSendMail}
          className="flex flex-1 flex-col overflow-y-auto"
        >
          <div className="space-y-4 px-5 py-4">
            {/* Channel switcher */}
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-medium text-[#344054]">Canal</span>
              <div className="inline-flex rounded-lg border border-[#e4e7ec] bg-[#f9fafb] p-0.5">
                <button
                  type="button"
                  onClick={() => handleChannelChange("mail")}
                  disabled={sending}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    activeChannel === "mail"
                      ? "bg-white text-[#101828] shadow-xs"
                      : "text-[#667085] hover:text-[#101828]"
                  }`}
                >
                  <Mail className="h-3.5 w-3.5" />
                  Mail
                </button>
                <button
                  type="button"
                  onClick={() => handleChannelChange("whatsapp")}
                  disabled={sending}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    activeChannel === "whatsapp"
                      ? "bg-white text-[#101828] shadow-xs"
                      : "text-[#667085] hover:text-[#101828]"
                  }`}
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  WhatsApp
                </button>
              </div>
            </div>

            {/* Recipients */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-xs font-medium text-[#344054]">
                  Destinatarios ({recipients.length})
                </span>
                {activeChannel === "mail" &&
                  recipients.length > 0 &&
                  validEmailRecipients.length < recipients.length && (
                    <span className="text-[11px] text-amber-700">
                      {recipients.length - validEmailRecipients.length} sin
                      email valido
                    </span>
                  )}
              </div>

              {recipients.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[#e4e7ec] bg-[#f9fafb] px-3 py-2 text-xs text-[#667085]">
                  No hay destinatarios seleccionados.
                </div>
              ) : (
                <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto rounded-lg border border-[#e4e7ec] bg-[#f9fafb] p-2">
                  {recipients.map((recipient) => {
                    const hasValidEmail = isValidEmail(recipient.email);
                    return (
                      <span
                        key={recipient.id}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs ${
                          activeChannel === "mail" && !hasValidEmail
                            ? "border-amber-200 bg-amber-50 text-amber-800"
                            : "border-[#e4e7ec] bg-white text-[#344054]"
                        }`}
                      >
                        <span className="font-medium text-[#101828]">
                          {recipient.nombre}
                        </span>
                        {activeChannel === "mail" && (
                          <span className="text-[11px] text-[#667085]">
                            {hasValidEmail ? recipient.email : "Sin email"}
                          </span>
                        )}
                      </span>
                    );
                  })}
                </div>
              )}

              {activeChannel === "mail" && ccList.length > 0 && (
                <p className="mt-1.5 text-[11px] text-[#667085]">
                  <span className="font-medium text-[#475467]">CC:</span>{" "}
                  {ccList.join(", ")}
                </p>
              )}
            </div>

            {/* Subject (Mail only) */}
            {activeChannel === "mail" && (
              <div>
                <label
                  htmlFor="quick-notify-subject"
                  className="mb-1.5 block text-xs font-medium text-[#344054]"
                >
                  Asunto
                </label>
                <input
                  id="quick-notify-subject"
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  disabled={sending}
                  placeholder="Ej: Liquidacion mensual"
                  className="w-full rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828] placeholder:text-[#98a2b3] focus:border-[#465fff] focus:outline-none focus:ring-1 focus:ring-[#465fff] disabled:bg-[#f9fafb] disabled:text-[#667085]"
                />
              </div>
            )}

            {/* Message */}
            <div>
              <label
                htmlFor="quick-notify-message"
                className="mb-1.5 block text-xs font-medium text-[#344054]"
              >
                Mensaje
              </label>
              <textarea
                id="quick-notify-message"
                rows={6}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                disabled={sending}
                placeholder="Escribi el mensaje..."
                className="w-full resize-y rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828] placeholder:text-[#98a2b3] focus:border-[#465fff] focus:outline-none focus:ring-1 focus:ring-[#465fff] disabled:bg-[#f9fafb] disabled:text-[#667085]"
              />
            </div>

            {/* Additional comment (optional) */}
            {showAdditionalComment && activeChannel === "mail" && (
              <div>
                <label
                  htmlFor="quick-notify-additional-comment"
                  className="mb-1.5 block text-xs font-medium text-[#344054]"
                >
                  Comentario adicional (opcional)
                </label>
                <textarea
                  id="quick-notify-additional-comment"
                  rows={3}
                  value={additionalComment}
                  onChange={(e) => setAdditionalComment(e.target.value)}
                  disabled={sending}
                  placeholder="Agrega una aclaracion o nota para esta liquidacion..."
                  className="w-full resize-y rounded-lg border border-[#e4e7ec] bg-white px-3 py-2 text-sm text-[#101828] placeholder:text-[#98a2b3] focus:border-[#465fff] focus:outline-none focus:ring-1 focus:ring-[#465fff] disabled:bg-[#f9fafb] disabled:text-[#667085]"
                />
                <p className="mt-1 text-[11px] text-[#667085]">
                  Se guarda en la liquidación y se incluye en el correo y en el
                  PDF adjunto.
                </p>
              </div>
            )}

            {/* Error alert */}
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>{error}</span>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#e4e7ec] bg-[#f9fafb] px-5 py-3.5">
            <ActionButton
              variant="outline"
              size="md"
              onClick={onClose}
              disabled={sending}
            >
              Cancelar
            </ActionButton>

            {activeChannel === "mail" ? (
              <ActionButton
                type="submit"
                variant="primary"
                size="md"
                disabled={sending || validEmailRecipients.length === 0}
                icon={
                  sending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )
                }
              >
                {sending
                  ? "Enviando..."
                  : validEmailRecipients.length > 1
                    ? `Enviar (${validEmailRecipients.length})`
                    : "Enviar email"}
              </ActionButton>
            ) : (
              <>
                <ActionButton
                  variant="outline"
                  size="md"
                  onClick={handleCopyWhatsApp}
                  disabled={!message.trim()}
                  icon={
                    copied ? (
                      <Check className="h-4 w-4 text-emerald-600" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )
                  }
                >
                  {copied ? "Copiado" : "Copiar mensaje"}
                </ActionButton>
                <ActionButton
                  variant="primary"
                  size="md"
                  onClick={handleOpenWhatsApp}
                  disabled={!message.trim()}
                  icon={<ExternalLink className="h-4 w-4" />}
                >
                  Abrir WhatsApp
                </ActionButton>
              </>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
