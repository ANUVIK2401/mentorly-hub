import type { Repository } from "@/data/repository";

const CATALOG_BATCH = 100;
const DETAIL_BATCH = 8;

async function countOpenCohorts(repo: Repository) {
  let count = 0;
  let pageCount = 1;
  const visited = new Set<string>();
  for (let page = 1; page <= pageCount; page++) {
    const result = await repo.listProjects({ openOnly: true, page, pageSize: CATALOG_BATCH });
    if (result.page !== page) break;
    pageCount = result.pageCount;
    const slugs = result.items.map(({ slug }) => slug).filter((slug) => !visited.has(slug));
    for (const slug of slugs) visited.add(slug);

    // Project cards omit other cohorts. Read details in batches to count every opening.
    for (let offset = 0; offset < slugs.length; offset += DETAIL_BATCH) {
      const details = await Promise.all(slugs.slice(offset, offset + DETAIL_BATCH).map((slug) => repo.getProject(slug)));
      count += details.reduce((total, project) => total + (project?.cohorts.filter(({ status }) => status === "open").length ?? 0), 0);
    }
  }
  return count;
}

export async function CatalogSummary({ repo, projectCount, industryCount }: {
  repo: Repository;
  projectCount: number;
  industryCount: number;
}) {
  const openCohorts = await countOpenCohorts(repo);
  const metrics = [
    { label: "Projects", count: projectCount },
    { label: "Open cohorts", count: openCohorts },
    { label: "Industries", count: industryCount },
  ];

  return (
    <dl className="hero-metrics">
      {metrics.map(({ label, count }) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{count.toLocaleString("en-US")}</dd>
        </div>
      ))}
    </dl>
  );
}
