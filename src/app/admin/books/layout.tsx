import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: 'Admin Books Catalog',
  description: 'Manage library books and educational resources.',
  path: '/admin/books',
  noIndex: true,
});

export default function SegmentLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
