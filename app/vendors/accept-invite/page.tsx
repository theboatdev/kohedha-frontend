"use client";

import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth, useClerk, useSignIn, useSignUp } from "@clerk/nextjs";
import { Lock, User } from "lucide-react";
import {
  AuthButton,
  AuthError,
  AuthField,
  AuthNote,
  AuthShell,
  authLinkStyle,
  clerkErrorInfo,
} from "@/components/vendors/auth-shell";

/**
 * Invitation emails land here (CLERK_INVITATION_REDIRECT_URL on the backend).
 * Clerk adds `__clerk_ticket` and `__clerk_status`: `sign_up` for someone
 * new, `sign_in` for an existing account, `complete` once accepted.
 */
export default function AcceptInvitePage() {
  return (
    <Suspense>
      <AcceptInvite />
    </Suspense>
  );
}

function AcceptInvite() {
  const router = useRouter();
  const params = useSearchParams();
  const ticket = params.get("__clerk_ticket");
  const status = params.get("__clerk_status");
  const { signUp } = useSignUp();
  const { signIn } = useSignIn();
  const clerk = useClerk();
  const { isLoaded, isSignedIn } = useAuth({ treatPendingAsSignedOut: false });

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const goOn = ({ decorateUrl }: { decorateUrl: (url: string) => string }) => {
    const url = decorateUrl("/vendors/continue");
    if (url.startsWith("http")) window.location.href = url;
    else router.push(url);
  };

  if (!ticket || status === "complete") {
    return (
      <AuthShell
        title={status === "complete" ? "Already accepted" : "Invitation link"}
        subtitle={
          status === "complete"
            ? "You've already joined this venue."
            : "This link is missing its invitation code. Open the link from your email again."
        }
      >
        <AuthButton type="button" onClick={() => router.push("/vendors/login")}>
          Go to sign in
        </AuthButton>
      </AuthShell>
    );
  }

  // One account per browser: someone else (e.g. the admin) must sign out before accepting.
  if (isLoaded && isSignedIn) {
    const current = clerk.user?.primaryEmailAddress?.emailAddress;
    return (
      <AuthShell
        title="You're invited"
        subtitle={`You're signed in as ${current ?? "another account"}. Sign out to accept this invitation.`}
      >
        <AuthButton
          type="button"
          busy={busy}
          onClick={async () => {
            setBusy(true);
            await clerk.signOut({ redirectUrl: window.location.href });
          }}
        >
          {busy ? "Signing out…" : "Sign out and continue"}
        </AuthButton>
      </AuthShell>
    );
  }

  const createAccount = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const { error } = await signUp.create({
        strategy: "ticket",
        ticket,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        password,
      });
      if (error) return setError(clerkErrorInfo(error, "Couldn't create your account").message);
      if (signUp.status !== "complete") {
        return setError(
          `Clerk still needs: ${signUp.missingFields.join(", ") || "more details"}. Please contact Kohedha support.`,
        );
      }
      const finished = await signUp.finalize({ navigate: goOn });
      if (finished.error) setError(clerkErrorInfo(finished.error, "Couldn't sign you in").message);
    } catch (err) {
      console.error("Accept invitation error:", err);
      setError("Unable to reach the sign-in service. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const joinWithExistingAccount = async () => {
    setError(null);
    setBusy(true);
    try {
      const { error } = await signIn.ticket({ ticket });
      if (error) return setError(clerkErrorInfo(error, "Couldn't accept the invitation").message);
      if (signIn.status !== "complete") {
        return setError("Your account needs another sign-in step. Sign in from the login page, then open the link again.");
      }
      const finished = await signIn.finalize({ navigate: goOn });
      if (finished.error) setError(clerkErrorInfo(finished.error, "Couldn't sign you in").message);
    } catch (err) {
      console.error("Accept invitation error:", err);
      setError("Unable to reach the sign-in service. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  if (status === "sign_in") {
    return (
      <AuthShell title="You're invited" subtitle="Join your venue on Kohedha with your existing account.">
        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          {error && <AuthError>{error}</AuthError>}
          <AuthButton type="button" busy={busy} onClick={joinWithExistingAccount}>
            {busy ? "Joining…" : "Accept invitation"}
          </AuthButton>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="You're invited" subtitle="Create your account to start managing your venue.">
      <form style={{ display: "flex", flexDirection: "column", gap: "18px" }} onSubmit={createAccount}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
          <AuthField
            label="First Name"
            icon={User}
            placeholder="First name"
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            autoComplete="given-name"
            required
          />
          <AuthField
            label="Last Name"
            placeholder="Last name"
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            autoComplete="family-name"
          />
        </div>
        <AuthField
          label="Password"
          icon={Lock}
          type="password"
          placeholder="Choose a password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="new-password"
          hint="Use a long passphrase you don't use anywhere else."
          required
        />
        {error && <AuthError>{error}</AuthError>}
        {/* Clerk's bot protection mounts here when it's turned on. */}
        <div id="clerk-captcha" />
        <AuthButton busy={busy}>{busy ? "Creating account…" : "Create Account"}</AuthButton>
      </form>
      <AuthNote>
        Already have an account?{" "}
        <Link href="/vendors/login" style={authLinkStyle}>
          Sign in
        </Link>
      </AuthNote>
    </AuthShell>
  );
}
