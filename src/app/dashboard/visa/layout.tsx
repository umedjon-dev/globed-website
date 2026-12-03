import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: 'Visa & Arrival',
  description: 'Country-specific post-admission visa, housing, and adaptation checklists.',
  path: '/dashboard/visa',
  noIndex: true,
});

export default function SegmentLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
