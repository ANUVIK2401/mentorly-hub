import Link from "next/link";
import type { ProjectCard as Card } from "@/data/types";
import { formatDate, plural } from "@/lib/format";
import { CohortStatusBadge, TagChip } from "./badges";

function CohortLine({ card }: { card: Card }) {
  const cohort = card.featuredCohort;
  if (!cohort) return <span>No cohorts scheduled</span>;
  const date = formatDate(cohort.startDate);
  if (cohort.status === "completed") return <span>Last ran {date}</span>;
  return (
    <span>
      Starts {date}
      {cohort.status === "open" ? <> · <strong className="text-ink">{plural(cohort.seatsLeft, "seat")} left</strong></> : null}
    </span>
  );
}

export function ProjectCard({ card, layout }: { card: Card; layout: "grid" | "list" }) {
  const cohort = card.featuredCohort;
  const list = layout === "list";
  const skills = card.skills.slice(0, 3);
  const extra = card.skills.length - skills.length;

  return (
    <article className={`project-card section-panel card-lift group relative grid gap-5 p-5 ${list ? "sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center" : "grid-rows-[1fr_auto]"}`}>
      <div className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <p className="eyebrow uppercase">{card.industry.name}</p>
          {!list && cohort ? <CohortStatusBadge status={cohort.status} /> : null}
        </div>
        <h3 className="text-2xl">
          <Link href={`/projects/${card.slug}`} className="after:absolute after:inset-0 after:content-[''] group-hover:text-accent">
            {card.title}
          </Link>
        </h3>
        {!list ? <p className="line-clamp-3 text-sm text-muted">{card.summary}</p> : null}
        <div className="flex flex-wrap gap-1.5">
          {skills.map(({ id, name }) => <TagChip key={id}>{name}</TagChip>)}
          {extra > 0 ? <TagChip>+{extra} more</TagChip> : null}
        </div>
      </div>
      <div className={`grid gap-2 border-t border-line pt-3 text-sm text-muted ${list ? "sm:justify-items-end sm:border-t-0 sm:pt-0 sm:text-right" : ""}`}>
        {list && cohort ? <CohortStatusBadge status={cohort.status} /> : null}
        <p>
          <Link href={`/instructors/${card.instructor.slug}`} className="relative z-10 font-semibold text-accent underline underline-offset-3">
            {card.instructor.name}
          </Link>
          <span className="block text-xs">{card.instructor.title}, {card.organization.name}</span>
        </p>
        <div className="flex items-center justify-between gap-2">
          <CohortLine card={card} />
          {!list ? <span aria-hidden="true" className="text-gold-ink">↗</span> : null}
        </div>
      </div>
    </article>
  );
}
