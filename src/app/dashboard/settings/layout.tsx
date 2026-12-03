import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: 'Settings & Subscription',
  description: 'Language, theme, Pro plan upgrades, and account management.',
  path: '/dashboard/settings',
  noIndex: true,
});

export default function SegmentLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
