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
