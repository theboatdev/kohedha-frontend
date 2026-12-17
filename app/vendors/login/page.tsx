"use client";

import { Suspense, useEffect, useState, FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth, useSignIn } from "@clerk/nextjs";
import { Input } from "@/components/ui/input";
import { GoogleSignInButton } from "@/components/vendors/google-signin-button";
import { clerkErrorInfo } from "@/components/vendors/auth-shell";
import { Mail, Lock, KeyRound } from "lucide-react";

const C = {
  bg: "#0D0D0D",
  text: "#FFFFFF",
  muted: "rgba(255,255,255,0.48)",
  accent: "#F0F0EE",
  accentHover: "#E8E8E4",
  card: "#1A1A1A",
  inputBg: "#262626",
  rule: "rgba(255,255,255,0.09)",
};

const ERROR_MESSAGES: Record<string, string> = {
  no_account:
    "No Kohedha account uses that Google account. Create an account first, or accept your invitation email if a venue invited you.",
};

export default function VendorLoginPage() {
  // useSearchParams needs a Suspense boundary.
  return (
    <Suspense>
      <VendorLogin />
    </Suspense>
  );
}

function VendorLogin() {
  const router = useRouter();
  // Venues created from the admin panel sign in with Clerk.
  const { isLoaded, isSignedIn } = useAuth({ treatPendingAsSignedOut: false });
  const { signIn } = useSignIn();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  // Clerk may ask for an emailed code (new device or second factor).
  const [step, setStep] = useState<"credentials" | "code">("credentials");
  const [code, setCode] = useState("");
  const reason = useSearchParams().get("error");
  const [error, setError] = useState<string | null>(
    () => (reason && ERROR_MESSAGES[reason]) || null,
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isLoaded && isSignedIn) router.replace("/vendors/continue");
  }, [isLoaded, isSignedIn, router]);

  const goToVenue = async () => {
    const { error } = await signIn.finalize({
      navigate: ({ decorateUrl }) => {
        const url = decorateUrl("/vendors/continue");
        if (url.startsWith("http")) window.location.href = url;
        else router.push(url);
      },
    });
    if (error) setError(clerkErrorInfo(error, "Login failed. Please try again.").message);
  };

  // Moves a Clerk sign-in on after a password or code was accepted.
  const continueSignIn = async () => {
    if (signIn.status === "complete") return goToVenue();
    if (signIn.status === "needs_second_factor" || signIn.status === "needs_client_trust") {
      const { error } = await signIn.mfa.sendEmailCode();
      if (error) {
        setError(clerkErrorInfo(error, "Couldn't send the verification code.").message);
        return;
      }
      setStep("code");
      return;
    }
    setError("This account needs a sign-in step this page doesn't support. Please contact Kohedha support.");
  };

  const handleGoogle = async () => {
    setError(null);
    setIsSubmitting(true);
    try {
      const { error } = await signIn.sso({
        strategy: "oauth_google",
        redirectUrl: "/vendors/continue",
        redirectCallbackUrl: "/vendors/sso-callback",
      });
      if (error) setError(clerkErrorInfo(error, "Google sign-in failed.").message);
    } catch (err) {
      console.error("Google sign-in error:", err);
      setError("Google sign-in couldn't start. Please reload the page and try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (step === "code") {
      try {
        setIsSubmitting(true);
        const { error } = await signIn.mfa.verifyEmailCode({ code: code.trim() });
        if (error) {
          setError(clerkErrorInfo(error, "That code didn't work.").message);
          return;
        }
        await continueSignIn();
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    const trimmedEmail = email.trim().toLowerCase();

    if (!trimmedEmail || !password) {
      setError("Please enter both email and password.");
      return;
    }

    if (!process.env.NEXT_PUBLIC_API_URL) {
      setError("Login service is not configured. Please try again later.");
      return;
    }

    try {
      setIsSubmitting(true);

      const clerkAttempt = await signIn.password({ identifier: trimmedEmail, password });
      if (!clerkAttempt.error) {
        await continueSignIn();
        return;
      }
      const clerkError = clerkErrorInfo(clerkAttempt.error, "Login failed. Please try again.");
      setError(
        clerkError.code === "form_identifier_not_found"
          ? "No account with this email. Create an account first, or accept your invitation email."
          : clerkError.message,
      );
    } catch (err) {
      setError(
        "Unable to reach login service. Please check your connection and try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="font-dm-sans"
      style={{
        minHeight: "100vh",
        background: C.bg,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "48px 24px",
      }}
    >
      <div style={{ maxWidth: "420px", width: "100%" }}>
        {/* Header */}
        <div style={{ textAlign: "center", marginBottom: "36px" }}>
          <div
          className="font-poppins"
          style={{ fontSize: "28px", fontWeight: 700, color: C.text, marginBottom: "6px", letterSpacing: "-0.02em" }}
        >
          kohedha<span style={{ color: "#C8281A" }}>.</span>
        </div>
        <h1
          className="font-poppins"
            style={{
              fontSize: "36px",
              color: C.text,
              letterSpacing: "-0.02em",
              marginBottom: "8px",
            }}
          >
            Welcome Back
          </h1>
          <p style={{ fontSize: "15px", color: C.muted }}>
            Sign in to manage your venue
          </p>
        </div>

        {/* Card */}
        <div
          style={{
            background: C.card,
            borderRadius: "20px",
            border: `1px solid ${C.rule}`,
            padding: "36px",
          }}
        >
          <div style={{ marginBottom: "24px" }}>
            <GoogleSignInButton text="Continue with Google" dark onClick={handleGoogle} disabled={isSubmitting} />
          </div>

          <div
            style={{
              position: "relative",
              marginBottom: "24px",
              display: "flex",
              alignItems: "center",
              gap: "12px",
            }}
          >
            <div
              style={{
                flex: 1,
                height: "1px",
                background: C.rule,
              }}
            />
            <span
              style={{ fontSize: "12px", color: C.muted, whiteSpace: "nowrap" }}
            >
              or sign in with email
            </span>
            <div
              style={{
                flex: 1,
                height: "1px",
                background: C.rule,
              }}
            />
          </div>

          <form
            style={{ display: "flex", flexDirection: "column", gap: "18px" }}
            onSubmit={handleSubmit}
          >
            {step === "code" ? (
              <div>
                <label
                  style={{
                    display: "block",
                    fontSize: "13px",
                    fontWeight: 500,
                    color: C.text,
                    marginBottom: "6px",
                  }}
                >
                  Verification Code
                </label>
                <div style={{ position: "relative" }}>
                  <KeyRound
                    style={{
                      position: "absolute",
                      left: 12,
                      top: "50%",
                      transform: "translateY(-50%)",
                      width: 16,
                      height: 16,
                      color: C.muted,
                    }}
                  />
                  <Input
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    placeholder="6-digit code"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    className="pl-10 h-11"
                    style={{
                      paddingLeft: "36px",
                      background: C.inputBg,
                      border: `1px solid ${C.rule}`,
                      borderRadius: "10px",
                      fontSize: "14px",
                      color: C.text,
                    }}
                    required
                  />
                </div>
                <p style={{ marginTop: "6px", fontSize: "12px", color: C.muted }}>
                  We emailed a code to {email.trim()}.
                </p>
              </div>
            ) : (
            <>
            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "13px",
                  fontWeight: 500,
                  color: C.text,
                  marginBottom: "6px",
                }}
              >
                Email Address
              </label>
              <div style={{ position: "relative" }}>
                <Mail
                  style={{
                    position: "absolute",
                    left: 12,
                    top: "50%",
                    transform: "translateY(-50%)",
                    width: 16,
                    height: 16,
                    color: C.muted,
                  }}
                />
                <Input
                  type="email"
                  autoComplete="email"
                  placeholder="vendor@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pl-10 h-11"
                  style={{
                    paddingLeft: "36px",
                    background: C.inputBg,
                    border: `1px solid ${C.rule}`,
                    borderRadius: "10px",
                    fontSize: "14px",
                    color: C.text,
                  }}
                  required
                />
              </div>
            </div>

            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "13px",
                  fontWeight: 500,
                  color: C.text,
                  marginBottom: "6px",
                }}
              >
                Password
              </label>
              <div style={{ position: "relative" }}>
                <Lock
                  style={{
                    position: "absolute",
                    left: 12,
                    top: "50%",
                    transform: "translateY(-50%)",
                    width: 16,
                    height: 16,
                    color: C.muted,
                  }}
                />
                <Input
                  type="password"
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-10 h-11"
                  style={{
                    paddingLeft: "36px",
                    background: C.inputBg,
                    border: `1px solid ${C.rule}`,
                    borderRadius: "10px",
                    fontSize: "14px",
                    color: C.text,
                  }}
                  required
                />
              </div>
            </div>
            </>
            )}

            {error && (
              <div
                style={{
                  padding: "10px 14px",
                  background: "rgba(229,57,53,0.08)",
                  border: "1px solid rgba(229,57,53,0.2)",
                  borderRadius: "10px",
                }}
              >
                <p style={{ fontSize: "13px", color: "#C62828" }}>{error}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              style={{
                width: "100%",
                height: "44px",
                background: isSubmitting ? "rgba(255,255,255,0.12)" : C.accent,
                color: isSubmitting ? C.muted : "#0D0D0D",
                border: "none",
                borderRadius: "40px",
                fontSize: "14px",
                fontWeight: 600,
                cursor: isSubmitting ? "not-allowed" : "pointer",
                transition: "background 0.2s",
              }}
              onMouseEnter={(e) => {
                if (!isSubmitting) {
                  e.currentTarget.style.background = C.accentHover;
                }
              }}
              onMouseLeave={(e) => {
                if (!isSubmitting) {
                  e.currentTarget.style.background = C.accent;
                }
              }}
            >
              {isSubmitting ? "Signing in…" : step === "code" ? "Verify" : "Sign In"}
            </button>
          </form>

          <p
            style={{
              marginTop: "20px",
              fontSize: "13px",
              textAlign: "center",
              color: C.muted,
            }}
          >
            New vendor?{" "}
            <Link
              href="/vendors/register"
              style={{
                color: C.accent,
                fontWeight: 600,
                textDecoration: "underline",
                textUnderlineOffset: "2px",
              }}
            >
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
