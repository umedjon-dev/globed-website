import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: 'Edit Profile',
  description: 'Update GPA, test scores, major, budget, and target universities.',
  path: '/dashboard/profile/edit',
  noIndex: true,
});

export default function SegmentLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
