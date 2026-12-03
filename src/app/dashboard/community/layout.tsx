import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: 'Community Feed',
  description: 'Verified applicant stories, visa tips, and admission Q&A.',
  path: '/dashboard/community',
  noIndex: true,
});

export default function SegmentLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
