import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: 'Prep Tracks & Lessons',
  description: 'Step-by-step country and exam preparation modules.',
  path: '/dashboard/lessons',
  noIndex: true,
});

export default function SegmentLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
