"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useClerk, useSignIn } from "@clerk/nextjs";
import { Loader2 } from "lucide-react";
import {
  AuthButton,
  AuthError,
  AuthShell,
  clerkErrorInfo,
} from "@/components/vendors/auth-shell";
import { clearVenueFeatures } from "@/lib/features";

/**
 * Landing page for Clerk Actor Token impersonation started from the Admin Panel:
 * `/vendors/impersonate?ticket=<actorToken>&org=<clerkOrgId>`
 *
 * Consumes the one-time Clerk actor ticket, activates the target venue's
 * organization on the impersonated session, and redirects into the vendor portal.
 */
export default function VendorImpersonatePage() {
  return (
    <Suspense>
      <ImpersonateHandover />
    </Suspense>
  );
}

function ImpersonateHandover() {
  const router = useRouter();
  const params = useSearchParams();
  const ticket = params.get("ticket") || params.get("__clerk_ticket");
  const orgId = params.get("org");

  const { signIn, fetchStatus } = useSignIn();
  const clerk = useClerk();

  const started = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [needsSignOut, setNeedsSignOut] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!ticket) {
      setError("Missing impersonation ticket. Start a new session from the Admin Panel.");
      return;
    }
    if (!clerk.loaded || fetchStatus === "fetching" || started.current) return;
    started.current = true;

    (async () => {
      try {
        const { error: ticketError } = await signIn.ticket({ ticket });
        if (ticketError) {
          const info = clerkErrorInfo(ticketError, "Couldn't start impersonation session");
          if (info.code === "session_exists") {
            setNeedsSignOut(true);
            setError(
              "Another Clerk session is active in this browser. Enable Multi-Session in Clerk, or sign out here to continue.",
            );
            return;
          }
          setError(info.message);
          return;
        }

        if (signIn.status !== "complete") {
          setError("Impersonation ticket could not be completed. Start a new session from the Admin Panel.");
          return;
        }

        const finished = await signIn.finalize({
          navigate: async () => {
            if (orgId) {
              await clerk.setActive({ organization: orgId }).catch((err) => {
                console.error("Failed to set active organization for impersonation:", err);
              });
            }
            clearVenueFeatures();
            router.replace("/vendors/dashboard");
          },
        });

        if (finished.error) {
          setError(clerkErrorInfo(finished.error, "Couldn't activate impersonation session").message);
        }
      } catch (err) {
        console.error("Impersonation handover error:", err);
        setError("Unable to start impersonation session. Please try again from the Admin Panel.");
      }
    })();
  }, [ticket, orgId, clerk, signIn, fetchStatus, router]);

  if (error) {
    return (
      <AuthShell
        title="Admin View"
        subtitle="We couldn't open the impersonated vendor session."
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <AuthError>{error}</AuthError>
          {needsSignOut ? (
            <AuthButton
              type="button"
              busy={busy}
              onClick={async () => {
                setBusy(true);
                clearVenueFeatures();
                try {
                  await clerk.signOut();
                } catch (err) {
                  console.error("Sign-out before impersonation failed:", err);
                } finally {
                  window.location.reload();
                }
              }}
            >
              {busy ? "Signing out…" : "Sign out and open vendor view"}
            </AuthButton>
          ) : (
            <AuthButton type="button" onClick={() => router.replace("/vendors/login")}>
              Go to vendor sign in
            </AuthButton>
          )}
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Opening vendor view"
      subtitle="Starting your Clerk impersonation session…"
    >
      <div style={{ display: "flex", justifyContent: "center", padding: "24px 0" }}>
        <Loader2 className="animate-spin" style={{ width: 28, height: 28, color: "#8A8A86" }} />
      </div>
    </AuthShell>
  );
}
