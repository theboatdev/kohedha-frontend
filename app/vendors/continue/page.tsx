"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth, useClerk } from "@clerk/nextjs";
import { startVendorSession, takeNewVenueSignup, type VenueChoice } from "@/lib/auth";
import { AUTH_COLORS as C, AuthButton, AuthError, AuthShell } from "@/components/vendors/auth-shell";

/**
 * After any Clerk sign-in (login, Google, accepted invitation, sign-up):
 * opens the vendor session for the user's venue, or lets them pick one when
 * they belong to several, then goes to the dashboard or the profile steps.
 * Right after a sign-up (`?new=1`, or the flag kept across Google's
 * redirect) it sets up the vendor's venue first; someone signed in without a
 * venue can set one up here too.
 */
export default function VendorContinuePage() {
  return (
    <Suspense fallback={<OpeningVenue />}>
      <ContinueToVenue />
    </Suspense>
  );
}

function OpeningVenue({ settingUp = false }: { settingUp?: boolean }) {
  return (
    <AuthShell title={settingUp ? "Setting up your venue" : "Opening your venue"}>
      <p style={{ fontSize: "14px", color: C.muted, textAlign: "center" }}>
        {settingUp ? "Creating your venue's workspace. This takes a few seconds…" : "One moment…"}
      </p>
    </AuthShell>
  );
}

function ContinueToVenue() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const clerk = useClerk();
  // Sessions stay "pending" until an organization is active; that's still signed in.
  const { isLoaded, isSignedIn, getToken } = useAuth({ treatPendingAsSignedOut: false });
  const [choices, setChoices] = useState<VenueChoice[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [noVenue, setNoVenue] = useState(false);
  const [settingUp, setSettingUp] = useState(false);
  const [busy, setBusy] = useState(false);
  const started = useRef(false);

  const open = useCallback(
    async (orgId?: string, createVenue = false) => {
      setBusy(true);
      setError(null);
      setNoVenue(false);
      setSettingUp(createVenue);
      try {
        const token = await getToken();
        if (!token) {
          router.replace("/vendors/login");
          return;
        }
        const result = await startVendorSession(token, orgId, { createVenue });
        if (result.success) {
          // startVendorSession made the venue the session's active organization.
          router.replace(result.next);
          return;
        }
        if ("choices" in result) {
          setChoices(result.choices);
          return;
        }
        if (result.code === "no_venue") {
          setNoVenue(true);
          return;
        }
        setError(result.error);
      } finally {
        setBusy(false);
        setSettingUp(false);
      }
    },
    [clerk, getToken, router],
  );

  useEffect(() => {
    if (!isLoaded || started.current) return;
    started.current = true;
    if (!isSignedIn) {
      router.replace("/vendors/login");
      return;
    }
    // Read both, so the flag never lingers for a later sign-in.
    const fromSignupFlag = takeNewVenueSignup();
    const isNewSignup = searchParams.get("new") === "1" || fromSignupFlag;
    void open(undefined, isNewSignup);
  }, [isLoaded, isSignedIn, open, router, searchParams]);

  const backToLogin = async () => {
    await clerk.signOut({ redirectUrl: "/vendors/login" });
  };

  if (error) {
    return (
      <AuthShell title="Can't open your venue">
        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <AuthError>{error}</AuthError>
          <AuthButton type="button" onClick={backToLogin}>
            Back to sign in
          </AuthButton>
        </div>
      </AuthShell>
    );
  }

  if (noVenue) {
    return (
      <AuthShell
        title="Set up your venue"
        subtitle={`${clerk.user?.primaryEmailAddress?.emailAddress ?? "Your account"} isn't part of a venue yet.`}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          <p style={{ fontSize: "14px", color: C.muted, lineHeight: 1.6 }}>
            Set up a new venue and you&apos;ll be its owner. If you work at a venue that&apos;s already on Kohedha, ask
            its owner to invite you instead.
          </p>
          <AuthButton type="button" disabled={busy} onClick={() => open(undefined, true)}>
            {busy ? "Setting up…" : "Set up my venue"}
          </AuthButton>
          <button
            type="button"
            onClick={backToLogin}
            style={{ fontSize: "13px", color: C.muted, textDecoration: "underline", background: "none", border: "none", cursor: "pointer" }}
          >
            Use a different account
          </button>
        </div>
      </AuthShell>
    );
  }

  if (choices) {
    return (
      <AuthShell title="Choose a venue" subtitle="Your account belongs to more than one venue.">
        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          {choices.map((choice) => (
            <button
              key={choice.orgId}
              type="button"
              disabled={busy}
              onClick={() => open(choice.orgId)}
              style={{
                width: "100%",
                padding: "14px 16px",
                textAlign: "left",
                background: C.inputBg,
                color: C.text,
                border: `1px solid ${C.rule}`,
                borderRadius: "12px",
                fontSize: "15px",
                fontWeight: 600,
                cursor: busy ? "not-allowed" : "pointer",
              }}
            >
              {choice.name}
            </button>
          ))}
        </div>
      </AuthShell>
    );
  }

  return <OpeningVenue settingUp={settingUp} />;
}
