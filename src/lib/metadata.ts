import type { Metadata } from "next";

export const SITE_NAME = "GlobEd.ai";
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://globed.core.tj";

export const BRAND_ICONS: Metadata["icons"] = {
  icon: [
    { url: "/icon.svg", type: "image/svg+xml" },
    { url: "/favicon.ico", sizes: "any" },
    { url: "/logo-icon.png", type: "image/png", sizes: "512x512" },
  ],
  apple: [{ url: "/apple-icon.png", sizes: "512x512", type: "image/png" }],
  shortcut: ["/favicon.ico"],
};

export function pageMetadata({
  title,
  description,
  noIndex = false,
}: {
  title: string;
  description: string;
  path?: string;
  noIndex?: boolean;
}): Metadata {
  const fullTitle = `${title} — ${SITE_NAME}`;
  return {
    title,
    description,
    ...(noIndex ? { robots: { index: false, follow: false } } : {}),
    icons: BRAND_ICONS,
    openGraph: {
      title: fullTitle,
      description,
      siteName: SITE_NAME,
      type: "website",
      images: [
        {
          url: "/og-cover.png",
          width: 1200,
          height: 630,
          alt: `${SITE_NAME} — ${title}`,
        },
        {
          url: "/logo-icon.png",
          width: 512,
          height: 512,
          alt: SITE_NAME,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images: ["/og-cover.png"],
    },
  };
}
