import type { ApplicantProfile, Permission, UserRole } from "@/types/api";

export const STAFF_ROLES: UserRole[] = ["super_admin", "content_manager", "moderator"];

const ROLE_PERMS: Record<UserRole, Permission[]> = {
  student: [],
  moderator: ["admin.access", "admin.overview", "community.moderate", "community.reports", "community.verifications"],
  content_manager: ["admin.access", "admin.overview", "universities.manage", "library.manage"],
  super_admin: [
    "admin.access",
    "admin.overview",
    "users.manage",
    "subscriptions.manage",
    "audit.view",
    "universities.manage",
    "library.manage",
    "community.moderate",
    "community.reports",
    "community.verifications",
  ],
};

export function isStaff(p: Pick<ApplicantProfile, "role"> | null | undefined): boolean {
  return Boolean(p && STAFF_ROLES.includes(p.role));
}

/** Permission check — uses the server list when present, else the documented role matrix. */
export function can(p: Pick<ApplicantProfile, "role" | "permissions"> | null | undefined, perm: Permission): boolean {
  if (!p) return false;
  const list = p.permissions && p.permissions.length > 0 ? p.permissions : ROLE_PERMS[p.role] ?? [];
  return list.includes(perm);
}

export function displayNameOf(p: Pick<ApplicantProfile, "display_name" | "first_name" | "last_name" | "username" | "email">): string {
  return p.display_name || [p.first_name, p.last_name].filter(Boolean).join(" ") || p.username || p.email;
}
