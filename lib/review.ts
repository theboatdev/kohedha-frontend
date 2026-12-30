"use client";

import { vendorToken } from "@/lib/vendor-session";
import { useCallback, useEffect, useState } from "react";

/** Where the venue is on its way onto the Kohedha map (see the backend's platform/review.js). */
export type ReviewStatus = "pending" | "onboarding" | "in_review" | "approved" | "rejected";

export interface ReviewChecklistItem {
  key: "profile" | "menu";
  label: string;
  required: boolean;
  done: boolean;
  count?: number;
}

export interface VenueReview {
  review: { status: ReviewStatus; submittedAt: string | null; reviewedAt: string | null; reason: string | null };
  checklist: ReviewChecklistItem[];
  ready: boolean;
  listing: "live" | "draft" | null;
}

const API = () => process.env.NEXT_PUBLIC_API_URL;
const authHeaders = async (): Promise<Record<string, string>> => {
  const token = await vendorToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
};

// Shared by every page, so moving between pages doesn't flash the card.
let cached: VenueReview | null | undefined;
const listeners = new Set<(review: VenueReview | null) => void>();
const publish = (review: VenueReview | null) => {
  cached = review;
  listeners.forEach((listener) => listener(review));
};

async function fetchReview(): Promise<VenueReview | null> {
  const res = await fetch(`${API()}/vendor/review`, { headers: await authHeaders(), credentials: "include" });
  if (!res.ok) return null;
  const body = await res.json().catch(() => ({}));
  return (body.data ?? null) as VenueReview | null;
}

/** Sends the venue for review. Returns an error message, or null when it worked. */
export async function submitVenueForReview(): Promise<string | null> {
  try {
    const res = await fetch(`${API()}/vendor/review/submit`, {
      method: "POST",
      headers: await authHeaders(),
      credentials: "include",
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) return body.message || "Couldn't submit your venue. Please try again.";
    publish(body.data ?? null);
    return null;
  } catch {
    return "Unable to reach the server. Please check your connection.";
  }
}

/** The venue's review status, refreshed when the vendor comes back to the tab. Null for accounts without review. */
export function useVenueReview() {
  const [review, setReview] = useState<VenueReview | null | undefined>(undefined);

  const refresh = useCallback(async () => {
    try {
      publish(await fetchReview());
    } catch {
      // Keep what we have; the card simply doesn't change.
    }
  }, []);

  useEffect(() => {
    listeners.add(setReview);
    if (cached !== undefined) setReview(cached);
    void refresh();
    const onVisible = () => document.visibilityState === "visible" && void refresh();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      listeners.delete(setReview);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  return { review, refresh };
}
