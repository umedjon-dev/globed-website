import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: 'Admin Verifications',
  description: 'Approve or reject student verification requests.',
  path: '/admin/verifications',
  noIndex: true,
});

export default function SegmentLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
