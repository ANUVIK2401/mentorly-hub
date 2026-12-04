import { isDeepStrictEqual as equal } from "node:util";
import { eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import type { SeedData } from "@/data/seed";
import type { Db } from "./client";
import { adminUsers, instructors, projects } from "./schema";

type ProjectRow = typeof projects.$inferSelect;
type InstructorRow = typeof instructors.$inferSelect;
type Row = { id: string };
type Update<T> = { before: T; after: T };

const projectFields = [
  "slug", "title", "summary", "description", "learningGoals", "deliverable", "instructorId",
  "organizationId", "industryId",
] as const satisfies readonly (keyof ProjectRow)[];
const instructorFields = [
  "slug", "name", "title", "bio", "organizationId", "linkedinUrl",
] as const satisfies readonly (keyof InstructorRow)[];
const instructorEditFields = [...instructorFields, "photoUrl", "userId"] as const;

const text = z.string();
const instructorId = text.regex(/^ins-[1-9][0-9]{0,3}$/);
const instructorRow = z.strictObject({
  id: instructorId, slug: text, name: text, title: text, bio: text, organizationId: text,
  linkedinUrl: text.nullable(), photoUrl: text.nullable(), userId: text.nullable(),
});
const projectRow = z.strictObject({
  id: text.regex(/^prj-[1-9][0-9]{0,3}$/), slug: text, title: text, summary: text, description: text,
  learningGoals: z.array(text), deliverable: text, instructorId: text, organizationId: text, industryId: text,
  status: z.enum(projects.status.enumValues),
});
const snapshotSchema = z.strictObject({
  version: z.literal(1),
  projects: z.array(z.strictObject({ before: projectRow, after: projectRow })),
  instructors: z.strictObject({
    updated: z.array(z.strictObject({ before: instructorRow, after: instructorRow })),
    inserted: z.array(instructorRow),
    deleted: z.array(instructorRow),
  }),
});
export type ContentSnapshot = z.infer<typeof snapshotSchema>;

type CatalogSeed = Pick<SeedData, "projects" | "instructors">;
type Catalogs = { previous: CatalogSeed; target: CatalogSeed };
type Options = Catalogs & {
  prune?: boolean;
  saveSnapshot?: (snapshot: ContentSnapshot) => Promise<void>;
};

function byId<T extends Row>(rows: readonly T[]) {
  return new Map(rows.map((row) => [row.id, row]));
}

function instructorDefaults(row: SeedData["instructors"][number]): InstructorRow {
  return { ...row, linkedinUrl: row.linkedinUrl ?? null, photoUrl: null, userId: null };
}

function patch<T>(row: T, fields: readonly (keyof T)[]): Partial<T> {
  return Object.fromEntries(fields.map((field) => [field, row[field]])) as Partial<T>;
}

function reconcile<T>(live: T, legacy: T, target: T, fields: readonly (keyof T)[]): T {
  return { ...live, ...patch(target, fields.filter((field) => equal(live[field], legacy[field]))) };
}

function countEdits<T>(live: T, legacy: T, target: T, fields: readonly (keyof T)[]) {
  return fields.filter((field) => !equal(live[field], legacy[field]) && !equal(live[field], target[field])).length;
}

function planProjects(rows: ProjectRow[], previous: CatalogSeed, target: CatalogSeed, leads: Map<string, InstructorRow>) {
  const oldById = byId(previous.projects);
  const targetById = byId(target.projects);
  const leadById = byId(target.instructors);
  let adminEditedFields = 0;
  const updated = rows.flatMap((before) => {
    const legacy = oldById.get(before.id);
    const desired = targetById.get(before.id);
    if (!legacy || !desired) return [];
    const fields = before.instructorId === legacy.instructorId || before.instructorId === desired.instructorId
      ? projectFields
      // These fields describe the assignment the admin chose.
      : projectFields.filter((field) => field !== "organizationId" && field !== "description");
    const lead = leads.get(desired.instructorId);
    const generatedLead = leadById.get(desired.instructorId);
    const content = {
      ...desired,
      organizationId: lead?.organizationId ?? desired.organizationId,
      description: lead && generatedLead
        ? desired.description.replace(`led by ${generatedLead.name}.`, () => `led by ${lead.name}.`)
        : desired.description,
    };
    const editedFields = projectFields.filter((field) => !equal(before[field], desired[field]));
    adminEditedFields += countEdits(before, legacy, content, editedFields);
    const after = reconcile(before, legacy, content, fields);
    return equal(before, after) ? [] : [{ before, after }];
  });
  return { updated, adminEditedFields };
}

function planInstructors(rows: InstructorRow[], previous: CatalogSeed, target: CatalogSeed, references: Set<string>) {
  const oldById = byId(previous.instructors.map(instructorDefaults));
  const targetRows = target.instructors.map(instructorDefaults);
  const targetById = byId(targetRows);
  const liveById = byId(rows);
  let adminEditedFields = 0;
  const updated = rows.flatMap((before) => {
    const legacy = oldById.get(before.id);
    if (!legacy) return [];
    const desired = targetById.get(before.id) ?? legacy;
    adminEditedFields += countEdits(before, legacy, desired, instructorEditFields);
    const after = reconcile(before, legacy, desired, instructorFields);
    return equal(before, after) ? [] : [{ before, after }];
  });
  const inserted = targetRows.filter((row) => !liveById.has(row.id) && references.has(row.id));
  const prunable = rows.filter((row) => {
    const legacy = oldById.get(row.id);
    if (!legacy || references.has(row.id)) return false;
    const desired = targetById.get(row.id) ?? legacy;
    return countEdits(row, legacy, desired, instructorEditFields) === 0;
  });
  return { updated, inserted, prunable, adminEditedFields };
}

async function lockCatalog(tx: Db) {
  // Serialize catalog changes and protect the reference check without locking the cron's tables.
  await tx.execute(sql`set local lock_timeout = '5s'`);
  await tx.execute(sql`lock table instructors, projects, admin_users in share row exclusive mode`);
}

async function planBackfill(tx: Db, { previous, target, prune }: Options) {
  const projectRows = await tx.select().from(projects).orderBy(projects.id);
  const instructorRows = await tx.select().from(instructors);
  const projectPlan = planProjects(projectRows, previous, target, byId(instructorRows));
  const plannedProjects = byId(projectPlan.updated.map(({ after }) => after));
  const assignments = projectRows.map((row) => (plannedProjects.get(row.id) ?? row).instructorId);
  const admins = await tx.select({ instructorId: adminUsers.instructorId }).from(adminUsers);
  const references = new Set([...assignments, ...admins.flatMap((row) => row.instructorId ?? [])]);
  const instructorPlan = planInstructors(instructorRows, previous, target, references);
  const deleted = prune ? instructorPlan.prunable : [];
  const deletedIds = byId(deleted);
  const snapshot: ContentSnapshot = {
    version: 1,
    projects: projectPlan.updated,
    instructors: {
      updated: instructorPlan.updated.filter(({ before }) => !deletedIds.has(before.id)),
      inserted: instructorPlan.inserted,
      deleted,
    },
  };
  return { snapshot, projectPlan, instructorPlan };
}

function firstSentence(description: string) {
  return description.match(/^.*?\.(?=\s|$)/)?.[0] ?? description;
}

export async function backfillContent(db: Db, options: Options) {
  return db.transaction(async (tx) => {
    if (options.saveSnapshot) await lockCatalog(tx);
    else await tx.execute(sql`set transaction isolation level repeatable read read only`);
    const { snapshot, projectPlan, instructorPlan } = await planBackfill(tx, options);
    if (options.saveSnapshot) {
      await options.saveSnapshot(snapshot);
      await applySnapshot(tx, snapshot);
    }
    return {
      projects: {
        updated: snapshot.projects.length,
        reassigned: snapshot.projects.filter(({ before, after }) => before.instructorId !== after.instructorId).length,
        adminEditedFields: projectPlan.adminEditedFields,
      },
      instructors: {
        updated: snapshot.instructors.updated.length,
        inserted: snapshot.instructors.inserted.length,
        deleted: snapshot.instructors.deleted.length,
        prunable: instructorPlan.prunable.length - snapshot.instructors.deleted.length,
        adminEditedFields: instructorPlan.adminEditedFields,
      },
      samples: snapshot.projects.filter(({ before, after }) => before.description !== after.description)
        .sort((a, b) => Number(a.before.id.slice(4)) - Number(b.before.id.slice(4)))
        .slice(0, 5).map(({ before, after }) => ({
          before: firstSentence(before.description), after: firstSentence(after.description),
        })),
    };
  });
}

function changedFields<T>(before: T, after: T, fields: readonly (keyof T)[]) {
  return fields.filter((field) => !equal(before[field], after[field]));
}

async function applySnapshot(tx: Db, snapshot: ContentSnapshot) {
  const { inserted, updated, deleted } = snapshot.instructors;
  if (inserted.length) await tx.insert(instructors).values(inserted);
  for (const { before, after } of updated) {
    const values = patch(after, changedFields(before, after, instructorFields));
    await tx.update(instructors).set(values).where(eq(instructors.id, before.id));
  }
  for (const { before, after } of snapshot.projects) {
    const values = patch(after, changedFields(before, after, projectFields));
    await tx.update(projects).set(values).where(eq(projects.id, before.id));
  }
  if (deleted.length) await tx.delete(instructors).where(inArray(instructors.id, deleted.map((row) => row.id)));
}

function validUpdates<T extends Row>(
  updates: Update<T>[], fields: readonly (keyof T)[], originals: Map<string, T>,
) {
  return updates.every(({ before, after }) => {
    const legacy = originals.get(before.id);
    const changed = changedFields(before, after, fields);
    return legacy && before.id === after.id && changed.length > 0
      && equal({ ...before, ...patch(after, fields) }, after)
      && changed.every((field) => equal(before[field], legacy[field]));
  });
}

function parseSnapshot(input: unknown, { previous, target }: Catalogs): ContentSnapshot {
  const parsed = snapshotSchema.safeParse(input);
  if (!parsed.success) throw new SnapshotError("Invalid backfill snapshot.");
  const { projects, instructors: { inserted, updated, deleted } } = parsed.data;
  const projectIds = projects.map(({ before }) => before.id);
  const instructorIds = [...inserted, ...deleted, ...updated.map(({ before }) => before)].map(({ id }) => id);
  const legacyInstructors = byId(previous.instructors.map(instructorDefaults));
  const targetInstructors = byId(target.instructors.map(instructorDefaults));
  const validPruned = deleted.every((row) => {
    const legacy = legacyInstructors.get(row.id);
    return legacy && countEdits(row, legacy, targetInstructors.get(row.id) ?? legacy, instructorEditFields) === 0;
  });
  if (new Set(projectIds).size !== projectIds.length || new Set(instructorIds).size !== instructorIds.length
    || !validUpdates(projects, projectFields, byId<ProjectRow>(previous.projects))
    || !validUpdates(updated, instructorFields, legacyInstructors)
    || !inserted.every((row) => equal(row, targetInstructors.get(row.id))) || !validPruned) {
    throw new SnapshotError("Invalid backfill snapshot.");
  }
  return parsed.data;
}

export class SnapshotError extends Error {}

function requireMatch(valid: boolean, id: string) {
  if (!valid) throw new SnapshotError(`Rollback conflict for ${id}. Review the current row before retrying.`);
}

function reverseUpdates<T extends Row>(liveRows: Map<string, T>, updates: Update<T>[], fields: readonly (keyof T)[]) {
  return updates.flatMap(({ before, after }) => {
    const live = liveRows.get(before.id);
    if (!live) throw new SnapshotError(`Rollback conflict for ${before.id}. The row is missing.`);
    const changed = changedFields(before, after, fields);
    const pending = changed.filter((field) => !equal(live[field], before[field]));
    requireMatch(pending.every((field) => equal(live[field], after[field])), before.id);
    return pending.length ? [{ before: live, after: { ...live, ...patch(before, pending) } }] : [];
  });
}

async function reverseSnapshot(tx: Db, snapshot: ContentSnapshot): Promise<ContentSnapshot> {
  const liveProjects = byId(await tx.select().from(projects));
  const liveInstructors = byId(await tx.select().from(instructors));
  const { inserted, updated, deleted } = snapshot.instructors;
  return {
    version: 1,
    projects: reverseUpdates(liveProjects, snapshot.projects, projectFields),
    instructors: {
      updated: reverseUpdates(liveInstructors, updated, instructorFields),
      inserted: deleted.filter((before) => {
        const live = liveInstructors.get(before.id);
        requireMatch(!live || equal(live, before), before.id);
        return !live;
      }),
      deleted: inserted.filter((after) => {
        const live = liveInstructors.get(after.id);
        requireMatch(!live || equal(live, after), after.id);
        return !!live;
      }),
    },
  };
}

export async function rollbackContent(db: Db, input: unknown, catalogs: Catalogs) {
  const snapshot = parseSnapshot(input, catalogs);
  return db.transaction(async (tx) => {
    await lockCatalog(tx);
    const reversed = await reverseSnapshot(tx, snapshot);
    // Foreign keys reject removal of a newly referenced instructor and roll back the entire transaction.
    await applySnapshot(tx, reversed);
    return {
      projects: reversed.projects.length,
      instructors: reversed.instructors.updated.length,
      inserted: reversed.instructors.inserted.length,
      deleted: reversed.instructors.deleted.length,
    };
  });
}
