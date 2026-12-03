import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: 'Portfolio & Academic CV',
  description: 'Track honors, projects, olympiads, and export Academic CV Markdown.',
  path: '/dashboard/portfolio',
  noIndex: true,
});

export default function SegmentLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
