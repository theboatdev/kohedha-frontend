import { vendorToken } from "@/lib/vendor-session";

export interface TeamMember {
  id: string;
  clerkUserId: string;
  name: string | null;
  email: string;
  roleKey: string;
  status: "active" | "removed";
  joinedAt: string;
  removedAt: string | null;
}

export interface TeamInvitation {
  id: string;
  email: string;
  roleKey: string | null;
  createdAt: string;
  expiresAt: string | null;
}

export interface TeamRole {
  key: string;
  name: string;
  description: string;
  permissions: string[];
  system: boolean;
  memberCount: number;
}

export interface TeamOverview {
  members: TeamMember[];
  invitations: TeamInvitation[];
  roles: TeamRole[];
  limits: {
    maxStaff: number;
  };
  canManage: boolean;
  currentMemberId: string | null;
}

export class TeamApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
    this.name = "TeamApiError";
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const token = await vendorToken();
  const headers: Record<string, string> = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";

  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/vendor/team${path}`, {
    method,
    credentials: "include",
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok || payload.success === false) {
    throw new TeamApiError(
      payload.message || `Request failed (${res.status})`,
      res.status,
      payload.code,
    );
  }
  return payload.data as T;
}

export const getVendorTeam = () => request<TeamOverview>("GET", "");

export const inviteVendorTeamMember = (email: string, roleKey: string) =>
  request<TeamInvitation>("POST", "/invitations", { email, roleKey });

export const revokeVendorTeamInvitation = (invitationId: string) =>
  request<{ id: string; email: string; revoked: boolean }>(
    "DELETE",
    `/invitations/${encodeURIComponent(invitationId)}`,
  );

export const changeVendorTeamMemberRole = (memberId: string, roleKey: string) =>
  request<TeamMember>(
    "PATCH",
    `/members/${encodeURIComponent(memberId)}`,
    { roleKey },
  );

export const removeVendorTeamMember = (memberId: string) =>
  request<TeamMember>(
    "DELETE",
    `/members/${encodeURIComponent(memberId)}`,
  );
