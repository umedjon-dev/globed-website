import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: 'Verify Email',
  description: 'Confirm your 6-digit verification code to activate your GlobEd.ai account.',
  path: '/verify-email',
  noIndex: true,
});

export default function SegmentLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
