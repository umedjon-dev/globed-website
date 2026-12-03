import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: 'Mentors & Family Portal',
  description: 'Human student mentors booking marketplace and privacy-safe parent portal.',
  path: '/dashboard/mentors',
  noIndex: true,
});

export default function SegmentLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
