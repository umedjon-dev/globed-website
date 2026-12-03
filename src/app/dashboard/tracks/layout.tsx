import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: 'Learning Tracks',
  description: 'Structured study tracks tailored to your destination.',
  path: '/dashboard/tracks',
  noIndex: true,
});

export default function SegmentLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
