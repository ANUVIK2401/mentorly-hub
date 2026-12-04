import Link from "next/link";
import { pageMetadata } from "@/components/page-metadata";
import { ArchitectureDiagram } from "./architecture-diagram";

export const metadata = {
  ...pageMetadata(
    "About Mentorly Hub",
    "See how students find projects, how admins review applications and how Mentorly Hub is built.",
    "/about",
  ),
  title: "About",
};

export default function AboutPage() {
  return (
    <div className="space-y-8 sm:space-y-10">
      <header className="detail-hero space-y-4">
        <h1 className="page-heading text-left">About Mentorly Hub</h1>
        <p className="hero-description">
          A catalog and application tracker for instructor-led projects, from finding a cohort to reviewing who gets a seat.
        </p>
      </header>

      <div className="grid gap-4 md:grid-cols-2 md:gap-6">
        <section aria-labelledby="students-heading" className="section-panel flex flex-col gap-4 p-5 sm:p-7">
          <h2 id="students-heading" className="text-3xl">What students can do</h2>
          <ul className="list-disc space-y-2 pl-5 text-muted marker:text-gold-ink">
            <li>Search projects and filter by industry, skill or whether applications are open.</li>
            <li>See the instructor, learning goals, deliverable and application deadline for a project.</li>
            <li>Apply to an open cohort and bookmark the status page to check back without an account.</li>
          </ul>
          <Link href="/projects" className="text-link mt-auto">
            Browse projects <span aria-hidden="true">→</span>
          </Link>
        </section>

        <section aria-labelledby="admins-heading" className="section-panel flex flex-col gap-4 p-5 sm:p-7">
          <h2 id="admins-heading" className="text-3xl">What admins can do</h2>
          <ul className="list-disc space-y-2 pl-5 text-muted marker:text-gold-ink">
            <li>Create and edit projects, cohorts and instructor profiles, and publish projects to the catalog.</li>
            <li>Filter applications, update statuses in bulk and see available seats and waitlists by cohort.</li>
            <li>Review the audit trail for status changes and export filtered applications and cohort capacity to Excel.</li>
          </ul>
          <Link href="/admin/login" className="text-link mt-auto">
            Admin sign-in <span aria-hidden="true">→</span>
          </Link>
        </section>
      </div>

      <section aria-labelledby="build-heading" className="space-y-5">
        <h2 id="build-heading" className="text-3xl">How it is built</h2>
        <div className="grid gap-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-6">
          <ArchitectureDiagram />

          <dl className="section-panel divide-y divide-line px-5 sm:px-7">
            <div className="space-y-1 py-4">
              <dt className="font-semibold">Storage and contract tests</dt>
              <dd className="text-muted">
                The Next.js app uses a repository backed by Postgres through Drizzle when a database is configured.
                The same repository contract tests run against the in-memory implementation and the Postgres
                implementation using PGlite.
              </dd>
            </div>
            <div className="space-y-1 py-4">
              <dt className="font-semibold">Capacity and waitlists</dt>
              <dd className="text-muted">
                Cohort availability follows deadlines and seats taken. If an admin tries to accept an applicant
                who needs a seat in a full cohort, the applicant goes on the waitlist.
              </dd>
            </div>
            <div className="space-y-1 py-4">
              <dt className="font-semibold">Request safeguards</dt>
              <dd className="text-muted">
                Each server instance limits repeated sign-in attempts and application submissions.
                A Content Security Policy uses a per-request nonce to control which scripts can run.
              </dd>
            </div>
            <div className="space-y-1 py-4">
              <dt className="font-semibold">Health and scheduled jobs</dt>
              <dd className="text-muted">
                A health endpoint checks that the repository can answer a read. Vercel Cron is configured
                to run that check and refresh seeded demo dates daily.
              </dd>
            </div>
            <div className="space-y-1 py-4">
              <dt className="font-semibold">Accessibility checks</dt>
              <dd className="text-muted">
                Automated axe checks cover key pages, including this one, at phone and desktop widths.
              </dd>
            </div>
          </dl>
        </div>
      </section>
    </div>
  );
}
