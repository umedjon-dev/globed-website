import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: 'Diagnostics',
  description: 'Adaptive admission diagnostics across SAT, IELTS, HSK, and core subjects.',
  path: '/dashboard/diagnostics',
  noIndex: true,
});

export default function SegmentLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
