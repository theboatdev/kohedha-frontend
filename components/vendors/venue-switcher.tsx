"use client";

import { useEffect, useRef, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { Check, ChevronDown, Store } from "lucide-react";
import { getImpersonationStatus, startVendorSession } from "@/lib/auth";

type Venue = { tenantId: string; orgId: string; name: string; role: string };

const pill: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: "6px",
  background: "transparent",
  border: "1px solid #E8E8E4",
  borderRadius: "40px",
  padding: "6px 14px",
  fontSize: "13px",
  color: "#8A8A86",
  cursor: "pointer",
  transition: "all 0.2s ease",
  maxWidth: "220px",
};

/**
 * Header menu for people who belong to several venues (their own and ones
 * they were invited to): opens the chosen venue without signing out. Hidden
 * for one venue, and for admin "view as vendor" sessions.
 */
export function VenueSwitcher() {
  // The session's active organization is the venue being worked on.
  const { isLoaded, isSignedIn, getToken, orgId } = useAuth({ treatPendingAsSignedOut: false });
  const [venues, setVenues] = useState<Venue[]>([]);
  const [open, setOpen] = useState(false);
  const [switching, setSwitching] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    let cancelled = false;
    (async () => {
      try {
        // An admin viewing this venue works on it alone.
        if ((await getImpersonationStatus()).isImpersonating) return;
        const token = await getToken();
        if (!token) return;
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/vendor/clerk/venues`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const body = await res.json().catch(() => ({}));
        if (!cancelled && res.ok && Array.isArray(body.data)) setVenues(body.data);
      } catch (err) {
        console.error("Venue list error:", err);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isLoaded, isSignedIn, getToken]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  if (venues.length < 2) return null;
  const active = venues.find((v) => v.orgId === orgId);
  const current = active?.tenantId ?? null;

  const choose = async (venue: Venue) => {
    if (venue.tenantId === current) return setOpen(false);
    setSwitching(venue.tenantId);
    setError(null);
    try {
      const token = await getToken();
      if (!token) throw new Error("Please sign in again.");
      const result = await startVendorSession(token, venue.orgId);
      if (!result.success) {
        setError("error" in result ? result.error : "Couldn't open that venue.");
        return;
      }
      // startVendorSession made it the session's active organization. A full load so every page, feature and cache starts fresh for the new venue.
      window.location.assign(result.next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't open that venue.");
    } finally {
      setSwitching(null);
    }
  };

  return (
    <div ref={box} style={{ position: "relative" }}>
      <button
        onClick={() => setOpen((o) => !o)}
        title="Switch venue"
        aria-haspopup="menu"
        aria-expanded={open}
        style={pill}
        onMouseEnter={(e) => {
          (e.currentTarget as HTMLElement).style.background = "#F0F0EE";
          (e.currentTarget as HTMLElement).style.color = "#3A3A38";
        }}
        onMouseLeave={(e) => {
          (e.currentTarget as HTMLElement).style.background = "transparent";
          (e.currentTarget as HTMLElement).style.color = "#8A8A86";
        }}
      >
        <Store style={{ width: 14, height: 14, flexShrink: 0 }} />
        <span className="hidden sm:inline" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {active?.name ?? "Switch venue"}
        </span>
        <ChevronDown style={{ width: 13, height: 13, flexShrink: 0 }} />
      </button>

      {open && (
        <div
          role="menu"
          style={{
            position: "absolute",
            right: 0,
            top: "calc(100% + 6px)",
            minWidth: "240px",
            background: "#ffffff",
            border: "1px solid #E8E8E4",
            borderRadius: "12px",
            boxShadow: "0 8px 24px rgba(58,58,56,0.10)",
            padding: "6px",
            zIndex: 30,
          }}
        >
          <p style={{ fontSize: "11px", fontWeight: 600, color: "#8A8A86", padding: "6px 10px", textTransform: "uppercase", letterSpacing: "0.04em" }}>
            Your venues
          </p>
          {venues.map((venue) => {
            const isCurrent = venue.tenantId === current;
            return (
              <button
                key={venue.tenantId}
                role="menuitem"
                disabled={switching !== null}
                onClick={() => choose(venue)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "10px",
                  width: "100%",
                  textAlign: "left",
                  background: isCurrent ? "#F0F0EE" : "transparent",
                  border: "none",
                  borderRadius: "8px",
                  padding: "8px 10px",
                  cursor: switching ? "wait" : "pointer",
                  color: "#3A3A38",
                }}
                onMouseEnter={(e) => {
                  if (!isCurrent) (e.currentTarget as HTMLElement).style.background = "#F7F7F5";
                }}
                onMouseLeave={(e) => {
                  if (!isCurrent) (e.currentTarget as HTMLElement).style.background = "transparent";
                }}
              >
                <span style={{ minWidth: 0 }}>
                  <span style={{ display: "block", fontSize: "13px", fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {venue.name}
                  </span>
                  <span style={{ display: "block", fontSize: "12px", color: "#8A8A86", textTransform: "capitalize" }}>
                    {switching === venue.tenantId ? "Opening…" : venue.role}
                  </span>
                </span>
                {isCurrent && <Check style={{ width: 15, height: 15, color: "#3A3A38", flexShrink: 0 }} />}
              </button>
            );
          })}
          {error && <p style={{ fontSize: "12px", color: "#C0392B", padding: "6px 10px" }}>{error}</p>}
        </div>
      )}
    </div>
  );
}
