import { ResponsiveCell } from "@/components/responsive-cell";
import { pageMetadata } from "@/components/page-metadata";
import Link from "next/link";
import { getRepo } from "@/data";
import type { CohortStatus } from "@/data/types";
import { CohortStatusBadge } from "@/components/badges";
import { Pagination } from "@/components/pagination";
import { requireAdmin } from "@/lib/auth";
import { COHORT_STATUS_LABEL, formatDate, plural } from "@/lib/format";
import { first, hrefWith, toPositiveInt, type SearchParams } from "@/lib/query";

export const metadata = pageMetadata("Cohorts", "Review cohort capacity, application totals and waitlists.");
const PAGE_SIZE = 25;
const STATUSES = Object.keys(COHORT_STATUS_LABEL) as CohortStatus[];

export default async function AdminCohorts({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireAdmin();
  const sp = await searchParams;
  const statusParam = first(sp.status) as CohortStatus;
  const status = STATUSES.includes(statusParam) ? statusParam : undefined;
  const page = toPositiveInt(sp.page);

  const all = (await getRepo().listCohortRows()).filter((r) => !status || r.status === status);
  const pageCount = Math.max(1, Math.ceil(all.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const rows = all.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const chip = (active: boolean) =>
    `rounded-full border px-3 py-1 text-sm ${active ? "border-accent bg-accent text-accent-ink" : "border-line bg-surface hover:border-accent"}`;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-3xl font-semibold">Cohorts</h1>
        <p className="text-sm text-muted">
          <strong className="text-ink">{plural(all.length, "cohort")}</strong>. Capacity counts accepted and enrolled
          students.
        </p>
      </div>

      <nav aria-label="Filter by status" className="flex flex-wrap gap-2">
        <Link href="/admin/cohorts" className={chip(!status)} aria-current={!status ? "true" : undefined}>
          All
        </Link>
        {STATUSES.map((s) => (
          <Link key={s} href={hrefWith("/admin/cohorts", { status: s })} className={chip(status === s)} aria-current={status === s ? "true" : undefined}>
            {COHORT_STATUS_LABEL[s]}
          </Link>
        ))}
      </nav>

      <div className="admin-table section-panel">
        <table role="table" className="w-full text-left text-sm">
          <thead role="rowgroup" className="border-b border-line text-xs uppercase tracking-wide text-muted">
            <tr role="row">
              <th role="columnheader" scope="col" className="px-3 py-2">Project</th>
              <th role="columnheader" scope="col" className="px-3 py-2">Starts</th>
              <th role="columnheader" scope="col" className="px-3 py-2">Status</th>
              <th role="columnheader" scope="col" className="px-3 py-2">Seats</th>
              <th role="columnheader" scope="col" className="px-3 py-2">Applications</th>
              <th role="columnheader" scope="col" className="px-3 py-2">Waitlist</th>
            </tr>
          </thead>
          <tbody role="rowgroup">
            {rows.map((r) => (
              <tr role="row" key={r.cohortId} className="border-b border-line align-top md:last:border-0">
                <ResponsiveCell label="Project" className="md:px-3 md:py-3">
                  <Link href={`/admin/projects/${r.projectId}`} className="font-medium hover:underline">
                    {r.projectTitle}
                  </Link>
                  <p className="text-muted">{r.instructorName}</p>
                </ResponsiveCell>
                <ResponsiveCell label="Starts" className="md:whitespace-nowrap md:px-3 md:py-3">
                  {formatDate(r.startDate)}
                  <p className="text-xs text-muted">apply by {formatDate(r.applicationDeadline)}</p>
                </ResponsiveCell>
                <ResponsiveCell label="Status" className="md:px-3 md:py-3">
                  <CohortStatusBadge status={r.status} />
                </ResponsiveCell>
                <ResponsiveCell label="Seats" className="md:px-3 md:py-3">
                  <div className="flex items-center gap-2">
                    <div
                      className="h-2 w-20 max-w-full rounded-full bg-line"
                      role="meter"
                      aria-label="Seats taken"
                      aria-valuemin={0}
                      aria-valuemax={r.maxStudents}
                      aria-valuenow={r.seatsTaken}
                    >
                      <div className="h-2 rounded-full bg-accent" style={{ width: `${Math.min(100, (r.seatsTaken / r.maxStudents) * 100)}%` }} />
                    </div>
                    <span className="tabular-nums">
                      {r.seatsTaken}/{r.maxStudents}
                    </span>
                  </div>
                </ResponsiveCell>
                <ResponsiveCell label="Applications" className="md:px-3 md:py-3">
                  <Link href={hrefWith("/admin/applications", { cohort: r.cohortId })} className="text-accent underline">
                    {r.applicationCount}
                  </Link>
                </ResponsiveCell>
                <ResponsiveCell label="Waitlist" className="md:px-3 md:py-3 tabular-nums">{r.waitlistCount}</ResponsiveCell>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Pagination
        page={safePage}
        pageCount={pageCount}
        hrefFor={(p) => hrefWith("/admin/cohorts", { status, page: p > 1 ? p : undefined })}
      />
    </div>
  );
}
