import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: 'Student Verification',
  description: 'Request verified student status for the GlobEd.ai community.',
  path: '/dashboard/community/verify',
  noIndex: true,
});

export default function SegmentLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
