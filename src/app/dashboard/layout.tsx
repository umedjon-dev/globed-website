import { AppShell } from "@/components/AppShell";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: "Dashboard",
  description: "Personal admissions overview, readiness score, and daily study progress on GlobEd.ai.",
  path: "/dashboard",
  noIndex: true,
});

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
