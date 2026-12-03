import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: 'Speaking & Interview Lab',
  description: 'Voice speaking practice and 4-axis admission interview simulator.',
  path: '/dashboard/speaking',
  noIndex: true,
});

export default function SegmentLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
