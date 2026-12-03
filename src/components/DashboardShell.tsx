"use client";

/**
 * Legacy wrapper kept for existing dashboard pages.
 * The real shell (sidebar, HUD, bottom nav) now lives in `src/app/dashboard/layout.tsx` → <AppShell>,
 * so this component is a passthrough and pages keep working unchanged.
 */
export function DashboardShell({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
