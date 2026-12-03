"use client";

import { RequirePerm } from "@/components/admin/AdminShell";
import { VerificationsQueue } from "@/components/admin/ModerationQueues";

export default function AdminVerificationsPage() {
  return (
    <RequirePerm perm="community.verifications">
      <VerificationsQueue />
    </RequirePerm>
  );
}
