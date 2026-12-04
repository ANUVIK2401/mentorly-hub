import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, stat, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { it } from "node:test";
import { eq } from "drizzle-orm";
import { generateSeed } from "@/data/seed";
import { backfillContent, rollbackContent } from "@/db/backfill-content";
import type { Db } from "@/db/client";
import { refreshDemoDates } from "@/db/refresh-dates";
import {
  adminUsers, applicationEvents, applications, cohorts, enrollments, instructors,
  organizations, projects, projectTags, students, tags,
} from "@/db/schema";
import { createSeededTestDb } from "../tests/helpers/pglite";
import { generateSeed as generateLegacySeed } from "./legacy-seed/seed";
import { resolveSnapshotPath, writeSnapshot } from "./backfill-snapshot";

const options = { projectCount: 240, now: new Date("2026-10-01T12:00:00Z") };
const previous = generateLegacySeed(options);
const target = generateSeed(options);
const seeds = { previous, target };
const editedProject = { summary: "An admin wrote this summary.", status: "archived" } as const;
const editedInstructor = { bio: "An admin wrote this bio." };
const appInstructorId = "ins-feedbeef";
const appProjectId = "prj-feedbeef";
const appCohortId = "coh-feedbeef";

async function catalog(db: Db) {
  return {
    projects: await db.select().from(projects).orderBy(projects.id),
    instructors: await db.select().from(instructors).orderBy(instructors.id),
  };
}

async function otherTables(db: Db) {
  return {
    applications: await db.select().from(applications).orderBy(applications.id),
    cohorts: await db.select().from(cohorts).orderBy(cohorts.id),
    events: await db.select().from(applicationEvents).orderBy(applicationEvents.id),
    enrollments: await db.select().from(enrollments).orderBy(enrollments.id),
    admins: await db.select().from(adminUsers).orderBy(adminUsers.userId),
    students: await db.select().from(students).orderBy(students.id),
    projectTags: await db.select().from(projectTags).orderBy(projectTags.projectId, projectTags.tagId),
    organizations: await db.select().from(organizations).orderBy(organizations.id),
    tags: await db.select().from(tags).orderBy(tags.id),
  };
}

async function addAdminActivity(db: Db) {
  await db.update(projects).set(editedProject).where(eq(projects.id, "prj-9"));
  await db.update(instructors).set(editedInstructor).where(eq(instructors.id, "ins-1"));
  await db.update(instructors).set({ linkedinUrl: "https://example.org/admin-edit" })
    .where(eq(instructors.id, "ins-12"));
  await db.insert(adminUsers).values({ userId: "instructor-account", role: "instructor", instructorId: "ins-11" });
  const { organizationId, industryId } = previous.projects[9];
  await db.insert(instructors).values({
    id: appInstructorId, slug: "app-instructor", name: "App Instructor", title: "Instructor",
    bio: "Created in the app.", organizationId,
  });
  await db.insert(projects).values({
    id: appProjectId, slug: "app-project", title: "App Project", summary: "App summary",
    description: "App description", deliverable: "App deliverable", instructorId: "ins-10",
    organizationId, industryId, status: "draft",
  });
  await db.insert(cohorts).values({
    id: appCohortId, projectId: appProjectId, startDate: "2026-12-01", endDate: "2027-01-25",
    applicationDeadline: "2026-11-24", minStudents: 3, maxStudents: 9,
  });
  await db.update(cohorts).set({ maxStudents: 20 }).where(eq(cohorts.id, previous.cohorts[0].id));
  const reviewed = previous.applications[0];
  await db.update(applications).set({ status: "withdrawn" }).where(eq(applications.id, reviewed.id));
  await db.insert(applicationEvents).values({
    applicationId: reviewed.id, fromStatus: reviewed.status, toStatus: "withdrawn", actor: "admin",
  });

  const people = await db.select().from(students).limit(3);
  const added = await db.insert(applications).values(people.map((person, index) => ({
    cohortId: appCohortId, studentId: person.id, studentName: person.name, studentSchool: person.school,
    studentEmail: person.email, studentProgram: person.program, studentGraduationYear: person.graduationYear,
    status: (["submitted", "waitlisted", "enrolled"] as const)[index], statement: "An app application.",
  }))).returning({ id: applications.id });
  assert.equal(added.length, 3);
  await db.insert(enrollments).values({ applicationId: added[2].id });
}

