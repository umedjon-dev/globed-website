import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: 'Weekly League',
  description: 'Weekly XP leaderboard and league promotion standing.',
  path: '/dashboard/league',
  noIndex: true,
});

export default function SegmentLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
