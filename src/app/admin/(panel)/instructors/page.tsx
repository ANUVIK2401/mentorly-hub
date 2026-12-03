import { ResponsiveCell } from "@/components/responsive-cell";
import { pageMetadata } from "@/components/page-metadata";
import Link from "next/link";
import { getRepo } from "@/data";
import { Pagination } from "@/components/pagination";
import { requireAdmin } from "@/lib/auth";
import { plural } from "@/lib/format";
import { first, hrefWith, toPositiveInt, type SearchParams } from "@/lib/query";

export const metadata = pageMetadata("Instructors", "Manage the instructors who lead projects in the catalog.");
const PAGE_SIZE = 25;

export default async function AdminInstructors({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireAdmin();
  const sp = await searchParams;
  const result = await getRepo().listInstructorsAdmin(toPositiveInt(sp.page), PAGE_SIZE);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold">Instructors</h1>
          <p className="text-sm text-muted">
            <strong className="text-ink">{plural(result.total, "instructor")}</strong>
          </p>
        </div>
        <Link
          href="/admin/instructors/new"
          className="inline-flex h-10 items-center rounded-lg btn-primary px-4 text-sm font-semibold"
        >
          New instructor
        </Link>
      </div>
      {first(sp.saved) ? (
        <p role="status" className="rounded-md border border-line bg-accent-soft p-3 text-sm text-accent">
          Instructor saved.
        </p>
      ) : null}

      <div className="admin-table section-panel">
        <table role="table" className="w-full text-left text-sm">
          <thead role="rowgroup" className="border-b border-line text-xs uppercase tracking-wide text-muted">
            <tr role="row">
              <th role="columnheader" scope="col" className="px-3 py-2">Name</th>
              <th role="columnheader" scope="col" className="px-3 py-2">Title</th>
              <th role="columnheader" scope="col" className="px-3 py-2">Organization</th>
              <th role="columnheader" scope="col" className="px-3 py-2">Projects</th>
            </tr>
          </thead>
          <tbody role="rowgroup">
            {result.items.map((i) => (
              <tr role="row" key={i.id} className="border-b border-line md:last:border-0">
                <ResponsiveCell label="Name" className="md:px-3 md:py-2">
                  <Link href={`/admin/instructors/${i.id}`} className="font-medium text-accent hover:underline">
                    {i.name}
                  </Link>
                </ResponsiveCell>
                <ResponsiveCell label="Title" className="md:px-3 md:py-2">{i.title}</ResponsiveCell>
                <ResponsiveCell label="Organization" className="md:px-3 md:py-2">{i.organizationName}</ResponsiveCell>
                <ResponsiveCell label="Projects" className="md:px-3 md:py-2">{i.projectCount}</ResponsiveCell>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination
        page={result.page}
        pageCount={result.pageCount}
        hrefFor={(p) => hrefWith("/admin/instructors", { page: p > 1 ? p : undefined })}
      />
    </div>
  );
}