it("backfills a 240-project catalog, prunes only untouched orphans, and restores the exact prior state", async (t) => {
  const { db, close } = await createSeededTestDb("backfill-240", previous);
  t.after(close);
  const dir = await mkdtemp(join(tmpdir(), "mentorly-backfill-test-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const path = join(dir, "backup.json");
  await addAdminActivity(db);
  const before = await catalog(db);
  const preserved = await otherTables(db);
  const dry = await backfillContent(db, seeds);
  assert.deepEqual(dry.projects, { updated: 240, reassigned: 144, adminEditedFields: 1 });
  assert.deepEqual(dry.instructors, { updated: 95, inserted: 0, deleted: 0, prunable: 141, adminEditedFields: 2 });
  assert.equal(dry.samples.length, 5);
  assert.deepEqual(dry.samples[2], {
    before: "You will model an A/B Testing Framework for a Mobile App from first principles.",
    after: "This project centers on an A/B testing framework for a mobile app.",
  });
  assert.deepEqual(await catalog(db), before);

  const applied = await backfillContent(db, {
    ...seeds, prune: true,
    saveSnapshot: async (snapshot) => {
      await writeSnapshot(path, snapshot);
      assert.equal(snapshot.projects.length, 240);
      assert.equal(snapshot.instructors.updated.length, 95);
      assert.equal(snapshot.instructors.deleted.length, 141);
    },
  });
  assert.equal(applied.instructors.deleted, 141);
  assert.equal((await stat(path)).mode & 0o777, 0o600);
  assert.equal(applied.instructors.prunable, 0);
  const after = await catalog(db);
  const beforeProjects = new Map(before.projects.map((p) => [p.id, p]));
  const targetProjects = new Map(target.projects.map((p) => [p.id, p]));
  const leadCounts = new Map<string, number>();
  for (const row of after.projects) {
    if (row.id === appProjectId) {
      assert.deepEqual(row, beforeProjects.get(row.id));
      continue;
    }
    const { skillTagIds, ...expected } = targetProjects.get(row.id)!;
    assert.ok(skillTagIds.length >= 3);
    assert.deepEqual(row, { ...expected, ...(row.id === "prj-9" ? editedProject : {}) });
    leadCounts.set(row.instructorId, (leadCounts.get(row.instructorId) ?? 0) + 1);
  }
  assert.equal(leadCounts.size, 96);
  assert.equal([...leadCounts.values()].filter((size) => size === 2).length, 48);
  assert.equal([...leadCounts.values()].filter((size) => size === 3).length, 48);
  const targetInstructors = new Map(target.instructors.map((i) => [i.id, i]));
  const beforeInstructors = new Map(before.instructors.map((i) => [i.id, i]));
  const retained = [appInstructorId, "ins-10", "ins-11", "ins-12"];
  assert.equal(after.instructors.length, target.instructors.length + retained.length);
  for (const row of after.instructors) {
    if (retained.includes(row.id)) {
      assert.deepEqual(row, beforeInstructors.get(row.id));
      continue;
    }
    assert.deepEqual(row, {
      ...targetInstructors.get(row.id), photoUrl: null, linkedinUrl: null, userId: null,
      ...(row.id === "ins-1" ? editedInstructor : {}),
    });
  }
  assert.deepEqual(await otherTables(db), preserved);
  const repeated = await backfillContent(db, { ...seeds, prune: true, saveSnapshot: async () => {} });
  assert.deepEqual(repeated.projects, { updated: 0, reassigned: 0, adminEditedFields: 1 });
  assert.deepEqual(repeated.instructors, { updated: 0, inserted: 0, deleted: 0, prunable: 0, adminEditedFields: 2 });
  assert.deepEqual(repeated.samples, []);

  const persisted: unknown = JSON.parse(await readFile(path, "utf8"));
  const rolledBack = await rollbackContent(db, persisted, seeds);
  assert.deepEqual(rolledBack, { projects: 240, instructors: 95, inserted: 141, deleted: 0 });
  assert.deepEqual(await catalog(db), before);
  assert.deepEqual(await otherTables(db), preserved);
  assert.deepEqual(await rollbackContent(db, persisted, seeds), { projects: 0, instructors: 0, inserted: 0, deleted: 0 });
  t.diagnostic(JSON.stringify({
    dryRun: { projects: dry.projects, instructors: dry.instructors, samples: dry.samples.length },
    pruned: applied.instructors.deleted,
    leadSizes: { two: [...leadCounts.values()].filter((size) => size === 2).length,
      three: [...leadCounts.values()].filter((size) => size === 3).length },
    preserved: { applications: preserved.applications.length, cohorts: preserved.cohorts.length,
      auditEvents: preserved.events.length, enrollments: preserved.enrollments.length },
    repeated: { projects: repeated.projects, instructors: repeated.instructors },
    rolledBack,
  }));});

it("preserves an admin assignment, inserts a missing lead, and refuses rollback over a later edit", async (t) => {
  const { db, close } = await createSeededTestDb("backfill-240", previous);
  t.after(close);
  const oldProject = previous.projects[8];
  await db.update(projects).set({ instructorId: "ins-3", organizationId: previous.instructors[2].organizationId })
    .where(eq(projects.id, "prj-1"));
  await db.delete(instructors).where(eq(instructors.id, "ins-1"));
  const before = await catalog(db);
  await assert.rejects(backfillContent(db, {
    ...seeds, saveSnapshot: async () => { throw new Error("disk full"); },
  }), /disk full/);
  assert.deepEqual(await catalog(db), before);
  await assert.rejects(rollbackContent(db, {
    version: 1,
    projects: [{ before: { ...before.projects[0], summary: "Forged old content." }, after: before.projects[0] }],
    instructors: { updated: [], inserted: [], deleted: [] },
  }, seeds), /invalid backfill snapshot/i);
  assert.deepEqual(await catalog(db), before);

  let snapshot: unknown;
  const applied = await backfillContent(db, { ...seeds, saveSnapshot: async (data) => { snapshot = data; } });
  assert.equal(applied.instructors.inserted, 1);
  assert.equal(applied.instructors.deleted, 0);
  const after = await catalog(db);
  assert.equal(after.projects.find((p) => p.id === "prj-1")?.instructorId, "ins-3");
  assert.equal(after.projects.find((p) => p.id === oldProject.id)?.instructorId, "ins-1");
  assert.equal(after.instructors.find((i) => i.id === "ins-1")?.bio, target.instructors[0].bio);
  await db.update(projects).set({ description: "Later admin edit." }).where(eq(projects.id, oldProject.id));
  const conflicted = await catalog(db);
  await assert.rejects(rollbackContent(db, snapshot, seeds), /rollback conflict/i);
  assert.deepEqual(await catalog(db), conflicted);

  await db.update(projects).set({ description: target.projects[8].description }).where(eq(projects.id, oldProject.id));
  await db.update(projects).set({ status: "archived" }).where(eq(projects.id, oldProject.id));
  const undone = await rollbackContent(db, snapshot, seeds);
  t.diagnostic(JSON.stringify({ insertedLead: applied.instructors.inserted, removedByRollback: undone.deleted }));
  assert.equal(undone.deleted, 1);
  assert.deepEqual(await catalog(db), {
    ...before,
    projects: before.projects.map((p) => p.id === oldProject.id ? { ...p, status: "archived" } : p),
  });
});

it("refreshes the old cohort and application identities after backfill, preserving live state", async (t) => {
  const { db, close } = await createSeededTestDb("backfill-240", previous);
  t.after(close);
  await addAdminActivity(db);
  await backfillContent(db, { ...seeds, saveSnapshot: async () => {} });
  const before = await otherTables(db);
  const currentCatalog = await catalog(db);
  const later = generateSeed({ ...options, now: new Date("2026-11-20T12:00:00Z") });
  const refreshed = await refreshDemoDates(db, later);
  assert.deepEqual(refreshed, {
    cohorts: later.cohorts.length, applications: later.applications.length,
  });
  const cohortDates = new Map(later.cohorts.map((c) => [c.id, c]));
  const applicationDates = new Map(later.applications.map((a) => [a.id, a.submittedAt]));
  assert.deepEqual(await otherTables(db), {
    ...before,
    cohorts: before.cohorts.map((c) => {
      const dates = cohortDates.get(c.id);
      return dates ? { ...c, startDate: dates.startDate, endDate: dates.endDate,
        applicationDeadline: dates.applicationDeadline } : c;
    }),
    applications: before.applications.map((a) => {
      const date = applicationDates.get(a.id);
      return date ? { ...a, submittedAt: new Date(date) } : a;
    }),
  });
  assert.deepEqual(await catalog(db), currentCatalog);
  t.diagnostic(JSON.stringify({ dateRefresh: refreshed }));
});

it("keeps snapshots outside worktrees and will not overwrite an existing file", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "mentorly-backfill-path-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const alias = join(dir, "worktree");
  await symlink(process.cwd(), alias, "dir");
  await assert.rejects(resolveSnapshotPath(join(alias, "snapshot.json"), true), /outside all repository worktrees/);

  const path = await resolveSnapshotPath(join(dir, "snapshot.json"), true);
  const snapshot = { version: 1 as const, projects: [], instructors: { updated: [], inserted: [], deleted: [] } };
  await writeSnapshot(path, snapshot);
  await assert.rejects(writeSnapshot(path, snapshot), { code: "EEXIST" });
  assert.deepEqual(JSON.parse(await readFile(path, "utf8")), snapshot);
});

it("reports and prunes an unreferenced seed lead after its projects are reassigned by an admin", async (t) => {
  const { db, close } = await createSeededTestDb("backfill-240", previous);
  t.after(close);
  for (const row of target.projects.filter((p) => p.instructorId === "ins-1")) {
    await db.update(projects).set({ instructorId: "ins-3" }).where(eq(projects.id, row.id));
  }
  await db.update(instructors).set({ name: "Renamed Instructor", organizationId: target.organizations[0].id })
    .where(eq(instructors.id, "ins-2"));
  const retained = await backfillContent(db, { ...seeds, saveSnapshot: async () => {} });
  assert.equal(retained.instructors.prunable, 145);
  assert.equal(retained.projects.adminEditedFields, 2);
  const projectsAfter = (await catalog(db)).projects;
  const reassigned = projectsAfter.find((p) => p.id === "prj-9");
  assert.equal(reassigned?.instructorId, "ins-3");
  assert.equal(reassigned?.organizationId, previous.projects[8].organizationId);
  assert.equal(reassigned?.description, previous.projects[8].description);
  const follower = projectsAfter.find((p) => p.id === "prj-10");
  assert.equal(follower?.organizationId, target.organizations[0].id);
  assert.match(follower?.description ?? "", /led by Renamed Instructor/);

  const pruned = await backfillContent(db, { ...seeds, prune: true, saveSnapshot: async () => {} });
  assert.equal(pruned.instructors.deleted, 145);
  assert.equal(pruned.projects.adminEditedFields, 2);
  assert.equal(pruned.projects.updated, 0);
  assert.deepEqual(await db.select().from(instructors).where(eq(instructors.id, "ins-1")), []);
});
