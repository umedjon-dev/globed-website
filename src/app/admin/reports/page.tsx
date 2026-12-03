"use client";

import { RequirePerm } from "@/components/admin/AdminShell";
import { ReportsQueue } from "@/components/admin/ModerationQueues";

export default function AdminReportsPage() {
  return (
    <RequirePerm perm="community.reports">
      <ReportsQueue />
    </RequirePerm>
  );
}
