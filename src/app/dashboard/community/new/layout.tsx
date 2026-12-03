import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: 'New Post',
  description: 'Publish an experience post or admission tip for the GlobEd.ai community.',
  path: '/dashboard/community/new',
  noIndex: true,
});

export default function SegmentLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
