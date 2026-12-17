import { clerkMiddleware } from "@clerk/nextjs/server";

// Clerk runs only on the vendor dashboard; the public site doesn't use it.
export default clerkMiddleware();

export const config = {
  matcher: ["/vendors/:path*"],
};
