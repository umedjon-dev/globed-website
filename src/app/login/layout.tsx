import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: 'Sign In',
  description: 'Sign in to your GlobEd.ai account using email or Google.',
  path: '/login',
  noIndex: true,
});

export default function SegmentLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
