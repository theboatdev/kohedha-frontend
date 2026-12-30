"use client";

import { useEffect, useState, FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth, useSignUp } from "@clerk/nextjs";
import { Input } from "@/components/ui/input";
import { GoogleSignInButton } from "@/components/vendors/google-signin-button";
import { clerkErrorInfo } from "@/components/vendors/auth-shell";
import { markNewVenueSignup } from "@/lib/auth";
import { isPasswordValid } from "@/lib/password-validation";
import { PasswordStrengthHelper } from "@/components/vendors/password-strength-helper";
import { Mail, Lock, CheckCircle2 } from "lucide-react";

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

const benefits = [
  {
    title: "Reach More Customers",
    body: "Showcase your venue to engaged users actively searching for experiences.",
    color: "#F0F0EE",
    iconColor: "#3A3A38",
  },
  {
    title: "Manage Deals & Events",
    body: "Create promotional offers and event listings with an intuitive dashboard.",
    color: "rgba(255,255,255,0.08)",
    iconColor: "#F6F6F4",
  },
  {
    title: "Track Performance",
    body: "Get insights on views, engagement, and customer interactions.",
    color: "#F0F0EE",
    iconColor: "#3A3A38",
  },
];

/**
 * A vendor's own sign-up, through Clerk: email and password (with an email
 * code) or Google. /vendors/continue then sets up their venue (a tenant with
 * its own database, with them as Owner) and continues to registration step 2.
 */
