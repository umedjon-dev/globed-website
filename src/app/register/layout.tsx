import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: 'Create Account',
  description: 'Create a free GlobEd.ai account and build your admission roadmap.',
  path: '/register',
  noIndex: true,
});

export default function SegmentLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
