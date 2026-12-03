import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: 'Admin Audit Log',
  description: 'Staff audit trail for administrative actions.',
  path: '/admin/audit',
  noIndex: true,
});

export default function SegmentLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
