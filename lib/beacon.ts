import { vendorToken } from "@/lib/vendor-session";

// Beacon enrolment API: which deals bid for customers' "I'm Out" beacons.

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5002/api";

export interface Vibe {
  key: string;
  label: string;
}

export interface BeaconSettings {
  vibes: string[];
  maxDistanceKm: number;
  partyMin: number;
  partyMax: number;
  budgetMin: number;
  budgetMax: number;
  maxBid: number;
  dailyBudget: number;
  extraPerk: string | null;
}

export interface BeaconOffer {
  dealId: string;
  dealName: string;
  dealType: string;
  status: string;
  isPublished: boolean;
  mainImage: string | null;
  /** Loyalty deals can't be used for Beacon. */
  eligible: boolean;
  /** Whether beacons can find it now: on, the Beacon feature on, and the venue on the map. */
  indexed: boolean;
  beacon: { enabled: boolean; updatedAt: string | null } & { [K in keyof BeaconSettings]: BeaconSettings[K] | null };
}

/** A field error from the backend's validation, e.g. { field: "partyMax", message: "…" }. */
export interface FieldError {
  field: string;
  message: string;
}

export class BeaconApiError extends Error {
  constructor(message: string, public errors: FieldError[] = [], public code?: string) {
    super(message);
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await vendorToken();
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const res = await fetch(`${API_URL}/vendor/beacon${path}`, { ...init, headers, credentials: "include" });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.success === false) {
    throw new BeaconApiError(body.message || `Request failed (${res.status})`, body.errors ?? [], body.code);
  }
  return body.data as T;
}

export const getBeaconVibes = () => request<Vibe[]>("/vibes");

export const getBeaconOffers = () => request<BeaconOffer[]>("/offers");

export const enrolBeaconOffer = (dealId: string, settings: BeaconSettings) =>
  request<BeaconOffer>(`/offers/${dealId}`, { method: "PUT", body: JSON.stringify({ enabled: true, ...settings }) });

export const disableBeaconOffer = (dealId: string) =>
  request<BeaconOffer>(`/offers/${dealId}`, { method: "PUT", body: JSON.stringify({ enabled: false }) });

/** The deal's saved settings, or null if it has never been set up. */
export function savedSettings(offer: BeaconOffer): BeaconSettings | null {
  const b = offer.beacon;
  if (!b.vibes?.length || b.partyMin == null || b.partyMax == null || b.budgetMin == null || b.budgetMax == null) return null;
  return {
    vibes: b.vibes,
    maxDistanceKm: b.maxDistanceKm ?? 5,
    partyMin: b.partyMin,
    partyMax: b.partyMax,
    budgetMin: b.budgetMin,
    budgetMax: b.budgetMax,
    maxBid: b.maxBid ?? 0,
    dailyBudget: b.dailyBudget ?? 0,
    extraPerk: b.extraPerk ?? null,
  };
}
