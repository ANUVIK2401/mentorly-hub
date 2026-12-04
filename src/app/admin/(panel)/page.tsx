import Link from "next/link";
import { pageMetadata } from "@/components/page-metadata";
import { Pagination } from "@/components/pagination";
import { getRepo } from "@/data";
import { APPLICATION_STATUSES } from "@/data/types";
import { requireAdmin } from "@/lib/auth";
import { APPLICATION_STATUS_LABEL, formatDate, plural } from "@/lib/format";
import { hrefWith, toPositiveInt, type SearchParams } from "@/lib/query";

export const metadata = pageMetadata("Overview", "Review application statuses and upcoming cohort capacity.");

const NEAR_CAPACITY_SEATS = 2;
const PAGE_SIZE = 6;

export default async function AdminOverview({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireAdmin();
  const repo = getRepo();
  const [stats, cohorts, params] = await Promise.all([repo.getAdminStats(), repo.listCohortRows(), searchParams]);
  const max = Math.max(1, ...Object.values(stats.byStatus));
  const openCohorts = cohorts.filter(({ status }) => status === "open");
  const nearCapacity = openCohorts
    .map((cohort) => ({ ...cohort, remaining: cohort.maxStudents - cohort.seatsTaken }))
    .filter(({ remaining }) => remaining > 0 && remaining <= NEAR_CAPACITY_SEATS)
    .toSorted((a, b) => a.remaining - b.remaining || a.applicationDeadline.localeCompare(b.applicationDeadline) || a.cohortId.localeCompare(b.cohortId));
  const pageCount = Math.max(1, Math.ceil(nearCapacity.length / PAGE_SIZE));
  const page = Math.min(toPositiveInt(params.capacityPage), pageCount);
  const visibleCohorts = nearCapacity.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const cards = [
    { label: "Applications", value: stats.applications, href: "/admin/applications" },
    { label: "Open cohorts", value: openCohorts.length, href: "/admin/cohorts?status=open" },
    { label: "Published projects", value: stats.projects, href: "/admin/projects?status=published" },
    { label: "Instructors", value: stats.instructors, href: "/admin/instructors" },
  ];

  return (
    <div className="space-y-6">
      <header className="catalog-header">
        <h1 className="page-heading w-fit">Overview</h1>
        <p className="text-muted">Track application review and see which cohorts are close to filling.</p>
      </header>

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map(({ label, value, href }) => (
          <div key={label} className="section-panel grid gap-1 p-4 sm:p-5">
            <dt><Link className="text-link text-sm" href={href}>{label}</Link></dt>
            <dd className="row-start-1 font-display text-3xl tabular-nums">{value.toLocaleString("en-US")}</dd>
          </div>
        ))}
      </dl>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
        <section className="section-panel space-y-4 p-4 sm:p-5" aria-labelledby="application-status-heading">
          <h2 id="application-status-heading" className="text-2xl">Applications by status</h2>
          <ul className="divide-y divide-line">
            {APPLICATION_STATUSES.map((status) => (
              <li key={status} className="grid grid-cols-[minmax(0,7.5rem)_minmax(1.5rem,1fr)_auto] items-center gap-2 py-2.5 text-sm">
                <Link href={`/admin/applications?status=${status}`} className="text-link">{APPLICATION_STATUS_LABEL[status]}</Link>
                <meter className="status-meter" min={0} max={max} value={stats.byStatus[status]} aria-hidden="true" />
                <span className="text-right font-semibold tabular-nums">{stats.byStatus[status].toLocaleString("en-US")}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="section-panel space-y-3 p-4 sm:p-5" aria-labelledby="near-capacity-heading">
          <h2 id="near-capacity-heading" className="text-2xl">Cohorts near capacity</h2>
          <p className="text-sm text-muted">
            <strong className="text-ink">{plural(nearCapacity.length, "open cohort")}</strong> with {NEAR_CAPACITY_SEATS} or fewer seats left.
          </p>
          {visibleCohorts.length === 0 ? <p className="empty-state text-sm text-muted">No open cohorts are near capacity.</p> : (
            <ul className="divide-y divide-line">
              {visibleCohorts.map((cohort) => (
                <li key={cohort.cohortId} className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1 py-3 text-sm">
                  <div className="max-w-prose">
                    <Link href={`/admin/projects/${cohort.projectId}/cohorts/${cohort.cohortId}`} className="text-link">{cohort.projectTitle}</Link>
                    <p className="text-muted">Starts {formatDate(cohort.startDate)}</p>
                  </div>
                  <span className="rounded-md bg-gold-soft px-2 py-0.5 font-semibold text-gold-ink">{plural(cohort.remaining, "seat")} left</span>
                </li>
              ))}
            </ul>
          )}
          <Pagination page={page} pageCount={pageCount} hrefFor={(p) => hrefWith("/admin", { capacityPage: p > 1 ? p : undefined })} />
        </section>
      </div>
    </div>
  );
}
