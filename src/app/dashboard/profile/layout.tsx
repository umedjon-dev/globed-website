import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: 'My Profile',
  description: 'Personal academic stats, target universities, and admission profile.',
  path: '/dashboard/profile',
  noIndex: true,
});

export default function SegmentLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
