import Link from "next/link";
import { getRepo } from "@/data";
import { pageMetadata } from "@/components/page-metadata";
import { Pagination } from "@/components/pagination";
import { ProfileMark } from "@/components/profile-mark";
import { hrefWith, toPositiveInt, type SearchParams } from "@/lib/query";
import { plural } from "@/lib/format";

export const metadata = pageMetadata(
  "Instructors",
  "Meet the instructors leading small project cohorts and explore the projects each person teaches.",
  "/instructors",
);

const PAGE_SIZE = 24;

export default async function InstructorsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const page = toPositiveInt((await searchParams).page);
  const result = await getRepo().listInstructors(page, PAGE_SIZE);

  return (
    <div className="space-y-7">
      <header className="catalog-header">
        <h1 className="page-heading w-fit">Instructors</h1>
        <p className="max-w-prose text-muted">
          Meet the people who lead project workshops and guide each cohort from the first brief to the final deliverable.
        </p>
        <p className="text-sm font-semibold">{plural(result.total, "instructor")}</p>
      </header>
      {result.items.length === 0 ? <p className="empty-state text-muted">Instructor profiles will appear here when their projects are published.</p> : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {result.items.map((instructor) => (
            <li key={instructor.slug} className="project-card section-panel card-lift group relative flex flex-col gap-3 p-5">
              <ProfileMark name={instructor.name} />
              <div className="space-y-1">
                <h2 className="text-2xl">
                  <Link href={`/instructors/${instructor.slug}`} className="after:absolute after:inset-0 after:content-[''] group-hover:text-accent">
                    {instructor.name}
                  </Link>
                </h2>
                <p className="text-sm text-muted">{instructor.title}, {instructor.organization.name}</p>
              </div>
              <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-3 text-sm font-semibold text-gold-ink">
                {plural(instructor.projectCount, "project")}
                <span aria-hidden="true">↗</span>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Pagination page={result.page} pageCount={result.pageCount} hrefFor={(p) => hrefWith("/instructors", { page: p > 1 ? p : undefined })} />
    </div>
  );
}
