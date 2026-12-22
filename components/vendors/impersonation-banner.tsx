"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth, useClerk } from "@clerk/nextjs";
import { Eye, ShieldAlert } from "lucide-react";
import {
  getImpersonationStatus,
  endImpersonationSession,
} from "@/lib/auth";
import { clearVenueFeatures } from "@/lib/features";

// Shows a persistent banner in two cases:
// 1. Admin's browser (`isImpersonating`): shows the active Clerk impersonation
//    session with an "End Session" button.
// 2. Real vendor's browser (`adminCurrentlyViewing`): shows a live notice when
//    Kohedha Support / Admin is currently viewing their venue account.
export function ImpersonationBanner() {
  const router = useRouter();
  const { actor, sessionId } = useAuth();
  const clerk = useClerk();
  const [status, setStatus] = useState<{
    isImpersonating: boolean;
    adminCurrentlyViewing?: boolean;
    adminEmail?: string;
    adminName?: string;
  } | null>(null);
  const [ending, setEnding] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const check = () => {
      getImpersonationStatus().then((result) => {
        if (!cancelled) setStatus(result);
      });
    };

    check();
    const interval = setInterval(check, 15_000);
    const onFocus = () => document.visibilityState === "visible" && check();
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);

    return () => {
      cancelled = true;
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [actor, sessionId]);

  const isImpersonating = Boolean(actor || status?.isImpersonating);
  const adminCurrentlyViewing = Boolean(status?.adminCurrentlyViewing);

  if (!isImpersonating && !adminCurrentlyViewing) return null;

  const handleEndSession = async () => {
    setEnding(true);
    try {
      await endImpersonationSession();
      clearVenueFeatures();
      if (sessionId) {
        await clerk.signOut({ sessionId }).catch(() => {});
      } else {
        await clerk.signOut().catch(() => {});
      }
    } finally {
      router.push("/vendors/login");
    }
  };

  const adminEmail =
    status?.adminEmail ||
    (typeof (actor as Record<string, unknown> | null)?.email === "string"
      ? ((actor as Record<string, unknown>).email as string)
      : undefined);
  const adminName =
    status?.adminName ||
    (typeof (actor as Record<string, unknown> | null)?.name === "string"
      ? ((actor as Record<string, unknown>).name as string)
      : undefined);

  if (!isImpersonating && adminCurrentlyViewing) {
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "12px",
          flexWrap: "wrap",
          padding: "10px 20px",
          background: "#EFF6FF",
          borderBottom: "1px solid #BFDBFE",
          fontSize: "13px",
          color: "#1E3A8A",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <Eye style={{ width: 16, height: 16, flexShrink: 0 }} />
          <span>
            <strong>Support access active:</strong>{" "}
            {adminName ? `${adminName} (Kohedha Admin)` : "A Kohedha admin"} is currently viewing your venue account.
          </span>
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "12px",
        flexWrap: "wrap",
        padding: "10px 20px",
        background: "#FEF3C7",
        borderBottom: "1px solid #FBBF24",
        fontSize: "13px",
        color: "#78350F",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
        <ShieldAlert style={{ width: 16, height: 16, flexShrink: 0 }} />
        <span>
          <strong>Admin view:</strong>{" "}
          {adminEmail
            ? `${adminName || "An admin"} (${adminEmail})`
            : "An admin"}{" "}
          is currently viewing this account on your behalf.
        </span>
      </div>
      <button
        onClick={handleEndSession}
        disabled={ending}
        style={{
          background: "#78350F",
          color: "#FEF3C7",
          border: "none",
          borderRadius: "8px",
          padding: "6px 14px",
          fontSize: "12px",
          fontWeight: 600,
          cursor: ending ? "default" : "pointer",
          opacity: ending ? 0.7 : 1,
          flexShrink: 0,
        }}
      >
        {ending ? "Ending..." : "End Session"}
      </button>
    </div>
  );
}
