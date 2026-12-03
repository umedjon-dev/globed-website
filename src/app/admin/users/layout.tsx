import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: 'Admin Users',
  description: 'Manage user roles, verification badges, and account access.',
  path: '/admin/users',
  noIndex: true,
});

export default function SegmentLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
