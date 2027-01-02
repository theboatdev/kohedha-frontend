"use client";

import { vendorToken } from "@/lib/vendor-session";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

/**
 * Features a Kohedha admin turns on or off for each venue. The vendor app
 * hides everything that is off: menu items, pages and buttons. The backend
 * refuses the matching API calls too.
 */
export type Feature =
  | "dashboard"
  | "menu"
  | "menuAiImport"
  | "menuCsvImport"
  | "floorPlan"
  | "bookings"
  | "onlinePayments"
  | "events"
  | "deals"
  | "loyalty"
  | "beacon"
  | "mobileListing";

export type Features = Record<Feature, boolean>;

/** Vendor app pages and the feature each needs. The first match wins. */
const PAGE_FEATURES: Array<[string, Feature]> = [
  ["/vendors/reservation-portal/payment-settings", "onlinePayments"],
  ["/vendors/reservation-portal/arrangements", "floorPlan"],
  ["/vendors/reservation-portal", "bookings"],
  ["/vendors/reservations", "bookings"],
  ["/vendors/tables", "floorPlan"],
  ["/vendors/dashboard", "dashboard"],
  ["/vendors/menu", "menu"],
  ["/vendors/events", "events"],
  ["/vendors/deals", "deals"],
  ["/vendors/beacon", "beacon"],
];

export const featureForPath = (pathname: string | null): Feature | null =>
  PAGE_FEATURES.find(([prefix]) => pathname === prefix || pathname?.startsWith(`${prefix}/`))?.[1] ?? null;

/** Where to send a vendor whose page is turned off: the first page they can use. */
export function firstOpenPage(features: Features): string {
  if (features.dashboard) return "/vendors/dashboard";
  if (features.menu) return "/vendors/menu";
  if (features.events) return "/vendors/events";
  if (features.deals) return "/vendors/deals";
  if (features.bookings) return "/vendors/reservation-portal/booking-slots";
  return "/vendors/venue-details";
}

const CACHE_KEY = "kohedha_venue_features";
const OFF_WHEN_UNSET: Feature[] = ["beacon"];
const ALL_ON = null; // older accounts without a venue see everything

const AUTH_ROUTES = [
  "/vendors/login",
  "/vendors/register",
  "/vendors/accept-invite",
  "/vendors/sso-callback",
  "/vendors/continue",
  "/vendors/impersonate",
];

const isAuthRoute = (pathname: string | null) =>
  Boolean(pathname && AUTH_ROUTES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)));

let inflight: Promise<Features | null> | null = null;
const listeners = new Set<() => void>();

function readCache(): Features | null | undefined {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    return raw === null ? undefined : (JSON.parse(raw) as Features | null);
  } catch {
    return undefined;
  }
}

async function fetchFeatures(): Promise<Features | null> {
  const token = await vendorToken();
  const headers: Record<string, string> = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;

  // Even when `token` is null, an admin impersonation session authenticates
  // via the HttpOnly `impersonation_token` cookie (`credentials: "include"`).
  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/vendor/features`, {
    headers,
    credentials: "include",
  });
  if (!res.ok) throw new Error(`features ${res.status}`);
  const body = await res.json();
  const features = (body.data ?? ALL_ON) as Features | null;
  sessionStorage.setItem(CACHE_KEY, JSON.stringify(features));
  return features;
}

/** Forget the cached features (on sign-out or switching venue) and notify active hooks. */
export function clearVenueFeatures() {
  try {
    sessionStorage.removeItem(CACHE_KEY);
  } catch {
    // ignore
  }
  inflight = null;
  listeners.forEach((notify) => notify());
}

/**
 * The venue's features. `ready` is false until they're known; until then,
 * callers hide anything feature-gated so a turned-off feature never flashes.
 * They're re-read on route changes into the portal, after sign-in / venue
 * switch (`clearVenueFeatures`), and when the tab regains focus.
 */
export function useVenueFeatures() {
  const pathname = usePathname();
  // Starts unknown on the server and the first client render (no hydration mismatch).
  const [state, setState] = useState<{ ready: boolean; features: Features | null; failed?: boolean }>({
    ready: false,
    features: null,
  });

  useEffect(() => {
    if (isAuthRoute(pathname)) return;
    let alive = true;
    const cached = readCache();
    if (cached !== undefined) setState({ ready: true, features: cached });

    const load = () => {
      inflight ??= fetchFeatures().finally(() => {
        inflight = null;
      });
      inflight
        .then((features) => alive && setState({ ready: true, features }))
        .catch(() => {
          // Can't reach the backend: keep what we know. With nothing known, gated
          // things stay hidden (never show a feature that may be turned off).
          if (alive) setState((prev) => (prev.ready ? prev : { ready: false, features: null, failed: true }));
        });
    };

    const onReset = () => {
      if (!alive) return;
      setState({ ready: false, features: null });
      load();
    };

    load();
    listeners.add(onReset);
    const onFocus = () => document.visibilityState === "visible" && load();
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      alive = false;
      listeners.delete(onReset);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [pathname]);

  /** Whether a feature is on. False while loading, so gated things stay hidden. */
  const has = (feature: Feature) =>
    state.ready &&
    (state.features === null ||
      // Beacon is off unless the backend says it's on (features cached before it existed have no entry).
      (OFF_WHEN_UNSET.includes(feature) ? state.features[feature] === true : state.features[feature] !== false));
  return { ready: state.ready, failed: Boolean(state.failed), features: state.features, has };
}
