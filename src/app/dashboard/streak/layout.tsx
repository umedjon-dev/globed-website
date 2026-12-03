import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: 'Study Streak',
  description: 'Daily consistency calendar, streak protection, and Rest Mode.',
  path: '/dashboard/streak',
  noIndex: true,
});

export default function SegmentLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
