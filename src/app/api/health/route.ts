import { getRepo } from "@/data";

export const dynamic = "force-dynamic";

export async function GET() {
  let ok = true;
  try {
    await getRepo().listIndustries();
  } catch {
    ok = false;
  }

  return Response.json({ ok }, { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
