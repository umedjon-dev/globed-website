"use client";

import { RequirePerm } from "@/components/admin/AdminShell";
import { PostsQueue } from "@/components/admin/ModerationQueues";

export default function AdminModerationPage() {
  return (
    <RequirePerm perm="community.moderate">
      <PostsQueue />
    </RequirePerm>
  );
}
