import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: 'AI Mentor, Copilot & Essays',
  description: 'RAG Admission Copilot, emotional support mode, and Essay Coach.',
  path: '/dashboard/mentor',
  noIndex: true,
});

export default function SegmentLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
