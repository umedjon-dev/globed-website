import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: 'Onboarding Setup',
  description: 'Choose target countries, degree level, and recommended universities.',
  path: '/onboarding',
  noIndex: true,
});

export default function SegmentLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
