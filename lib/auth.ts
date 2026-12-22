import { vendorToken } from "@/lib/vendor-session";
import { clearVenueFeatures } from "@/lib/features";
export async function signOutVendor(): Promise<void> {
  try {
    const token = await vendorToken();
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    const res = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/vendor/logout`,
      {
        method: "POST",
        credentials: "include",
        headers,
      },
    );

    if (!res.ok) {
      console.error("Logout request failed:", res.status);
    }
  } catch (error) {
    console.error("Sign out error:", error);
  } finally {
    clearVenueFeatures();
    // Venues created from the admin panel also hold a Clerk session.
    const clerk = (window as unknown as { Clerk?: { session?: unknown; signOut: () => Promise<void> } }).Clerk;
    if (clerk?.session) {
      await clerk.signOut().catch((error) => console.error("Clerk sign out error:", error));
    }
  }
}

export type VenueChoice = { orgId: string; name: string };

export type VendorSessionResult =
  | { success: true; data: any; next: string }
  | { success: false; choices: VenueChoice[] }
  | { success: false; error: string; code?: string };

/** Where a signed-in vendor goes next, from their registration step. */
export function vendorHomeFor(registrationStep?: number): string {
  if (registrationStep === 1 || registrationStep === 0) return "/vendors/register/step-2";
  if (registrationStep === 2) return "/vendors/register/step-3";
  return "/vendors/dashboard";
}

const NEW_VENUE_SIGNUP_KEY = "kohedha_new_venue_signup";

/** Remembers, across Google's redirect, that this sign-up should set up a venue. */
export function markNewVenueSignup() {
  sessionStorage.setItem(NEW_VENUE_SIGNUP_KEY, "1");
}

/** True once after markNewVenueSignup. */
export function takeNewVenueSignup(): boolean {
  const marked = sessionStorage.getItem(NEW_VENUE_SIGNUP_KEY) !== null;
  sessionStorage.removeItem(NEW_VENUE_SIGNUP_KEY);
  return marked;
}

/**
 * Opens a venue for the signed-in Clerk user, after sign-in or a venue
 * switch. `orgId` picks the venue when the account belongs to several.
 * `createVenue` sets up a venue (tenant) with this user as Owner when they
 * have none: a vendor's own sign-up. Without it, such a user gets the error
 * code `no_venue`.
 *
 * There's no session token of our own: on success the venue is made the
 * Clerk session's active organization (every request then carries it in
 * the Clerk token), and the result says where to go next.
 */
export async function startVendorSession(
  clerkToken: string,
  orgId?: string,
  options: { createVenue?: boolean } = {},
): Promise<VendorSessionResult> {
  try {
    const res = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/vendor/clerk/session`,
      {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${clerkToken}`,
        },
        body: JSON.stringify({
          ...(orgId ? { orgId } : {}),
          ...(options.createVenue ? { createVenue: true } : {}),
        }),
      },
    );
    const data = await res.json().catch(() => ({}));

    if (res.ok && data.success) {
      const venueOrg: string | undefined = data.data?.tenant?.orgId;
      await makeActiveVenue(venueOrg);
      clearVenueFeatures();
      return {
        success: true,
        data: data.data,
        next: vendorHomeFor(data.data?.registrationStep),
      };
    }
    if (res.status === 409 && Array.isArray(data.choices)) {
      return { success: false, choices: data.choices };
    }
    return {
      success: false,
      error: data.message || "Sign-in failed. Please try again.",
      code: data.code,
    };
  } catch (error) {
    console.error("Vendor session error:", error);
    return {
      success: false,
      error: "Unable to reach the server. Please check your connection.",
    };
  }
}

/** Makes the venue the Clerk session's active organization, so the next requests' tokens carry it. */
async function makeActiveVenue(orgId?: string) {
  const clerk = (window as unknown as {
    Clerk?: { organization?: { id: string } | null; setActive: (params: { organization: string }) => Promise<void> };
  }).Clerk;
  if (!orgId || !clerk || clerk.organization?.id === orgId) return;
  await clerk.setActive({ organization: orgId });
}

export async function completeRegistrationStep(
  stepData: {
    currentStep: number;
    companyName?: string;
    businessRegistrationNo?: string;
    vendorMobile?: string;
    businessCategory?: string;
    location?: {
      businessName?: string;
      streetAddress?: string;
      city?: string;
      district?: string;
      postalCode?: string;
      country?: string;
      coordinates?: {
        lat?: number;
        lng?: number;
      };
    };
    website?: string;
    description?: string;
  },
  mainImageFile?: File,
): Promise<{
  success: boolean;
  message?: string;
  data?: any;
  error?: string;
}> {
  try {
    const token = await vendorToken();
    const headers: Record<string, string> = {};
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    let body: BodyInit;
    if (mainImageFile) {
      // Multipart request — used when an optional venue photo is attached.
      // Do NOT set Content-Type; the browser sets the multipart boundary.
      const formData = new FormData();
      formData.append("currentStep", String(stepData.currentStep));
      if (stepData.companyName !== undefined) {
        formData.append("companyName", stepData.companyName);
      }
      if (stepData.businessRegistrationNo !== undefined) {
        formData.append(
          "businessRegistrationNo",
          stepData.businessRegistrationNo,
        );
      }
      if (stepData.vendorMobile !== undefined) {
        formData.append("vendorMobile", stepData.vendorMobile);
      }
      if (stepData.businessCategory !== undefined) {
        formData.append("businessCategory", stepData.businessCategory);
      }
      if (stepData.location !== undefined) {
        formData.append("location", JSON.stringify(stepData.location));
      }
      if (stepData.website !== undefined) {
        formData.append("website", stepData.website);
      }
      if (stepData.description !== undefined) {
        formData.append("description", stepData.description);
      }
      formData.append("mainImage", mainImageFile);
      body = formData;
    } else {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(stepData);
    }

    const res = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/vendor/profile/complete`,
      {
        method: "PUT",
        credentials: "include",
        headers,
        body,
      },
    );

    const data = await res.json();

    if (!res.ok) {
      return {
        success: false,
        error: data.message || "Failed to complete registration step",
      };
    }

    return {
      success: true,
      message: data.message,
      data: data.data,
    };
  } catch (error) {
    console.error("Registration step error:", error);
    return {
      success: false,
      error: "Unable to reach server. Please check your connection.",
    };
  }
}

