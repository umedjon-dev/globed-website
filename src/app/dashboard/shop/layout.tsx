import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: 'XP & Gem Shop',
  description: 'Spend earned gems on streak freezes and profile frames.',
  path: '/dashboard/shop',
  noIndex: true,
});

export default function SegmentLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
