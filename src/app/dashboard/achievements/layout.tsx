import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: 'Achievements',
  description: 'Track earned milestones, badges, and preparation trophies.',
  path: '/dashboard/achievements',
  noIndex: true,
});

export default function SegmentLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