export default function VendorRegisterPage() {
  const router = useRouter();
  const { isLoaded, isSignedIn } = useAuth({ treatPendingAsSignedOut: false });
  const { signUp } = useSignUp();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"details" | "code">("details");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Already signed in: carry on to the venue.
  useEffect(() => {
    if (isLoaded && isSignedIn) router.replace("/vendors/continue");
  }, [isLoaded, isSignedIn, router]);

  const go = (url: string) => {
    if (url.startsWith("http")) window.location.href = url;
    else router.push(url);
  };

  const finish = async () => {
    if (signUp.status !== "complete") {
      setError(`Clerk still needs: ${signUp.missingFields.join(", ") || "more details"}. Please contact Kohedha support.`);
      return;
    }
    markNewVenueSignup();
    const { error: finalizeError } = await signUp.finalize({
      navigate: ({ decorateUrl }) => go(decorateUrl("/vendors/continue?new=1")),
    });
    if (finalizeError) setError(clerkErrorInfo(finalizeError, "Couldn't sign you in.").message);
  };

  const startSignUp = async () => {
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !password || !confirmPassword) {
      setError("Please fill in all fields.");
      return;
    }
    if (!isPasswordValid(password)) {
      setError("Please ensure your password meets all requirements below.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    const { error: createError } = await signUp.password({ emailAddress: trimmedEmail, password });
    if (createError) {
      const info = clerkErrorInfo(createError, "Couldn't create your account.");
      setError(
        info.code === "form_identifier_exists"
          ? "An account with this email already exists. Sign in instead."
          : info.message,
      );
      return;
    }
    if (signUp.status === "complete") return finish();
    if (signUp.unverifiedFields.includes("email_address")) {
      const { error: sendError } = await signUp.verifications.sendEmailCode();
      if (sendError) {
        setError(clerkErrorInfo(sendError, "Couldn't send the verification code.").message);
        return;
      }
      setStep("code");
      return;
    }
    setError(`Clerk still needs: ${signUp.missingFields.join(", ") || "more details"}. Please contact Kohedha support.`);
  };

  const verifyCode = async () => {
    if (!code.trim()) {
      setError("Enter the code from your email.");
      return;
    }
    const { error: verifyError } = await signUp.verifications.verifyEmailCode({ code: code.trim() });
    if (verifyError) {
      setError(clerkErrorInfo(verifyError, "That code didn't work.").message);
      return;
    }
    return finish();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      if (step === "details") await startSignUp();
      else await verifyCode();
    } catch (err) {
      console.error("Sign-up error:", err);
      setError("Unable to reach the sign-up service. Please check your connection and try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setIsSubmitting(true);
    try {
      markNewVenueSignup();
      const { error: ssoError } = await signUp.sso({
        strategy: "oauth_google",
        redirectUrl: "/vendors/continue?new=1",
        redirectCallbackUrl: "/vendors/sso-callback",
      });
      if (ssoError) setError(clerkErrorInfo(ssoError, "Google sign-up failed.").message);
    } catch (err) {
      console.error("Google sign-up error:", err);
      setError("Google sign-up couldn't start. Please reload the page and try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const resendCode = async () => {
    setError(null);
    const { error: sendError } = await signUp.verifications.sendEmailCode();
    if (sendError) setError(clerkErrorInfo(sendError, "Couldn't send the code again.").message);
  };

  return (
    <div
      className="font-dm-sans flex items-center justify-center px-4 py-10 sm:px-6 lg:px-8"
      style={{
        minHeight: "100vh",
        background: C.bg,
      }}
    >
      <div
        className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-center w-full"
        style={{ maxWidth: "960px" }}
      >
        {/* Left - Branding */}
        <div className="hidden lg:block">
          <div
            className="font-poppins"
            style={{ fontSize: "26px", fontWeight: 700, color: C.text, marginBottom: "20px", letterSpacing: "-0.02em" }}
          >
            kohedha<span style={{ color: "#C8281A" }}>.</span>
          </div>
          <h1
            className="font-poppins"
            style={{
              fontSize: "clamp(36px,4vw,52px)",
              color: C.text,
              letterSpacing: "-0.02em",
              lineHeight: 1.15,
              marginBottom: "16px",
            }}
          >
            Grow Your
            <br />
            Business
          </h1>
          <p
            style={{
              fontSize: "15px",
              color: C.muted,
              lineHeight: 1.75,
              marginBottom: "36px",
              maxWidth: "380px",
            }}
          >
            Join Sri Lanka's premier platform for venues, dining, and
            experiences. Connect with thousands of potential customers.
          </p>

          <div
            style={{ display: "flex", flexDirection: "column", gap: "16px" }}
          >
            {benefits.map(({ title, body, color, iconColor }) => (
              <div
                key={title}
                style={{
                  display: "flex",
                  gap: "14px",
                  alignItems: "flex-start",
                }}
              >
                <div
                  style={{
                    width: "36px",
                    height: "36px",
                    borderRadius: "10px",
                    background: color,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                    marginTop: "2px",
                  }}
                >
                  <CheckCircle2
                    style={{ width: 16, height: 16, color: iconColor }}
                  />
                </div>
                <div>
                  <p
                    style={{
                      fontWeight: 600,
                      color: C.text,
                      marginBottom: "3px",
                      fontSize: "14px",
                    }}
                  >
                    {title}
                  </p>
                  <p
                    style={{
                      fontSize: "13px",
                      color: C.muted,
                      lineHeight: 1.65,
                    }}
                  >
                    {body}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right - Form */}
        <div>
          <div style={{ marginBottom: "24px" }}>
            <h2
              className="font-poppins"
              style={{
                fontSize: "26px",
                fontWeight: 700,
                color: C.text,
                letterSpacing: "-0.02em",
                marginBottom: "6px",
              }}
            >
              Create Your Account
            </h2>
            <p style={{ fontSize: "14px", color: C.muted }}>
              Start showcasing your venue on Kohedha today
            </p>
          </div>

          <div
            style={{
              background: C.card,
              borderRadius: "20px",
              border: `1px solid ${C.rule}`,
              padding: "32px",
            }}
          >
            <div style={{ marginBottom: "22px" }}>
              <GoogleSignInButton text="Sign up with Google" dark onClick={handleGoogle} disabled={isSubmitting} />
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "12px",
                marginBottom: "22px",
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
                style={{
                  fontSize: "12px",
                  color: C.muted,
                  whiteSpace: "nowrap",
                }}
              >
                or continue with email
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
              style={{ display: "flex", flexDirection: "column", gap: "16px" }}
              onSubmit={handleSubmit}
            >
              {step === "code" ? (
              <div>
                <label
                  htmlFor="signup-code"
                  style={{
                    display: "block",
                    fontSize: "13px",
                    fontWeight: 500,
                    color: C.text,
                    marginBottom: "6px",
                  }}
                >
                  Verification code
                </label>
                <p style={{ fontSize: "13px", color: C.muted, marginBottom: "10px" }}>
                  We emailed a code to {email.trim().toLowerCase()}.
                </p>
                <Input
                  id="signup-code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  autoFocus
                  placeholder="6-digit code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  style={{
                    background: C.inputBg,
                    border: `1px solid ${C.rule}`,
                    borderRadius: "10px",
                    fontSize: "14px",
                    height: "42px",
                    color: C.text,
                    letterSpacing: "0.2em",
                  }}
                  required
                />
                <div style={{ display: "flex", justifyContent: "space-between", marginTop: "10px", fontSize: "13px" }}>
                  <button type="button" onClick={resendCode} style={{ color: C.muted, textDecoration: "underline", background: "none", border: "none", cursor: "pointer" }}>
                    Send the code again
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStep("details");
                      setCode("");
                      setError(null);
                    }}
                    style={{ color: C.muted, textDecoration: "underline", background: "none", border: "none", cursor: "pointer" }}
                  >
                    Use a different email
                  </button>
                </div>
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
                      width: 15,
                      height: 15,
                      color: C.muted,
                    }}
                  />
                  <Input
                    type="email"
                    placeholder="vendor@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    style={{
                      paddingLeft: "36px",
                      background: C.inputBg,
                      border: `1px solid ${C.rule}`,
                      borderRadius: "10px",
                      fontSize: "14px",
                      height: "42px",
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
                      width: 15,
                      height: 15,
                      color: C.muted,
                    }}
                  />
                  <Input
                    type="password"
                    placeholder="Create a secure password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    style={{
                      paddingLeft: "36px",
                      background: C.inputBg,
                      border: `1px solid ${C.rule}`,
                      borderRadius: "10px",
                      fontSize: "14px",
                      height: "42px",
                      color: C.text,
                    }}
                    required
                  />
                </div>
                <PasswordStrengthHelper
                  password={password}
                  colors={{ text: C.text, muted: C.muted, accent: C.accent }}
                />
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
                  Confirm Password
                </label>
                <div style={{ position: "relative" }}>
                  <Lock
                    style={{
                      position: "absolute",
                      left: 12,
                      top: "50%",
                      transform: "translateY(-50%)",
                      width: 15,
                      height: 15,
                      color: C.muted,
                    }}
                  />
                  <Input
                    type="password"
                    placeholder="Re-enter your password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    style={{
                      paddingLeft: "36px",
                      background: C.inputBg,
                      border: `1px solid ${C.rule}`,
                      borderRadius: "10px",
                      fontSize: "14px",
                      height: "42px",
                      color: C.text,
                    }}
                    required
                  />
                </div>
              </div>
              </>
              )}

              {/* Clerk's bot protection renders here when it needs to. */}
              <div id="clerk-captcha" />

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
                  background: isSubmitting ? "rgba(255,255,255,0.08)" : C.accent,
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
                {step === "code"
                  ? isSubmitting
                    ? "Verifying…"
                    : "Verify email"
                  : isSubmitting
                    ? "Creating account…"
                    : "Create Vendor Account"}
              </button>
            </form>

            <div style={{ marginTop: "18px" }}>
              <p
                style={{
                  fontSize: "11px",
                  textAlign: "center",
                  color: C.muted,
                  marginBottom: "10px",
                }}
              >
                By creating an account you agree to our{" "}
                <Link
                  href="/terms"
                  style={{ color: C.text, textDecoration: "underline" }}
                >
                  Terms
                </Link>{" "}
                and{" "}
                <Link
                  href="/privacy"
                  style={{ color: C.text, textDecoration: "underline" }}
                >
                  Privacy Policy
                </Link>
              </p>
              <p
                style={{
                  fontSize: "13px",
                  textAlign: "center",
                  color: C.muted,
                }}
              >
                Already have an account?{" "}
                <Link
                  href="/vendors/login"
                  style={{
                    color: C.accent,
                    fontWeight: 600,
                    textDecoration: "underline",
                    textUnderlineOffset: "2px",
                  }}
                >
                  Sign in
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

