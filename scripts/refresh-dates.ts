/**
 * npm run db:refresh-dates
 *
 * Moves the seeded demo's cohort and application dates to today, so "Applications open" cohorts are
 * open again. Deletes nothing: rows created through the app and every status change are kept.
 * Safe to run before any demo. See src/db/refresh-dates.ts.
 */
import { createDb } from "../src/db/client";
import { refreshSeededDemoDates } from "../src/db/refresh-dates";
import { databaseUrl } from "../src/db/url";

async function main() {
  const url = databaseUrl();
  if (!url) {
    console.error("DATABASE_URL (or POSTGRES_URL) is not set. Run `vercel env pull .env.local` or export it.");
    process.exit(1);
  }
  const updated = await refreshSeededDemoDates(createDb(url));
  if (!updated) {
    console.error("No seeded projects found. Run `npm run db:seed` first.");
    process.exit(1);
  }
  console.log(`Moved dates to today for ${updated.cohorts} cohorts and ${updated.applications} applications (${updated.projectCount} seeded projects).`);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
