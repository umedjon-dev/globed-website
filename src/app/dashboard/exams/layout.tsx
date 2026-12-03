import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: 'Exams & Flashcards',
  description: 'Mock tests (IELTS, SAT, TOEFL, GRE, GMAT, HSK, DET), mistake journal, and SRS flashcards.',
  path: '/dashboard/exams',
  noIndex: true,
});

export default function SegmentLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
