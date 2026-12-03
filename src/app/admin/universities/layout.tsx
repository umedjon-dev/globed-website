import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: 'Admin Universities',
  description: 'Manage university catalog entries and logos.',
  path: '/admin/universities',
  noIndex: true,
});

export default function SegmentLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
