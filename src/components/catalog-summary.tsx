import type { Repository } from "@/data/repository";

export async function CatalogSummary({ repo }: { repo: Repository }) {
  const { projects, openCohorts, industries } = await repo.getCatalogSummary();
  const metrics = [
    { label: "Projects", count: projects },
    { label: "Open cohorts", count: openCohorts },
    { label: "Industries", count: industries },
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
