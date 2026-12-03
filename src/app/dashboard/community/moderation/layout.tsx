import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: 'Community Moderation',
  description: 'Review flagged posts and pending applicant publications.',
  path: '/dashboard/community/moderation',
  noIndex: true,
});

export default function SegmentLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