// Check whether the current session is an admin impersonating this vendor.
// Used to show the "you're being viewed by an admin" banner. Uses
// `authenticate` (not `protect`) server-side, so it also works mid
// registration.
export async function getImpersonationStatus(): Promise<{
  isImpersonating: boolean;
  adminCurrentlyViewing?: boolean;
  adminEmail?: string;
  adminName?: string;
}> {
  try {
    const token = await vendorToken();
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    const res = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/vendor/impersonation-status`,
      {
        method: "GET",
        credentials: "include",
        headers,
      },
    );

    if (!res.ok) return { isImpersonating: false, adminCurrentlyViewing: false };

    const data = await res.json().catch(() => ({}));

    return {
      isImpersonating: Boolean(data.isImpersonating),
      adminCurrentlyViewing: Boolean(data.adminCurrentlyViewing),
      adminEmail: data.adminEmail,
      adminName: data.adminName,
    };
  } catch (error) {
    console.error("Impersonation status check error:", error);
    return { isImpersonating: false, adminCurrentlyViewing: false };
  }
}

// Ends the current impersonation session (called from the vendor side,
// e.g. from the impersonation banner's "End Session" button).
export async function endImpersonationSession(): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const token = await vendorToken();
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    const res = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/vendor/impersonate/end`,
      {
        method: "POST",
        credentials: "include",
        headers,
      },
    );

    const data = await res.json().catch(() => ({}));

    if (res.ok && data.success) {
      return { success: true };
    }

    return {
      success: false,
      error: data.message || "Failed to end impersonation session",
    };
  } catch (error) {
    console.error("End impersonation error:", error);
    return {
      success: false,
      error: "Unable to reach server. Please check your connection.",
    };
  }
}

// Get current vendor profile
export async function getCurrentVendor(): Promise<{
  success: boolean;
  data?: any;
  error?: string;
}> {
  try {
    const token = await vendorToken();
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    const res = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/vendor/profile`,
      {
        method: "GET",
        credentials: "include",
        headers,
      },
    );

    const data = await res.json();

    if (!res.ok) {
      return {
        success: false,
        error: data.message || "Failed to fetch profile",
      };
    }

    return {
      success: true,
      data: data.data,
    };
  } catch (error) {
    console.error("Get profile error:", error);
    return {
      success: false,
      error: "Unable to reach server",
    };
  }
}
