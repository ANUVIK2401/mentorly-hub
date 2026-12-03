import Link from "next/link";
import { Suspense } from "react";
import { getRepo } from "@/data";
import { CatalogSummary } from "@/components/catalog-summary";
import { pageMetadata } from "@/components/page-metadata";
import { ProjectCard } from "@/components/project-card";

export const metadata = pageMetadata(
  "Instructor-led projects",
  "Build a portfolio through hands-on, eight-week projects led by instructors in small cohorts.",
  "/",
);

export default async function Home() {
  const repo = getRepo();
  const [featured, industries] = await Promise.all([
    repo.listProjects({ page: 1, pageSize: 3 }),
    repo.listIndustries(),
  ]);

  return (
    <div className="space-y-12 lg:space-y-16">
      <section className="home-hero" aria-labelledby="home-heading">
        <div className="hero-copy">
          <p className="eyebrow">Instructor-led project catalog</p>
          <h1 id="home-heading">Build work you’re <em>proud to show.</em></h1>
          <p className="hero-description">
            Take on a hands-on project in a small cohort. In eight weeks, you’ll have a finished piece for your portfolio.
          </p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <Link className="button btn-gold" href="/projects">Explore projects <span aria-hidden>→</span></Link>
            <Link className="hero-link" href="/instructors">Meet the instructors <span aria-hidden>↗</span></Link>
          </div>
        </div>
        <div className="hero-art" aria-hidden="true"><i /><i /><i /><b /><b /><b /></div>
        <Suspense fallback={<div className="hero-metrics" role="status">Loading catalog counts…</div>}>
          <CatalogSummary repo={repo} projectCount={featured.total} industryCount={industries.length} />
        </Suspense>
      </section>

      {industries.length > 0 ? (
        <section className="space-y-4" aria-labelledby="industries-heading">
          <h2 id="industries-heading" className="text-3xl">Explore by industry</h2>
          <ul className="industry-grid">
            {industries.map(({ id, name }) => (
              <li key={id}><Link href={`/projects?industry=${encodeURIComponent(id)}`}>{name} <span aria-hidden>↗</span></Link></li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="space-y-5" aria-labelledby="featured-heading">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
          <h2 id="featured-heading" className="text-3xl">Projects to explore</h2>
          <Link href="/projects" className="text-link">View all projects <span aria-hidden>→</span></Link>
        </div>
        {featured.items.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featured.items.map((card) => <ProjectCard key={card.slug} card={card} layout="grid" />)}
          </div>
        ) : (
          <p className="empty-state">There are no published projects yet. Check back when the catalog opens.</p>
        )}
      </section>
    </div>
  );
}
