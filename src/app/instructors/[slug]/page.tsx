import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { getRepo } from "@/data";
import { pageMetadata } from "@/components/page-metadata";
import { ProfileMark } from "@/components/profile-mark";
import { ProjectCard } from "@/components/project-card";
import { plural } from "@/lib/format";

type Props = { params: Promise<{ slug: string }> };
const loadInstructor = cache((slug: string) => getRepo().getInstructor(slug));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const instructor = await loadInstructor(slug);
  return instructor
    ? pageMetadata(instructor.name, instructor.bio, `/instructors/${encodeURIComponent(slug)}`)
    : { title: "Instructor not found", robots: { index: false } };
}

export default async function InstructorPage({ params }: Props) {
  const { slug } = await params;
  const instructor = await loadInstructor(slug);
  if (!instructor) notFound();

  return (
    <div className="space-y-7 lg:space-y-9">
      <nav aria-label="Breadcrumb" className="text-sm">
        <Link href="/instructors" className="text-link">← All instructors</Link>
      </nav>
      <header className="detail-hero grid gap-4 sm:grid-cols-[auto_minmax(0,1fr)]">
        <ProfileMark name={instructor.name} />
        <div className="space-y-3">
          <h1 className="page-heading w-fit">{instructor.name}</h1>
          <p className="font-semibold text-gold-bright">{instructor.title}, {instructor.organization.name}</p>
          <p className="max-w-prose text-[var(--hero-muted)]">{instructor.bio}</p>
        </div>
      </header>
      <section className="space-y-4" aria-labelledby="instructor-projects">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="instructor-projects" className="text-3xl">Projects led by {instructor.name}</h2>
          <p className="text-sm text-muted">{plural(instructor.projects.length, "project")}</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {instructor.projects.map((card) => <ProjectCard key={card.slug} card={card} layout="grid" />)}
        </div>
      </section>
    </div>
  );
}
