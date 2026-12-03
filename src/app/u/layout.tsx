import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: "Applicant Profile",
  description: "Public student profile, target tracks, and milestones on GlobEd.ai.",
  path: "/u",
});

export default function PublicProfileRootLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
