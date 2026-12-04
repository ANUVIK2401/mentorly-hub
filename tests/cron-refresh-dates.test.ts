import assert from "node:assert/strict";
import { afterEach, beforeEach, it } from "node:test";
import { eq } from "drizzle-orm";
import { GET, HEAD } from "@/app/api/cron/refresh-dates/route";
import { generateSeed } from "@/data/seed";
import { applications, cohorts } from "@/db/schema";
import { createSeededTestDb, createTestDb } from "./helpers/pglite";

const TEST_TOKEN = "test-cron-token";
const URL = "http://localhost/api/cron/refresh-dates";

beforeEach(() => {
  process.env.CRON_SECRET = TEST_TOKEN;
  process.env.DATABASE_URL = "";
  process.env.POSTGRES_URL = "";
});

afterEach(() => {
  delete process.env.CRON_SECRET;
  delete process.env.DATABASE_URL;
  delete process.env.POSTGRES_URL;
  delete globalThis.__projectHubDb;
});

function request(token?: string) {
  return new Request(URL, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
}

it("cron rejects a missing bearer token", async () => {
  const response = await GET(request());

  assert.equal(response.status, 401);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(await response.text(), "");
});

it("cron rejects a wrong bearer token", async () => {
  const response = await GET(request("fake-cron-token"));

  assert.equal(response.status, 401);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(await response.text(), "");
});

it("cron rejects HEAD without running the date refresh", async () => {
  const response = await HEAD();

  assert.equal(response.status, 405);
  assert.equal(response.headers.get("allow"), "GET");
  assert.equal(response.headers.get("cache-control"), "no-store");
});

it("cron returns 503 without accessing the database when CRON_SECRET is unset", async (t) => {
  delete process.env.CRON_SECRET;
  process.env.DATABASE_URL = "postgres://127.0.0.1:1/unused";
  const readDb = t.mock.fn(() => {
    throw new Error("Database access was attempted");
  });
  Object.defineProperty(globalThis, "__projectHubDb", { get: readDb, configurable: true });

  const response = await GET(request(TEST_TOKEN));

  assert.equal(readDb.mock.callCount(), 0);
  assert.equal(response.status, 503);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(await response.text(), "");
});

it("cron returns 503 when no database is configured", async () => {
  const response = await GET(request(TEST_TOKEN));

  assert.equal(response.status, 503);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(await response.text(), "");
});

it("cron returns 503 for a database with no demo projects", async (t) => {
  const { db, close } = await createTestDb();
  t.after(close);
  process.env.DATABASE_URL = "postgres://127.0.0.1:1/unused";
  globalThis.__projectHubDb = db;

  const response = await GET(request(TEST_TOKEN));

  assert.equal(response.status, 503);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(await response.text(), "");
});

it("cron updates demo dates in PGlite and returns only counts", async (t) => {
  const projectCount = 12;
  const seed = generateSeed({ projectCount, now: new Date("2026-10-01T12:00:00Z") });
  const { db, close } = await createSeededTestDb("cron-12", seed);
  t.after(close);
  process.env.DATABASE_URL = "postgres://127.0.0.1:1/unused";
  globalThis.__projectHubDb = db;
  const now = new Date("2026-12-01T12:00:00Z");
  t.mock.timers.enable({ apis: ["Date"], now });
  const expected = generateSeed({ projectCount, now });

  const response = await GET(request(TEST_TOKEN));

  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), {
    cohorts: expected.cohorts.length,
    applications: expected.applications.length,
  });
  const [cohort] = await db.select().from(cohorts).where(eq(cohorts.id, expected.cohorts[0].id));
  assert.equal(cohort.startDate, expected.cohorts[0].startDate);
  assert.equal(cohort.endDate, expected.cohorts[0].endDate);
  assert.equal(cohort.applicationDeadline, expected.cohorts[0].applicationDeadline);
  const [application] = await db
    .select()
    .from(applications)
    .where(eq(applications.id, expected.applications[0].id));
  assert.equal(application.submittedAt.toISOString(), expected.applications[0].submittedAt);
});
