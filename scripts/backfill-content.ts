/** Targets the 240-project production catalog seeded before PR #4. */
import { readFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import type postgres from "postgres";
import { generateSeed } from "@/data/seed";
import { backfillContent, rollbackContent, SnapshotError } from "@/db/backfill-content";
import { createDb, type Db } from "@/db/client";
import { databaseUrl } from "@/db/url";
import { generateSeed as generateLegacySeed } from "./legacy-seed/seed";
import { resolveSnapshotPath, writeSnapshot } from "./backfill-snapshot";

const seedOptions = { projectCount: 240, now: new Date("2026-10-01T00:00:00Z") };
const usage = "Usage: db:backfill-content [--apply --snapshot <file> [--prune] | --rollback <file>]";

function argumentsForRun() {
  try {
    const { values } = parseArgs({ options: {
      apply: { type: "boolean" },
      prune: { type: "boolean" },
      snapshot: { type: "string" },
      rollback: { type: "string" },
    } });
    const { apply, prune, snapshot, rollback } = values;
    if (rollback !== undefined && (apply || prune || snapshot !== undefined || !rollback.trim())) throw new Error();
    if (apply ? !snapshot?.trim() : prune || snapshot !== undefined) throw new Error();
    return values;
  } catch {
    throw new SnapshotError(usage);
  }
}

async function main() {
  const { apply, prune, snapshot, rollback } = argumentsForRun();
  const path = snapshot ?? rollback;
  const resolved = path ? await resolveSnapshotPath(path, !!apply) : undefined;
  const url = databaseUrl();
  if (!url) throw new SnapshotError("Set DATABASE_URL or POSTGRES_URL in the operator shell.");
  const db = createDb(url) as Db & { $client: ReturnType<typeof postgres> };
  const catalogs = { previous: generateLegacySeed(seedOptions), target: generateSeed(seedOptions) };
  try {
    if (rollback && resolved) {
      const data: unknown = JSON.parse(await readFile(resolved, "utf8"));
      const result = await rollbackContent(db, data, catalogs);
      console.table({
        projects: { updated: result.projects },
        instructors: { updated: result.instructors, inserted: result.inserted, deleted: result.deleted },
      });
      return;
    }
    const result = await backfillContent(db, {
      ...catalogs,
      prune,
      saveSnapshot: resolved ? (data) => writeSnapshot(resolved, data) : undefined,
    });
    console.table({ projects: result.projects, instructors: result.instructors });
    for (const { before, after } of result.samples) console.log(`${before} -> ${after}`);
  } finally {
    await db.$client.end();
  }
}

main().catch((error: unknown) => {
  // Driver and filesystem errors can contain query parameters, input values, or credentials.
  console.error(error instanceof SnapshotError ? error.message : "Content backfill failed. Check the connection and snapshot path.");
  process.exitCode = 1;
});
