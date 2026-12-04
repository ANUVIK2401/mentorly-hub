import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { it } from "node:test";
import { generateSeed } from "@/data/seed";
import { MAX_UNIQUE_PROJECTS } from "@/data/seed-content";
import { deriveCohortStatus, occupiesSeat } from "@/lib/rules";
import { CONTRACT_NOW as now } from "./contract/repository.contract";

it("writes seed prose in sentence case and uses skills naturally", () => {
  const seed = generateSeed({ projectCount: MAX_UNIQUE_PROJECTS, now });
  const properTerms = new Set([
    "A/B", "API", "B2B", "CAD", "CI/CD", "Excel", "Figma", "HVAC", "I",
    "MATLAB", "ML", "Pandas", "Python", "R", "README", "REST", "SaaS",
    "SQL", "TypeScript", "UX", "Zoom",
  ]);
  const names = new Set(seed.organizations.map((org) => org.name));
  for (const { name } of seed.instructors) {
    names.add(name);
    names.add(name.split(" ")[0]);
  }
  const properNames = new RegExp(`\\b(?:${[...names].sort((a, b) => b.length - a.length).join("|")})\\b`, "g");
  const skillLabels = seed.skills.map(({ name }) => name).join("|");
  const rawSkill = new RegExp(`\\b(?:(?:built with|Apply|using) (?:${skillLabels})\\b|Explain (?:${skillLabels}) choices)`);
  const prose = [
    ...seed.projects.flatMap((p) => [p.summary, p.description, ...p.learningGoals, p.deliverable]),
    ...seed.instructors.map((i) => i.bio),
    ...seed.applications.map((a) => a.statement),
  ];

  for (const copy of new Set(prose)) {
    assert.doesNotMatch(copy, rawSkill, copy);
    assert.doesNotMatch(copy, /\u2014/, copy);
    for (const sentence of copy.replace(properNames, "name").split(/(?<=[.!?])\s+|\n+/)) {
      const rest = sentence.replace(/^\W*\w+(?:\/\w+)?/, "");
      const terms = rest.match(/\b[A-Z][A-Za-z0-9]*(?:\/[A-Z]+)?\b/g) ?? [];
      assert.deepEqual(terms.filter((term) => !properTerms.has(term)), [], copy);
    }
  }
});

it("assigns every project to an instructor who leads two or three projects", () => {
  for (const projectCount of [...Array.from({ length: 40 }, (_, i) => i + 1), 240, MAX_UNIQUE_PROJECTS]) {
    const { instructors, projects } = generateSeed({ projectCount, now });
    const organizations = new Map(instructors.map(({ id, organizationId }) => [id, organizationId]));
    const counts = new Map(instructors.map(({ id }) => [id, 0]));
    for (const { instructorId, organizationId } of projects) {
      assert.equal(organizations.get(instructorId), organizationId, `organization mismatch for ${instructorId}`);
      counts.set(instructorId, counts.get(instructorId)! + 1);
    }
    for (const [id, count] of counts) {
      assert.ok(count === 2 || count === 3, `${id} leads ${count} of ${projects.length} projects`);
    }
    if (projectCount === 240) assert.deepEqual(new Set(counts.values()), new Set([2, 3]));
  }
});

it("gives open cohorts an apply-by date after the seed day", () => {
  const { applications, cohorts } = generateSeed({ projectCount: MAX_UNIQUE_PROJECTS, now });
  const seats = new Map<string, number>();
  for (const { cohortId, status } of applications) {
    if (occupiesSeat(status)) seats.set(cohortId, (seats.get(cohortId) ?? 0) + 1);
  }
  const open = cohorts.filter((c) => deriveCohortStatus(c, seats.get(c.id) ?? 0, now) === "open");
  assert.ok(open.length > 0);
  for (const { id, applicationDeadline } of open) {
    assert.ok(applicationDeadline > now.toISOString().slice(0, 10), `${id} closes on ${applicationDeadline}`);
  }
});

it("preserves project titles and slugs and the legacy refresh row mapping", () => {
  // Digests of the selected rows from aaaf8f2 at the same now, before seed content changed.
  const cases = [
    [240, "ae168145652cf522e877414675427a495375a565af148e13648e89f772292bf7"],
    [MAX_UNIQUE_PROJECTS, "76cc3faf838a9e1ac4b005cb8e07b9dd452ed1efd53439dd1e5afb277487e72d"],
  ] as const;
  for (const [projectCount, expected] of cases) {
    const { projects, cohorts, applications } = generateSeed({ projectCount, now });
    const rows = [
      projects.map(({ id, slug, title, skillTagIds }) => [id, slug, title, skillTagIds]),
      cohorts.map(({ id, projectId, startDate, endDate, minStudents, maxStudents, zoomLink }) => (
        { id, projectId, startDate, endDate, minStudents, maxStudents, zoomLink }
      )),
      applications.map(({ id, cohortId, student, status, submittedAt }) => ({ id, cohortId, student, status, submittedAt })),
    ];
    const actual = createHash("sha256").update(JSON.stringify(rows)).digest("hex");
    assert.equal(actual, expected, `legacy mapping for ${projectCount} projects`);
  }
});
