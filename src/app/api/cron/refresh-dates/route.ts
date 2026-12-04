import { timingSafeEqual } from "node:crypto";
import { refreshSeededDemoDates } from "@/db/refresh-dates";

export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "no-store" };

export function HEAD() {
  return new Response(null, { status: 405, headers: { ...headers, Allow: "GET" } });
}

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return new Response(null, { status: 503, headers });

  const actual = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    return new Response(null, { status: 401, headers });
  }

  try {
    const updated = await refreshSeededDemoDates();
    if (updated) {
      const { cohorts, applications } = updated;
      return Response.json({ cohorts, applications }, { headers });
    }
  } catch {
    // Database errors can contain connection details or query parameters.
  }

  return new Response(null, { status: 503, headers });
}
