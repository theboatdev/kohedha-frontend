"use client";

import Link from "next/link";
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Loader2, Lock } from "lucide-react";
import { featureForPath, firstOpenPage, useVenueFeatures } from "@/lib/features";
import { ReservationPortalLayout } from "./reservation-portal-layout";
import { VendorLayout } from "./vendor-layout";

/**
 * Shows a vendor page only when its feature is on for the venue. A page that
 * is off (opened from a bookmark or typed in) shows a short notice instead,
 * and the dashboard, where sign-in lands, moves on to the first open page.
 */
export function FeatureGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const feature = featureForPath(pathname);
  const { ready, failed, features, has } = useVenueFeatures();
  const blocked = Boolean(feature && ready && !has(feature));
  const target = blocked && features ? firstOpenPage(features) : null;

  useEffect(() => {
    if (blocked && target && feature === "dashboard") router.replace(target);
  }, [blocked, target, feature, router]);

  if (!feature) return <>{children}</>;

  if (!ready && failed) {
    return (
      <Notice
        title="Couldn't load your venue"
        text="We couldn't reach Kohedha. Check your connection and try again."
        action={{ label: "Try again", onClick: () => window.location.reload() }}
      />
    );
  }

  if (!ready || (blocked && feature === "dashboard")) {
    return (
      <div style={{ display: "flex", justifyContent: "center", padding: "96px 16px" }}>
        <Loader2 className="animate-spin" style={{ width: 28, height: 28, color: "#8A8A86" }} />
      </div>
    );
  }

  if (blocked) {
    return (
      <Notice
        title="This feature isn't available"
        text="It's turned off for your venue. Contact Kohedha support if you need it."
        action={{ label: "Go back", href: target ?? "/vendors/venue-details" }}
      />
    );
  }

  return <>{children}</>;
}

function Notice({
  title,
  text,
  action,
}: {
  title: string;
  text: string;
  action: { label: string; href?: string; onClick?: () => void };
}) {
  const buttonStyle: React.CSSProperties = {
    display: "inline-block",
    background: "#0D0D0D",
    color: "#FFFFFF",
    border: "none",
    borderRadius: 40,
    padding: "10px 22px",
    fontSize: 13,
    fontWeight: 600,
    textDecoration: "none",
    cursor: "pointer",
  };
  return (
    <div className="font-dm-sans" style={{ display: "flex", justifyContent: "center", padding: "96px 16px" }}>
      <div
        style={{
          maxWidth: 420,
          textAlign: "center",
          background: "#FFFFFF",
          border: "1px solid #E8E8E4",
          borderRadius: 16,
          padding: "36px 28px",
        }}
      >
        <div
          style={{
            width: 44,
            height: 44,
            margin: "0 auto 16px",
            borderRadius: 12,
            background: "#F0F0EE",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#8A8A86",
          }}
        >
          <Lock style={{ width: 20, height: 20 }} />
        </div>
        <h2 className="font-poppins" style={{ fontSize: 18, fontWeight: 700, color: "#3A3A38", margin: 0 }}>
          {title}
        </h2>
        <p style={{ fontSize: 14, color: "#8A8A86", margin: "8px 0 20px", lineHeight: 1.5 }}>{text}</p>
        {action.href ? (
          <Link href={action.href} style={buttonStyle}>
            {action.label}
          </Link>
        ) : (
          <button onClick={action.onClick} style={buttonStyle}>
            {action.label}
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Route-level gate (app/vendors/layout.tsx): a page whose feature is off, or
 * not known yet, never mounts, so it doesn't call the API or show its errors.
 * The vendor shell is shown instead; its own FeatureGate draws the spinner or
 * the notice beside the sidebar.
 */
export function RouteFeatureGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const feature = featureForPath(pathname);
  const { ready, has } = useVenueFeatures();
  if (!feature || (ready && has(feature))) return <>{children}</>;
  return pathname?.startsWith("/vendors/reservation-portal") ? (
    <ReservationPortalLayout pageTitle="Reservations">{null}</ReservationPortalLayout>
  ) : (
    <VendorLayout pageTitle="Kohedha">{null}</VendorLayout>
  );
}
