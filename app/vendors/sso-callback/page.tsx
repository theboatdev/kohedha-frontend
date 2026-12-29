"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { HandleSSOCallback } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { AuthShell } from "@/components/vendors/auth-shell";

/** Google sign-in through Clerk comes back here, then continues to the venue. */
export default function VendorSSOCallbackPage() {
  const router = useRouter();
  // Clerk's callback stops without navigating when it can't finish (e.g. no account for that Google email).
  const [stuck, setStuck] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setStuck(true), 10000);
    return () => clearTimeout(timer);
  }, []);

  const go = (url: string) => {
    if (url.startsWith("http")) window.location.href = url;
    else router.push(url);
  };

  return (
    <AuthShell
      title={stuck ? "Sign-in didn't finish" : "Signing you in"}
      subtitle={
        stuck ? (
          <>
            New to Kohedha?{" "}
            <Link href="/vendors/register" style={{ textDecoration: "underline" }}>
              Create an account
            </Link>{" "}
            or{" "}
            <Link href="/vendors/login" style={{ textDecoration: "underline" }}>
              go back to sign in
            </Link>
            .
          </>
        ) : (
          "One moment…"
        )
      }
    >
      <HandleSSOCallback
        navigateToApp={({ decorateUrl }) => go(decorateUrl("/vendors/continue"))}
        navigateToSignIn={() => router.push("/vendors/login")}
        navigateToSignUp={() => router.push("/vendors/register")}
      />
    </AuthShell>
  );
}
