import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: 'Applications & Finance',
  description: 'Application status CRM and multi-year scholarship financial calculator.',
  path: '/dashboard/applications',
  noIndex: true,
});

export default function SegmentLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
