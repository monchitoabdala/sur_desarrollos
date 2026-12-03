"use client";

import React from "react";

export type ActionButtonVariant =
  | "primary"
  | "outline"
  | "ghost"
  | "danger"
  | "row";

export type ActionButtonSize = "sm" | "md" | "lg" | "icon";

export interface ActionButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ActionButtonVariant;
  size?: ActionButtonSize;
  icon?: React.ReactNode;
}

const VARIANT_STYLES: Record<ActionButtonVariant, string> = {
  primary:
    "border-transparent bg-[#465fff] text-white shadow-theme-xs hover:bg-[#3641f5] disabled:bg-[#c2d6ff]",
  outline:
    "border-[#e4e7ec] bg-white text-[#344054] shadow-theme-xs hover:bg-[#f9fafb] hover:text-[#101828] disabled:bg-white disabled:text-gray-300",
  ghost:
    "border-transparent bg-transparent text-[#667085] hover:bg-gray-100 hover:text-[#101828] disabled:text-gray-300",
  danger:
    "border-transparent bg-red-600 text-white shadow-theme-xs hover:bg-red-700 disabled:bg-red-200",
  row: "border-[#e4e7ec] bg-white text-[#667085] hover:bg-[#f9fafb] hover:text-[#101828]",
};

const SIZE_STYLES: Record<ActionButtonSize, string> = {
  sm: "h-8 gap-1.5 rounded-lg px-2.5 text-xs",
  md: "h-9 gap-2 rounded-lg px-3.5 text-sm",
  lg: "h-10 gap-2 rounded-lg px-4 text-sm",
  icon: "h-8 w-8 rounded-lg p-1.5",
};

export function ActionButton({
  variant = "outline",
  size,
  icon,
  children,
  className = "",
  type = "button",
  ...props
}: ActionButtonProps) {
  const resolvedSize: ActionButtonSize =
    size ?? (variant === "row" ? "icon" : "md");

  return (
    <button
      type={type}
      className={`inline-flex shrink-0 items-center justify-center border font-medium whitespace-nowrap transition-colors focus:outline-none disabled:pointer-events-none ${VARIANT_STYLES[variant]} ${SIZE_STYLES[resolvedSize]} ${className}`}
      {...props}
    >
      {icon && <span className="shrink-0">{icon}</span>}
      {children}
    </button>
  );
}
