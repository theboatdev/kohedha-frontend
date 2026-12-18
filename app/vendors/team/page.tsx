"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Clock,
  Info,
  Loader2,
  Mail,
  Shield,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { VendorLayout } from "@/components/vendors/vendor-layout";
import {
  changeVendorTeamMemberRole,
  getVendorTeam,
  inviteVendorTeamMember,
  removeVendorTeamMember,
  revokeVendorTeamInvitation,
  TeamApiError,
  type TeamMember,
  type TeamOverview,
} from "@/lib/team";

const C = {
  bg: "#F6F6F4",
  bg2: "#F0F0EE",
  text: "#3A3A38",
  muted: "#8A8A86",
  card: "#FFFFFF",
  border: "#E8E8E4",
  danger: "#C8281A",
};

function formatDate(iso: string | null) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return "—";
  }
}

function initialsOf(name: string | null, email: string) {
  const source = (name || email || "?").trim();
  const parts = source.split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return source.slice(0, 2).toUpperCase();
}

export default function VendorTeamPage() {
  const [data, setData] = useState<TeamOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<{ message: string; forbidden?: boolean } | null>(null);

  const [email, setEmail] = useState("");
  const [roleKey, setRoleKey] = useState("staff");
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [removing, setRemoving] = useState<TeamMember | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const overview = await getVendorTeam();
      setData(overview);
      if (overview.roles.length > 0 && !overview.roles.some((r) => r.key === roleKey)) {
        const defaultRole = overview.roles.find((r) => r.key === "staff") ?? overview.roles[0];
        setRoleKey(defaultRole.key);
      }
    } catch (err) {
      if (err instanceof TeamApiError && err.status === 403) {
        setLoadError({ message: err.message, forbidden: true });
      } else {
        setLoadError({ message: err instanceof Error ? err.message : "Failed to load team" });
      }
    } finally {
      setLoading(false);
    }
  }, [roleKey]);

  useEffect(() => {
    void load();
  }, [load]);

  const activeMembers = (data?.members ?? []).filter((m) => m.status === "active");
  const pendingInvitations = data?.invitations ?? [];
  const seatsUsed = activeMembers.length + pendingInvitations.length;
  const maxStaff = data?.limits.maxStaff ?? 5;
  const seatsFull = seatsUsed >= maxStaff;
  const canManage = data?.canManage ?? false;

  const roleName = (key: string | null) =>
    data?.roles.find((r) => r.key === key)?.name ?? key ?? "—";

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) return;
    setBusy(true);
    setActionError("");
    try {
      await inviteVendorTeamMember(trimmed, roleKey);
      toast.success(`Invitation sent to ${trimmed}`);
      setEmail("");
      await load();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to send invitation";
      setActionError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  const handleRoleChange = async (member: TeamMember, nextRoleKey: string) => {
    setBusy(true);
    setActionError("");
    try {
      await changeVendorTeamMemberRole(member.id, nextRoleKey);
      toast.success(`${member.name || member.email} is now ${roleName(nextRoleKey)}`);
      await load();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to update role";
      setActionError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  const handleRevoke = async (invitationId: string, invitedEmail: string) => {
    setBusy(true);
    setActionError("");
    try {
      await revokeVendorTeamInvitation(invitationId);
      toast.success(`Invitation to ${invitedEmail} cancelled`);
      await load();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to cancel invitation";
      setActionError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmRemove = async () => {
    if (!removing) return;
    setBusy(true);
    setActionError("");
    try {
      await removeVendorTeamMember(removing.id);
      toast.success(`${removing.name || removing.email} removed from the team`);
      setRemoving(null);
      await load();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to remove member";
      setActionError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <VendorLayout>
      <div className="mx-auto max-w-5xl space-y-6 font-dm-sans">
        {/* Header */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-poppins text-2xl font-bold tracking-tight" style={{ color: C.text }}>
              Team & Invitations
            </h1>
            <p className="mt-1 text-sm" style={{ color: C.muted }}>
              Invite managers and staff to help run your venue.
            </p>
          </div>
          {data && (
            <div
              className="inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium"
              style={{
                background: seatsFull ? "#FEF2F2" : C.bg2,
                color: seatsFull ? C.danger : C.text,
                border: `1px solid ${seatsFull ? "#FECACA" : C.border}`,
              }}
            >
              <Users className="h-3.5 w-3.5" />
              <span>
                {seatsUsed} of {maxStaff} seats used
              </span>
            </div>
          )}
        </div>

        {/* Loading state */}
        {loading && !data && (
          <div
            className="flex items-center justify-center gap-3 rounded-2xl p-12 text-sm"
            style={{ background: C.card, border: `1px solid ${C.border}`, color: C.muted }}
          >
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading team...
          </div>
        )}

        {/* Forbidden / load error */}
        {loadError && !data && (
          <div
            className="rounded-2xl p-8 text-center"
            style={{ background: C.card, border: `1px solid ${C.border}` }}
          >
            <div
              className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full"
              style={{ background: loadError.forbidden ? C.bg2 : "#FEF2F2", color: loadError.forbidden ? C.text : C.danger }}
            >
              {loadError.forbidden ? <Shield className="h-5 w-5" /> : <AlertCircle className="h-5 w-5" />}
            </div>
            <h2 className="text-base font-semibold" style={{ color: C.text }}>
              {loadError.forbidden ? "Access restricted" : "Could not load team"}
            </h2>
            <p className="mx-auto mt-1 max-w-md text-sm" style={{ color: C.muted }}>
              {loadError.message}
            </p>
          </div>
        )}

        {data && (
          <>
            {actionError && (
              <div
                className="flex items-start gap-3 rounded-xl px-4 py-3 text-sm"
                style={{ background: "#FEF2F2", border: "1px solid #FECACA", color: "#991B1B" }}
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <div className="flex-1">{actionError}</div>
                <button
                  type="button"
                  onClick={() => setActionError("")}
                  aria-label="Dismiss error"
                  className="opacity-70 hover:opacity-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* Invite form (Owners / users with team:manage) */}
            {canManage ? (
              <section
                className="rounded-2xl p-6"
                style={{ background: C.card, border: `1px solid ${C.border}` }}
              >
                <div className="mb-4 flex items-center gap-2.5">
                  <div
                    className="flex h-9 w-9 items-center justify-center rounded-xl"
                    style={{ background: C.bg2, color: C.text }}
                  >
                    <UserPlus className="h-4 w-4" />
                  </div>
                  <div>
                    <h2 className="text-base font-semibold" style={{ color: C.text }}>
                      Invite a team member
                    </h2>
                    <p className="text-xs" style={{ color: C.muted }}>
                      They will receive an email invitation to join your venue with the selected role.
                    </p>
                  </div>
                </div>

                <form onSubmit={handleInvite} className="flex flex-col gap-3 sm:flex-row">
                  <input
                    type="email"
                    required
                    placeholder="staff@yourvenue.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={busy || seatsFull}
                    className="h-10 flex-1 rounded-xl px-3.5 text-sm outline-none transition disabled:opacity-50"
                    style={{
                      background: C.bg,
                      border: `1px solid ${C.border}`,
                      color: C.text,
                    }}
                  />
                  <select
                    aria-label="Role"
                    value={roleKey}
                    onChange={(e) => setRoleKey(e.target.value)}
                    disabled={busy || seatsFull}
                    className="h-10 rounded-xl px-3 text-sm outline-none transition disabled:opacity-50 sm:w-44"
                    style={{
                      background: C.bg,
                      border: `1px solid ${C.border}`,
                      color: C.text,
                    }}
                  >
                    {data.roles.map((r) => (
                      <option key={r.key} value={r.key}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    disabled={busy || seatsFull || !email.trim()}
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                    style={{ background: C.text }}
                  >
                    {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
                    Send Invite
                  </button>
                </form>

                {seatsFull && (
                  <p className="mt-3 text-xs font-medium" style={{ color: C.danger }}>
                    You have reached your plan limit of {maxStaff} team members (including pending invitations). Remove a member or cancel a pending invite to add someone new.
                  </p>
                )}
              </section>
            ) : (
              <div
                className="flex items-center gap-2.5 rounded-xl px-4 py-3 text-xs"
                style={{ background: C.bg2, border: `1px solid ${C.border}`, color: C.muted }}
              >
                <Info className="h-4 w-4 shrink-0" />
                Only a venue Owner can invite new members, change roles, or remove staff.
              </div>
            )}

            {/* Members & Pending Invitations */}
            <section
              className="overflow-hidden rounded-2xl"
              style={{ background: C.card, border: `1px solid ${C.border}` }}
            >
              <div
                className="flex items-center justify-between px-6 py-4"
                style={{ borderBottom: `1px solid ${C.border}` }}
              >
                <div>
                  <h2 className="text-base font-semibold" style={{ color: C.text }}>
                    Members
                  </h2>
                  <p className="text-xs" style={{ color: C.muted }}>
                    {activeMembers.length} active {activeMembers.length === 1 ? "member" : "members"}
                    {pendingInvitations.length > 0
                      ? ` · ${pendingInvitations.length} pending ${pendingInvitations.length === 1 ? "invitation" : "invitations"}`
                      : ""}
                  </p>
                </div>
              </div>

              {activeMembers.length === 0 && pendingInvitations.length === 0 ? (
                <div className="px-6 py-12 text-center text-sm" style={{ color: C.muted }}>
                  No team members yet.
                </div>
              ) : (
                <ul className="divide-y" style={{ borderColor: C.border }}>
                  {activeMembers.map((member) => {
                    const isSelf = data.currentMemberId === member.id;
                    return (
                      <li
                        key={member.id}
                        className="flex flex-wrap items-center gap-4 px-6 py-4"
                        style={{ borderColor: C.border }}
                      >
                        <div
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold"
                          style={{ background: C.bg2, color: C.text }}
                        >
                          {initialsOf(member.name, member.email)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className="truncate text-sm font-medium" style={{ color: C.text }}>
                              {member.name || member.email}
                            </p>
                            {isSelf && (
                              <span
                                className="rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide"
                                style={{ background: C.bg2, color: C.muted }}
                              >
                                You
                              </span>
                            )}
                          </div>
                          <p className="truncate text-xs" style={{ color: C.muted }}>
                            {member.name ? `${member.email} · ` : ""}Joined {formatDate(member.joinedAt)}
                          </p>
                        </div>

                        {canManage ? (
                          <div className="flex items-center gap-2">
                            <select
                              aria-label={`Role for ${member.email}`}
                              value={member.roleKey}
                              disabled={busy}
                              onChange={(e) => void handleRoleChange(member, e.target.value)}
                              className="h-9 rounded-lg px-2.5 text-xs font-medium outline-none disabled:opacity-50"
                              style={{
                                background: C.bg,
                                border: `1px solid ${C.border}`,
                                color: C.text,
                              }}
                            >
                              {data.roles.map((r) => (
                                <option key={r.key} value={r.key}>
                                  {r.name}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => setRemoving(member)}
                              aria-label={`Remove ${member.email}`}
                              title="Remove member"
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                              style={{ color: C.muted }}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        ) : (
                          <span
                            className="rounded-full px-3 py-1 text-xs font-medium"
                            style={{ background: C.bg2, color: C.text }}
                          >
                            {roleName(member.roleKey)}
                          </span>
                        )}
                      </li>
                    );
                  })}

                  {pendingInvitations.map((inv) => (
                    <li
                      key={inv.id}
                      className="flex flex-wrap items-center gap-4 px-6 py-4"
                      style={{ borderColor: C.border, background: "#FAFAF8" }}
                    >
                      <div
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-dashed"
                        style={{ borderColor: "#D4D4CE", color: C.muted }}
                      >
                        <Mail className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium" style={{ color: C.text }}>
                          {inv.email}
                        </p>
                        <p className="flex items-center gap-1.5 truncate text-xs" style={{ color: C.muted }}>
                          <Clock className="h-3 w-3 shrink-0" />
                          Invited as {roleName(inv.roleKey)} · Sent {formatDate(inv.createdAt)}
                          {inv.expiresAt ? ` · Expires ${formatDate(inv.expiresAt)}` : ""}
                        </p>
                      </div>
                      <span
                        className="rounded-full px-2.5 py-1 text-xs font-medium"
                        style={{ background: "#FEF9C3", color: "#854D0E" }}
                      >
                        Pending
                      </span>
                      {canManage && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleRevoke(inv.id, inv.email)}
                          className="rounded-lg px-3 py-1.5 text-xs font-medium transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                          style={{ color: C.muted, border: `1px solid ${C.border}` }}
                        >
                          Cancel
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Roles reference */}
            <section
              className="rounded-2xl p-6"
              style={{ background: C.card, border: `1px solid ${C.border}` }}
            >
              <h2 className="text-base font-semibold" style={{ color: C.text }}>
                Roles
              </h2>
              <p className="mt-0.5 text-xs" style={{ color: C.muted }}>
                Choose the right level of access when inviting your team.
              </p>
              <div className="mt-4 grid gap-3 md:grid-cols-3">
                {data.roles.map((r) => (
                  <div
                    key={r.key}
                    className="rounded-xl p-4"
                    style={{ background: C.bg, border: `1px solid ${C.border}` }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold" style={{ color: C.text }}>
                        {r.name}
                      </p>
                      <span className="text-xs" style={{ color: C.muted }}>
                        {r.memberCount} {r.memberCount === 1 ? "member" : "members"}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed" style={{ color: C.muted }}>
                      {r.description}
                    </p>
                    <p className="mt-3 text-[11px]" style={{ color: "#A0A09B" }}>
                      {r.permissions.length} permissions
                    </p>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
      </div>

      {/* Confirm remove dialog */}
      {removing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-md rounded-2xl p-6 shadow-xl"
            style={{ background: C.card, border: `1px solid ${C.border}` }}
          >
            <h3 className="text-base font-semibold" style={{ color: C.text }}>
              Remove {removing.name || removing.email}?
            </h3>
            <p className="mt-2 text-sm" style={{ color: C.muted }}>
              They will lose access to your venue right away. You can invite them again later if needed.
            </p>
            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => setRemoving(null)}
                className="rounded-xl px-4 py-2 text-sm font-medium transition hover:bg-black/5 disabled:opacity-50"
                style={{ color: C.text, border: `1px solid ${C.border}` }}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleConfirmRemove()}
                className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
                style={{ background: C.danger }}
              >
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                Remove
              </button>
            </div>
          </div>
        </div>
      )}
    </VendorLayout>
  );
}
