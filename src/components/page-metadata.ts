import type { Metadata } from "next";

export const SITE_NAME = "Mentorly Hub";

export function pageMetadata(title: string, description: string, path?: string): Metadata {
  return {
    title,
    description,
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title,
      description,
      url: path,
      images: [{ url: "/opengraph-image.png", width: 1200, height: 630, alt: "Mentorly Hub project catalog" }],
    },
  };
}

export function privatePageMetadata(title: string, description: string): Metadata {
  return { ...pageMetadata(title, description), robots: { index: false, follow: false } };
}
