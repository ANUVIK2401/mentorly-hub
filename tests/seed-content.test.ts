import assert from "node:assert/strict";
import { it } from "node:test";
import { generateSeed } from "@/data/seed";
import { MAX_UNIQUE_PROJECTS } from "@/data/seed-content";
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
