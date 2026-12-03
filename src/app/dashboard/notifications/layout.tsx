import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: 'Notifications',
  description: 'Account, deadline, and XP activity notifications.',
  path: '/dashboard/notifications',
  noIndex: true,
});

export default function SegmentLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
