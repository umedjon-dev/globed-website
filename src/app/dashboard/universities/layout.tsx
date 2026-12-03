import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: 'Universities & Discovery',
  description: 'Smart university matcher, Help Me Choose explorer, GPA converter, and open days.',
  path: '/dashboard/universities',
  noIndex: true,
});

export default function SegmentLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
