import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { NavLink } from "@/components/nav-link";
import { pageMetadata, SITE_NAME } from "@/components/page-metadata";
import { databaseUrl } from "@/db/url";
import "./globals.css";

function metadataOrigin(): URL {
  const fallback = new URL("https://mentorly-hub.vercel.app");
  const configured = process.env.SITE_URL;
  if (!configured) return fallback;

  try {
    const url = new URL(configured);
    return url.protocol === "https:" || url.protocol === "http:" ? new URL(url.origin) : fallback;
  } catch {
    return fallback;
  }
}

export const metadata: Metadata = {
  ...pageMetadata(SITE_NAME, "Browse hands-on, eight-week projects and apply to instructor-led cohorts.", "/"),
  title: { default: SITE_NAME, template: `%s | ${SITE_NAME}` },
  metadataBase: metadataOrigin(),
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Render every page per request so the CSP nonce set in proxy.ts can be applied to Next's scripts.
  await connection();
  return (
    <html lang="en" className="h-full">
      <body className="flex min-h-full flex-col">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-surface focus:px-3 focus:py-2 focus:text-sm"
        >
          Skip to main content
        </a>
        <div className="bg-accent-deep py-2 text-center text-xs text-accent-ink">
          <p className="frame">
            Demo build with <strong className="text-gold-bright">synthetic data</strong>.{" "}
            {databaseUrl() ? "" : "Applications are stored in memory and may reset. "}
            Please do not enter real personal information.
          </p>
        </div>
        <header className="site-header">
          <div className="frame site-header-inner">
            <Link href="/" className="wordmark">
              <span className="brand-mark" aria-hidden="true" />
              {SITE_NAME}
            </Link>
            <nav aria-label="Main" className="flex flex-wrap gap-1">
              <NavLink href="/projects">Projects</NavLink>
              <NavLink href="/instructors">Instructors</NavLink>
              <NavLink href="/about">About</NavLink>
              <NavLink href="/admin">Admin</NavLink>
            </nav>
          </div>
        </header>
        <main id="main" tabIndex={-1} className="frame site-main min-w-0 flex-1">
          {children}
        </main>
        <footer className="site-footer">
          <div className="frame flex flex-wrap items-center justify-between gap-x-8 gap-y-2">
            <Link className="wordmark" href="/">{SITE_NAME}</Link>
            <div className="space-y-1 text-xs text-muted">
              <p>Reference build. All projects, people and organizations shown are fictional.</p>
              <p>
                <a className="text-link" href="https://github.com/ANUVIK2401/mentorly-hub">Built by Anuvik Thota</a>
              </p>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
