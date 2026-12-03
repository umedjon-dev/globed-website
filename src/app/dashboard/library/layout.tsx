import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: 'Knowledge Library',
  description: 'Curated admission guides, books, and AI chapter summaries.',
  path: '/dashboard/library',
  noIndex: true,
});

export default function SegmentLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
