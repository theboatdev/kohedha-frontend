"use client";

import type React from "react";
import { Input } from "@/components/ui/input";

/** Colours of the vendor sign-in pages (same as /vendors/login). */
export const AUTH_COLORS = {
  bg: "#0D0D0D",
  text: "#FFFFFF",
  muted: "rgba(255,255,255,0.48)",
  accent: "#F0F0EE",
  accentHover: "#E8E8E4",
  card: "#1A1A1A",
  inputBg: "#262626",
  rule: "rgba(255,255,255,0.09)",
};
const C = AUTH_COLORS;

type ClerkErrorLike =
  | {
      code?: string;
      message?: string;
      longMessage?: string;
      errors?: { code?: string; message?: string; longMessage?: string }[];
    }
  | null
  | undefined;

/** The code and most useful message of a Clerk error. */
export function clerkErrorInfo(error: ClerkErrorLike, fallback: string) {
  const first = error?.errors?.[0];
  return {
    code: first?.code || error?.code,
    message: first?.longMessage || first?.message || error?.longMessage || error?.message || fallback,
  };
}

/** Page frame of the vendor sign-in pages: logo, title, and a card. */
export function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div
      className="font-dm-sans"
      style={{
        minHeight: "100vh",
        background: C.bg,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "48px 24px",
      }}
    >
      <div style={{ maxWidth: "420px", width: "100%" }}>
        <div style={{ textAlign: "center", marginBottom: "36px" }}>
          <div
            className="font-poppins"
            style={{ fontSize: "28px", fontWeight: 700, color: C.text, marginBottom: "6px", letterSpacing: "-0.02em" }}
          >
            kohedha<span style={{ color: "#C8281A" }}>.</span>
          </div>
          <h1
            className="font-poppins"
            style={{ fontSize: "36px", color: C.text, letterSpacing: "-0.02em", marginBottom: "8px" }}
          >
            {title}
          </h1>
          {subtitle && <p style={{ fontSize: "15px", color: C.muted }}>{subtitle}</p>}
        </div>
        <div
          style={{
            background: C.card,
            borderRadius: "20px",
            border: `1px solid ${C.rule}`,
            padding: "36px",
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

export function AuthField({
  label,
  icon: Icon,
  hint,
  ...input
}: React.ComponentProps<typeof Input> & {
  label: string;
  icon?: React.ComponentType<{ style?: React.CSSProperties }>;
  hint?: string;
}) {
  return (
    <div>
      <label style={{ display: "block", fontSize: "13px", fontWeight: 500, color: C.text, marginBottom: "6px" }}>
        {label}
      </label>
      <div style={{ position: "relative" }}>
        {Icon && (
          <Icon
            style={{
              position: "absolute",
              left: 12,
              top: "50%",
              transform: "translateY(-50%)",
              width: 16,
              height: 16,
              color: C.muted,
            }}
          />
        )}
        <Input
          className="h-11"
          {...input}
          style={{
            paddingLeft: Icon ? "36px" : "12px",
            background: C.inputBg,
            border: `1px solid ${C.rule}`,
            borderRadius: "10px",
            fontSize: "14px",
            color: C.text,
          }}
        />
      </div>
      {hint && <p style={{ marginTop: "6px", fontSize: "12px", color: C.muted }}>{hint}</p>}
    </div>
  );
}

export function AuthError({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        padding: "10px 14px",
        background: "rgba(229,57,53,0.08)",
        border: "1px solid rgba(229,57,53,0.2)",
        borderRadius: "10px",
      }}
    >
      <p style={{ fontSize: "13px", color: "#C62828" }}>{children}</p>
    </div>
  );
}

export function AuthButton({
  busy,
  children,
  ...button
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { busy?: boolean }) {
  const disabled = busy || button.disabled;
  return (
    <button
      type="submit"
      {...button}
      disabled={disabled}
      style={{
        width: "100%",
        height: "44px",
        background: disabled ? "rgba(255,255,255,0.12)" : C.accent,
        color: disabled ? C.muted : "#0D0D0D",
        border: "none",
        borderRadius: "40px",
        fontSize: "14px",
        fontWeight: 600,
        cursor: disabled ? "not-allowed" : "pointer",
        transition: "background 0.2s",
      }}
      onMouseEnter={(e) => {
        if (!disabled) e.currentTarget.style.background = C.accentHover;
      }}
      onMouseLeave={(e) => {
        if (!disabled) e.currentTarget.style.background = C.accent;
      }}
    >
      {children}
    </button>
  );
}

export function AuthNote({ children }: { children: React.ReactNode }) {
  return (
    <p style={{ marginTop: "20px", fontSize: "13px", textAlign: "center", color: C.muted }}>{children}</p>
  );
}

export const authLinkStyle: React.CSSProperties = {
  color: C.accent,
  fontWeight: 600,
  textDecoration: "underline",
  textUnderlineOffset: "2px",
};
