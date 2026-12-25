import { getDaily } from "@/lib/daily/data";

/** The Hanja of the day for `date`, the visitor's own calendar date (YYYY-MM-DD). */
export async function GET(request: Request) {
  const entry = getDaily(new URL(request.url).searchParams.get("date") ?? "");
  if (!entry) return Response.json({ error: "Invalid date" }, { status: 400 });
  return Response.json(entry, { headers: { "Cache-Control": "public, max-age=3600" } });
}
