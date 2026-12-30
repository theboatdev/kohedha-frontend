"use client";

import Link from "next/link";
import { useState } from "react";
import { CheckCircle2, Circle, Clock, AlertCircle, Loader2 } from "lucide-react";
import { submitVenueForReview, useVenueReview, type ReviewChecklistItem } from "@/lib/review";

const C = {
  card: "#FFFFFF",
  text: "#3A3A38",
  muted: "#8A8A86",
  rule: "rgba(0,0,0,0.08)",
  dark: "#3A3A38",
  green: "#1F8A4C",
  red: "#C8281A",
  amber: "#B7791F",
};

const LINKS: Record<ReviewChecklistItem["key"], string> = {
  profile: "/vendors/venue-details",
  menu: "/vendors/menu",
};

/**
 * Shows the vendor where their venue is on its way onto the Kohedha map:
 * what's left to do and Submit for review, then "in review", then a
 * rejection reason to act on. Hidden once the venue is live.
 */
export function ReviewStatusCard() {
  const { review } = useVenueReview();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!review) return null;
  const { status, reason } = review.review;
  if (status === "pending" || (status === "approved" && review.listing === "live")) return null;

  const submit = async () => {
    setSubmitting(true);
    setError(null);
    setError(await submitVenueForReview());
    setSubmitting(false);
  };

  const required = review.checklist.filter((item) => item.required);
  const doneCount = required.filter((item) => item.done).length;
  const canSubmit = status === "onboarding" || status === "rejected";

  const heading =
    status === "in_review"
      ? { icon: Clock, color: C.amber, title: "Your venue is in review", text: "We're checking your venue. We'll email you as soon as it's approved and live on the Kohedha map." }
      : status === "rejected"
        ? { icon: AlertCircle, color: C.red, title: "Your venue needs a few changes", text: reason ?? "Make the changes, then submit your venue again." }
        : status === "approved"
          ? { icon: CheckCircle2, color: C.green, title: "Your venue is approved", text: "Complete your business details and location to go live on the Kohedha map." }
          : { icon: Circle, color: C.muted, title: "Get your venue on the Kohedha map", text: `Finish these ${required.length} steps, then submit your venue for review. ${doneCount} of ${required.length} done.` };
  const HeadingIcon = heading.icon;

  return (
    <div style={{ padding: "16px 24px 0" }}>
      <section
        aria-label="Venue review"
        style={{ background: C.card, border: `1px solid ${C.rule}`, borderRadius: "14px", padding: "16px 18px" }}
      >
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", justifyContent: "space-between", gap: "12px" }}>
          <div style={{ display: "flex", gap: "10px", minWidth: 0, flex: "1 1 320px" }}>
            <HeadingIcon style={{ width: 18, height: 18, color: heading.color, flexShrink: 0, marginTop: 2 }} />
            <div style={{ minWidth: 0 }}>
              <p style={{ fontSize: "14px", fontWeight: 600, color: C.text }}>{heading.title}</p>
              <p style={{ fontSize: "13px", color: status === "rejected" ? C.text : C.muted, marginTop: 2, whiteSpace: "pre-line" }}>{heading.text}</p>
            </div>
          </div>
          {canSubmit && (
            <button
              type="button"
              onClick={submit}
              disabled={!review.ready || submitting}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                height: 36,
                padding: "0 16px",
                borderRadius: 10,
                border: "none",
                background: C.dark,
                color: "#FFFFFF",
                fontSize: "13px",
                fontWeight: 600,
                cursor: !review.ready || submitting ? "not-allowed" : "pointer",
                opacity: !review.ready || submitting ? 0.4 : 1,
                flexShrink: 0,
              }}
              title={review.ready ? undefined : "Finish the steps below first"}
            >
              {submitting && <Loader2 className="animate-spin" style={{ width: 14, height: 14 }} />}
              {status === "rejected" ? "Submit again" : "Submit for review"}
            </button>
          )}
        </div>

        {(canSubmit || status === "approved") && (
          <ul style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginTop: "12px", paddingLeft: 28 }}>
            {required.map((item) => (
              <li key={item.key}>
                <Link
                  href={LINKS[item.key]}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "6px 10px",
                    borderRadius: 999,
                    border: `1px solid ${item.done ? "rgba(31,138,76,0.25)" : C.rule}`,
                    background: item.done ? "rgba(31,138,76,0.06)" : "#F6F6F4",
                    color: item.done ? C.green : C.text,
                    fontSize: "12px",
                    fontWeight: 500,
                    textDecoration: "none",
                  }}
                >
                  {item.done ? <CheckCircle2 style={{ width: 13, height: 13 }} /> : <Circle style={{ width: 13, height: 13, color: C.muted }} />}
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        )}
        {error && <p style={{ fontSize: "13px", color: C.red, marginTop: 10, paddingLeft: 28 }}>{error}</p>}
      </section>
    </div>
  );
}
