import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { getRepo } from "@/data";
import { CohortStatusBadge, TagChip } from "@/components/badges";
import { pageMetadata } from "@/components/page-metadata";
import { ProfileMark } from "@/components/profile-mark";
import { formatDate, plural } from "@/lib/format";

type Props = { params: Promise<{ slug: string }> };
const loadProject = cache((slug: string) => getRepo().getProject(slug));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const project = await loadProject(slug);
  return project
    ? pageMetadata(project.title, project.summary, `/projects/${encodeURIComponent(slug)}`)
    : { title: "Project not found", robots: { index: false } };
}

export default async function ProjectPage({ params }: Props) {
  const { slug } = await params;
  const project = await loadProject(slug);
  if (!project) notFound();

  return (
    <div className="space-y-6 lg:space-y-8">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-sm">
        <Link href="/projects" className="text-link">Projects</Link>
        <span aria-hidden="true" className="text-muted">/</span>
        <Link href={`/projects?industry=${encodeURIComponent(project.industry.id)}`} className="text-link">{project.industry.name}</Link>
      </nav>

      <header className="detail-hero space-y-4">
        <p className="eyebrow">{project.industry.name}</p>
        <h1 className="page-heading max-w-4xl text-left">{project.title}</h1>
        <p className="hero-description">{project.summary}</p>
        <div className="flex flex-wrap gap-1.5">
          {project.skills.map(({ id, name }) => <TagChip key={id}>{name}</TagChip>)}
        </div>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,0.56fr)] lg:gap-8">
        <aside aria-labelledby="cohorts-heading" className="section-panel row-start-1 space-y-4 p-5 lg:sticky lg:top-20 lg:col-start-2">
          <h2 id="cohorts-heading" className="text-2xl">Cohorts and applications</h2>
          {project.cohorts.length === 0 ? (
            <p className="text-sm text-muted">No cohorts are scheduled yet.</p>
          ) : (
            <ul className="divide-y divide-line">
              {project.cohorts.map((cohort) => (
                <li key={cohort.id} className="space-y-3 py-4 first:pt-0 last:pb-0">
                  <CohortStatusBadge status={cohort.status} />
                  <p className="font-semibold">{formatDate(cohort.startDate)} to {formatDate(cohort.endDate)}</p>
                  <p className="text-sm text-muted">
                    Apply by {formatDate(cohort.applicationDeadline)} · {plural(cohort.maxStudents, "seat")} total
                    {cohort.status === "open" ? ` · ${cohort.seatsLeft} left` : null}
                  </p>
                  {cohort.status === "open" ? <Link href={`/apply/${cohort.id}`} className="button btn-primary w-full">Apply to this cohort <span aria-hidden="true">→</span></Link> : null}
                </li>
              ))}
            </ul>
          )}
        </aside>

        <div className="space-y-8 lg:col-start-1 lg:row-start-1">
          <section className="space-y-3">
            <h2 className="text-3xl">About this project</h2>
            {project.description.split("\n\n").map((paragraph, index) => (
              <p key={index} className="max-w-prose text-muted">{paragraph}</p>
            ))}
          </section>

          <section className="space-y-3 border-t border-line pt-6">
            <h2 className="text-3xl">What you will learn</h2>
            <ul className="max-w-prose list-disc space-y-2 pl-5 marker:text-gold-ink">
              {project.learningGoals.map((goal) => <li key={goal}>{goal}</li>)}
            </ul>
          </section>

          <section className="space-y-3 rounded-xl border border-line bg-gold-soft p-5 sm:p-6">
            <h2 className="text-2xl">What you will produce</h2>
            <p className="max-w-prose">{project.deliverable}</p>
          </section>

          <section aria-labelledby="instructor-heading" className="section-panel space-y-3 p-5 sm:p-6">
            <h2 id="instructor-heading" className="text-2xl">Your instructor</h2>
            <div className="flex items-center gap-3">
              <ProfileMark name={project.instructor.name} />
              <div>
                <Link href={`/instructors/${project.instructor.slug}`} className="text-link">{project.instructor.name}</Link>
                <p className="text-sm text-muted">{project.instructor.title}, {project.organization.name}</p>
              </div>
            </div>
            <p className="max-w-prose text-sm text-muted">{project.instructorBio}</p>
          </section>
        </div>
      </div>
    </div>
  );
}
