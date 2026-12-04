import { PGlite } from "@electric-sql/pglite";
import type { Logger } from "drizzle-orm/logger";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import type { SeedData } from "@/data/seed";
import type { Db } from "@/db/client";
import { loadSeed } from "@/db/load-seed";
import * as schema from "@/db/schema";

export interface TestDb {
  db: Db;
  close: () => Promise<void>;
}

const wrap = (client: PGlite, logger?: Logger): TestDb => ({
  db: drizzle(client, { schema, logger }) as unknown as Db,
  close: () => client.close(),
});

/** A fresh in-process Postgres with every real migration from /drizzle applied. */
export async function createTestDb(): Promise<TestDb> {
  const client = new PGlite();
  try {
    await migrate(drizzle(client, { schema }), { migrationsFolder: "./drizzle" });
    return wrap(client);
  } catch (error) {
    await client.close().catch((closeError: unknown) => {
      throw new AggregateError([error, closeError], "PGlite setup and cleanup failed");
    });
    throw error;
  }
}

// Migrating and seeding costs seconds per database. Do it once per key, snapshot the data
// directory, and start every later test from the snapshot.
const snapshots = new Map<string, Promise<File | Blob>>();

/** A fresh database already holding `seed`. `key` must identify the seed (same key, same seed). */
export async function createSeededTestDb(key: string, seed: SeedData, logger?: Logger): Promise<TestDb> {
  let snapshot = snapshots.get(key);
  if (!snapshot) {
    snapshot = (async () => {
      const base = await createTestDb();
      try {
        await loadSeed(base.db, seed);
        return await (base.db as unknown as { $client: PGlite }).$client.dumpDataDir("none");
      } finally {
        await base.close();
      }
    })();
    snapshots.set(key, snapshot);
  }
  return wrap(new PGlite({ loadDataDir: await snapshot }), logger);
}
