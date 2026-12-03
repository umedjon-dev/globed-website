import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: 'Daily Quests',
  description: 'Daily preparation quests and XP streak rewards.',
  path: '/dashboard/quests',
  noIndex: true,
});

export default function SegmentLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
