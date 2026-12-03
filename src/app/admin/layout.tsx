import { AdminShell } from "@/components/admin/AdminShell";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: "Admin Console",
  description: "GlobEd.ai platform administration, moderation, analytics, and AI telemetry.",
  path: "/admin",
  noIndex: true,
});

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}
