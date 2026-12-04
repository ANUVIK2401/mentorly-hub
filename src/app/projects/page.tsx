import Link from "next/link";
import { getRepo } from "@/data";
import { pageMetadata } from "@/components/page-metadata";
import { Pagination } from "@/components/pagination";
import { ProjectCard } from "@/components/project-card";
import { catalogHref, parseCatalogParams, type SearchParams } from "@/lib/query";
import { plural } from "@/lib/format";

export const metadata = pageMetadata(
  "Project catalog",
  "Find an eight-week project by industry or skill and see which cohorts are accepting applications.",
  "/projects",
);

const PAGE_SIZE = 12;

export default async function ProjectsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = parseCatalogParams(await searchParams);
  const repo = getRepo();

  const [industries, skills, result] = await Promise.all([
    repo.listIndustries(),
    repo.listSkillTags(params.industry || undefined),
    repo.listProjects({
      q: params.q || undefined,
      industry: params.industry || undefined,
      tag: params.tag || undefined,
      openOnly: params.open,
      page: params.page,
      pageSize: PAGE_SIZE,
    }),
  ]);
  const hasFilters = Boolean(params.q || params.industry || params.tag || params.open);

  return (
    <div className="space-y-7">
      <header className="catalog-header">
        <p className="eyebrow">Project catalog</p>
        <h1 className="page-heading w-fit">Find a project</h1>
        <p className="max-w-prose text-muted">
          Browse eight-week projects by industry or skill. Each cohort works with an instructor toward a portfolio deliverable.
        </p>
      </header>

      <section aria-label="Project filters" className="section-panel space-y-5 p-4 sm:p-5">
        <div className="space-y-2.5">
          <p className="eyebrow">Industry</p>
          <nav aria-label="Industry" className="flex flex-wrap gap-2">
            <Link
              href={catalogHref(params, { industry: "", tag: "", page: 1 })}
              className="filter-chip"
              aria-current={!params.industry ? "true" : undefined}
            >
              All industries
            </Link>
            {industries.map(({ id, name }) => (
              <Link
                key={id}
                href={catalogHref(params, { industry: id, tag: "", page: 1 })}
                className="filter-chip"
                aria-current={params.industry === id ? "true" : undefined}
              >
                {name}
              </Link>
            ))}
          </nav>
        </div>

        <form
          method="GET"
          action="/projects"
          role="search"
          className="grid items-end gap-3 border-t border-line pt-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto_auto_auto]"
        >
          {params.industry ? <input type="hidden" name="industry" value={params.industry} /> : null}
          {params.view === "list" ? <input type="hidden" name="view" value="list" /> : null}
          <label className="grid min-w-0 gap-1 text-sm font-medium">
            Search
            <input type="search" name="q" defaultValue={params.q} placeholder="Title, instructor, skill…" className="h-11 min-w-0 rounded-md border border-line-strong bg-surface px-3 font-normal placeholder:text-muted" />
          </label>
          <label className="grid min-w-0 gap-1 text-sm font-medium">
            Skill
            <select name="tag" defaultValue={params.tag} className="h-11 min-w-0 rounded-md border border-line-strong bg-surface px-3 font-normal">
              <option value="">All skills</option>
              {skills.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>
          <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
            <input type="checkbox" name="open" value="1" defaultChecked={params.open} className="size-4" />
            Open applications only
          </label>
          <button type="submit" className="button btn-primary">Search</button>
          {hasFilters ? <Link href="/projects" className="text-link self-center text-sm">Clear all</Link> : null}
        </form>
      </section>

      <section aria-labelledby="results-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="results-heading" className="text-2xl">Search results</h2>
            <p className="text-sm text-muted" aria-live="polite">
              <strong className="text-ink">{plural(result.total, "project")}</strong>
              {result.pageCount > 1 ? ` · page ${result.page} of ${result.pageCount}` : null}
            </p>
          </div>
          <div className="flex gap-1 rounded-lg border border-line bg-surface p-1" role="group" aria-label="Layout">
            {(["grid", "list"] as const).map((view) => (
              <Link key={view} href={catalogHref(params, { view })} aria-current={params.view === view ? "true" : undefined} className="filter-chip capitalize">
                {view}
              </Link>
            ))}
          </div>
        </div>

        {result.items.length === 0 ? (
          <div className="empty-state space-y-2">
            <h3 className="text-2xl">{hasFilters ? "No projects match your filters" : "No projects published yet"}</h3>
            <p className="text-muted">{hasFilters ? "Try a shorter search or choose a different industry or skill." : "Check back when the catalog opens."}</p>
            {hasFilters ? <Link href="/projects" className="text-link inline-block">Clear filters</Link> : null}
          </div>
        ) : (
          <div className={params.view === "grid" ? "grid gap-4 sm:grid-cols-2 lg:grid-cols-3" : "grid gap-3"}>
            {result.items.map((card) => <ProjectCard key={card.slug} card={card} layout={params.view} />)}
          </div>
        )}
        <Pagination page={result.page} pageCount={result.pageCount} hrefFor={(page) => catalogHref(params, { page })} />
      </section>
    </div>
  );
}
