import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: 'Roadmap & Calendar',
  description: 'Personalized 3–24 month admission roadmap, study blocks, and .ICS calendar export.',
  path: '/dashboard/roadmap',
  noIndex: true,
});

export default function SegmentLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
