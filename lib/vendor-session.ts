"use client";

/**
 * The vendor app signs every API request with the Clerk session token
 * (`Authorization: Bearer …`); there is no token of our own. The session's
 * active organization is the venue, so switching venue is Clerk's
 * `setActive({ organization })`. Clerk keeps the token fresh (it lasts about
 * a minute and is renewed in the background), so nothing here renews.
 *
 * An admin viewing a venue ("view as vendor") is signed in by an httpOnly
 * cookie the backend set; requests carry it with `credentials: "include"`.
 */

type ClerkGlobal = {
  loaded?: boolean;
  session?: { getToken: () => Promise<string | null> } | null;
};

const clerkGlobal = () =>
  typeof window === "undefined" ? undefined : (window as unknown as { Clerk?: ClerkGlobal }).Clerk;

/** Clerk once it has loaded (requests made while the page starts wait for it), or null after 10s. */
async function loadedClerk(timeoutMs = 10_000): Promise<ClerkGlobal | null> {
  const started = Date.now();
  for (;;) {
    const clerk = clerkGlobal();
    if (clerk?.loaded) return clerk;
    if (Date.now() - started > timeoutMs) return clerk ?? null;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

let cleared = false;

/** The Clerk session token for a vendor API request, or null when nobody is signed in. */
export async function vendorToken(): Promise<string | null> {
  // The old sign-in kept its own token here; nothing reads it any more.
  if (!cleared && typeof window !== "undefined") {
    cleared = true;
    localStorage.removeItem("auth_token");
  }
  const clerk = await loadedClerk();
  try {
    return (await clerk?.session?.getToken()) ?? null;
  } catch (error) {
    console.error("Clerk token error:", error);
    return null;
  }
}

/** `{ Authorization: "Bearer …" }` for a vendor API request, or `{}` when nobody is signed in. */
export async function vendorAuthHeader(): Promise<Record<string, string>> {
  const token = await vendorToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}
