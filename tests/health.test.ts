import assert from "node:assert/strict";
import { afterEach, beforeEach, it } from "node:test";
import { GET } from "@/app/api/health/route";
import { getRepo } from "@/data";
import { createMemoryRepository } from "@/data/memory";
import { generateSeed } from "@/data/seed";

beforeEach(() => {
  const seed = generateSeed({ projectCount: 1, now: new Date("2026-12-01T12:00:00Z") });
  globalThis.__projectHubRepo = createMemoryRepository(seed);
});

afterEach(() => {
  delete globalThis.__projectHubRepo;
});

it("health returns 200 after one repository read", async (t) => {
  const repo = getRepo();
  const read = t.mock.method(repo, "listIndustries");

  const response = await GET();

  assert.equal(read.mock.callCount(), 1);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), { ok: true });
});

it("health returns 503 when the repository read fails", async (t) => {
  const read = t.mock.method(getRepo(), "listIndustries", async () => {
    throw new Error("Test database unavailable");
  });

  const response = await GET();

  assert.equal(read.mock.callCount(), 1);
  assert.equal(response.status, 503);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), { ok: false });
});
