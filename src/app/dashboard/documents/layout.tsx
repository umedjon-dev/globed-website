import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: 'Documents & Vault',
  description: 'Admission document checklist, versioned Vault uploads, and AI Scanner.',
  path: '/dashboard/documents',
  noIndex: true,
});

export default function SegmentLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
