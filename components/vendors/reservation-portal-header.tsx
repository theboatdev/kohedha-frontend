"use client";

import { cn } from "@/lib/utils";
import { LogOut, Menu } from "lucide-react";
import { useRouter } from "next/navigation";
import { useToast } from "@/hooks/use-toast";
import { signOutVendor } from "@/lib/auth";

interface ReservationPortalHeaderProps {
  pageTitle?: string;
  className?: string;
  sidebarOpen?: boolean;
  onToggleSidebar?: () => void;
  onMobileMenuToggle?: () => void;
  actions?: React.ReactNode;
}

export function ReservationPortalHeader({
  pageTitle = "Reserve",
  className,
  sidebarOpen = true,
  onToggleSidebar,
  onMobileMenuToggle,
  actions,
}: ReservationPortalHeaderProps) {
  const router = useRouter();
  const { toast } = useToast();

  const handleSignOut = async () => {
    try {
      await signOutVendor();
      toast({
        title: "Success",
        description: "You have been signed out",
        variant: "default",
      });
      router.push("/vendors/login");
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to sign out",
        variant: "destructive",
      });
    }
  };

  return (
    <header
      className={cn("font-dm-sans", className)}
      style={{
        position: "sticky",
        top: 0,
        zIndex: 20,
        height: "64px",
        background: "#ffffff",
        borderBottom: "1px solid #E8E8E4",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "0 16px",
        flexShrink: 0,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
        {/* Mobile hamburger — hidden on md+ */}
        <button
          className="md:hidden"
          onClick={onMobileMenuToggle}
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "transparent",
            border: "none",
            cursor: "pointer",
            padding: "6px",
            borderRadius: "8px",
            color: "#3A3A38",
          }}
          aria-label="Open navigation menu"
        >
          <Menu style={{ width: 22, height: 22 }} />
        </button>

        <h1
          className="font-poppins"
          style={{
            fontSize: "18px",
            color: "#3A3A38",
            letterSpacing: "-0.01em",
            fontWeight: 700,
          }}
        >
          {pageTitle}
        </h1>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
        {actions}
        <button
          onClick={handleSignOut}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "6px",
            background: "transparent",
            border: "1px solid #E8E8E4",
            borderRadius: "40px",
            padding: "6px 14px",
            fontSize: "13px",
            color: "#8A8A86",
            cursor: "pointer",
            transition: "all 0.2s ease",
          }}
          onMouseEnter={(e) => {
            (e.currentTarget as HTMLElement).style.background = "#F0F0EE";
            (e.currentTarget as HTMLElement).style.color = "#3A3A38";
            (e.currentTarget as HTMLElement).style.borderColor = "#E8E8E4";
          }}
          onMouseLeave={(e) => {
            (e.currentTarget as HTMLElement).style.background = "transparent";
            (e.currentTarget as HTMLElement).style.color = "#8A8A86";
            (e.currentTarget as HTMLElement).style.borderColor = "#E8E8E4";
          }}
        >
          <LogOut style={{ width: 13, height: 13 }} />
          <span className="hidden sm:inline">Sign Out</span>
        </button>
      </div>
    </header>
  );
}
