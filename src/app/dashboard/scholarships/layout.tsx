import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: 'Scholarships Finder',
  description: 'Government grants, CSC, Chevening, and transparent eligibility matching.',
  path: '/dashboard/scholarships',
  noIndex: true,
});

export default function SegmentLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
