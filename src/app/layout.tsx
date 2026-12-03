import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Literata, Onest } from "next/font/google";
import { AuthProvider } from "@/context/AuthContext";
import { ThemeProvider } from "@/context/ThemeContext";
import { I18nProvider } from "@/i18n";
import { BRAND_ICONS, SITE_NAME, SITE_URL } from "@/lib/metadata";
import "./globals.css";

const literata = Literata({
  subsets: ["latin", "latin-ext", "cyrillic", "cyrillic-ext"],
  style: ["normal", "italic"],
  variable: "--font-literata",
  display: "swap",
});

const onest = Onest({
  subsets: ["latin", "latin-ext", "cyrillic", "cyrillic-ext"],
  variable: "--font-onest",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin", "cyrillic-ext"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#2563EB" },
    { media: "(prefers-color-scheme: dark)", color: "#0F172A" },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: SITE_NAME,
  title: {
    default: "GlobEd.ai — AI Admissions & Scholarship Copilot",
    template: "%s — GlobEd.ai",
  },
  description:
    "GlobEd.ai helps international applicants prepare for universities and scholarships in the USA, China, UK, and Europe: smart discovery, roadmaps, essays, mock exams, and AI Copilot.",
  keywords: [
    "GlobEd.ai",
    "AI Admissions",
    "University Discovery",
    "Scholarships",
    "CSC",
    "Common App",
    "IELTS",
    "SAT",
  ],
  icons: BRAND_ICONS,
  openGraph: {
    title: "GlobEd.ai — AI Admissions & Scholarship Copilot",
    description:
      "Smart university matching, 3–24 month roadmaps, scholarship finder, essay feedback, mock exams, and AI interview preparation.",
    siteName: SITE_NAME,
    type: "website",
    images: [
      { url: "/og-cover.png", width: 1200, height: 630, alt: "GlobEd.ai" },
      { url: "/logo-icon.png", width: 512, height: 512, alt: "GlobEd.ai Logo" },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "GlobEd.ai — AI Admissions & Scholarship Copilot",
    description:
      "Smart university matching, roadmaps, scholarships, essays, mock exams, and AI Copilot.",
    images: ["/og-cover.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ru"
      className={`${literata.variable} ${onest.variable} ${jetbrainsMono.variable} h-full antialiased`}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col relative">
        <ThemeProvider>
          <AuthProvider>
            <I18nProvider>{children}</I18nProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
