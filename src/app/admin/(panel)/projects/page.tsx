import { ResponsiveCell } from "@/components/responsive-cell";
import { pageMetadata } from "@/components/page-metadata";
import Link from "next/link";
import { getRepo } from "@/data";
import { PROJECT_STATUSES, type ProjectStatus } from "@/data/types";
import { Pagination } from "@/components/pagination";
import { requireAdmin } from "@/lib/auth";
import { plural } from "@/lib/format";
import { first, hrefWith, toPositiveInt, type SearchParams } from "@/lib/query";

export const metadata = pageMetadata("Projects", "Manage the projects and publication status for the catalog.");
const PAGE_SIZE = 25;
const STATUS_LABEL: Record<ProjectStatus, string> = { draft: "Draft", published: "Published", archived: "Archived" };
const STATUS_STYLE: Record<ProjectStatus, string> = {
  draft: "bg-warn-soft text-warn",
  published: "bg-accent-soft text-accent",
  archived: "bg-line text-muted",
};

export default async function AdminProjects({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireAdmin();
  const sp = await searchParams;
  const statusParam = first(sp.status) as ProjectStatus;
  const status = PROJECT_STATUSES.includes(statusParam) ? statusParam : undefined;
  const q = first(sp.q).trim().slice(0, 100) || undefined;
  const page = toPositiveInt(sp.page);

  const result = await getRepo().listProjectsAdmin({ status, q, page, pageSize: PAGE_SIZE });
  const chip = (active: boolean) =>
    `rounded-full border px-3 py-1 text-sm ${active ? "border-accent bg-accent text-accent-ink" : "border-line bg-surface hover:border-accent"}`;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold">Projects</h1>
          <p className="text-sm text-muted" aria-live="polite">
            <strong className="text-ink">{plural(result.total, "project")}</strong>. Only published projects appear in the public catalog.
          </p>
        </div>
        <Link
          href="/admin/projects/new"
          className="inline-flex h-10 items-center rounded-lg btn-primary px-4 text-sm font-semibold"
        >
          New project
        </Link>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <nav aria-label="Filter by status" className="flex flex-wrap gap-2">
          <Link href={hrefWith("/admin/projects", { q })} className={chip(!status)} aria-current={!status ? "true" : undefined}>
            All
          </Link>
          {PROJECT_STATUSES.map((s) => (
            <Link key={s} href={hrefWith("/admin/projects", { status: s, q })} className={chip(status === s)} aria-current={status === s ? "true" : undefined}>
              {STATUS_LABEL[s]}
            </Link>
          ))}
        </nav>
        <form method="GET" action="/admin/projects" className="flex w-full min-w-0 gap-2 sm:ml-auto sm:w-auto">
          {status ? <input type="hidden" name="status" value={status} /> : null}
          <label className="sr-only" htmlFor="q">
            Search projects
          </label>
          <input
            id="q"
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Title, slug, instructor…"
            className="h-10 min-w-0 flex-1 rounded-md border border-line-strong bg-surface px-3 text-sm"
          />
          <button type="submit" className="h-10 rounded-md border border-line px-3 text-sm hover:border-accent">
            Search
          </button>
        </form>
      </div>

      <div className="admin-table section-panel">
        <table role="table" className="w-full text-left text-sm">
          <thead role="rowgroup" className="border-b border-line text-xs uppercase tracking-wide text-muted">
            <tr role="row">
              <th role="columnheader" scope="col" className="px-3 py-2">Project</th>
              <th role="columnheader" scope="col" className="px-3 py-2">Instructor</th>
              <th role="columnheader" scope="col" className="px-3 py-2">Industry</th>
              <th role="columnheader" scope="col" className="px-3 py-2">Cohorts</th>
              <th role="columnheader" scope="col" className="px-3 py-2">Status</th>
            </tr>
          </thead>
          <tbody role="rowgroup">
            {result.items.map((p) => (
              <tr role="row" key={p.id} className="border-b border-line md:last:border-0">
                <ResponsiveCell label="Project" className="md:px-3 md:py-2">
                  <Link href={`/admin/projects/${p.id}`} className="font-medium text-accent hover:underline">
                    {p.title}
                  </Link>
                </ResponsiveCell>
                <ResponsiveCell label="Instructor" className="md:px-3 md:py-2">{p.instructorName}</ResponsiveCell>
                <ResponsiveCell label="Industry" className="md:px-3 md:py-2">{p.industryName}</ResponsiveCell>
                <ResponsiveCell label="Cohorts" className="md:px-3 md:py-2">{p.cohortCount}</ResponsiveCell>
                <ResponsiveCell label="Status" className="md:px-3 md:py-2">
                  <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLE[p.status]}`}>
                    {STATUS_LABEL[p.status]}
                  </span>
                </ResponsiveCell>
              </tr>
            ))}
            {result.items.length === 0 ? (
              <tr role="row">
                <td role="cell" colSpan={5} className="px-3 py-8 text-center text-muted">
                  No projects match.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      <Pagination
        page={result.page}
        pageCount={result.pageCount}
        hrefFor={(p) => hrefWith("/admin/projects", { status, q, page: p > 1 ? p : undefined })}
      />
    </div>
  );
}
