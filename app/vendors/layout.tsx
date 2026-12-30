import type React from "react";
import { ClerkProvider } from "@clerk/nextjs";
import { RouteFeatureGate } from "@/components/vendors/feature-gate";

export default function VendorsLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <ClerkProvider>
      <RouteFeatureGate>{children}</RouteFeatureGate>
    </ClerkProvider>
  );
}
