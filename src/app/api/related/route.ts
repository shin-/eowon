import { after } from "next/server";
import { getDictionary } from "@/lib/dictionary";
import { errorKind } from "@/lib/metrics/events";
import { getTelemetry } from "@/lib/metrics/recorder";
import { errorMessage, getRelated } from "@/lib/service";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const hanja = params.get("hanja")?.trim();
  if (!hanja) return Response.json({ error: "Missing hanja" }, { status: 400 });
  const page = Math.max(1, Math.min(1000, Number.parseInt(params.get("page") ?? "1", 10) || 1));
  try {
    const result = await getRelated(getDictionary(), {
      hanja,
      sound: params.get("sound") ?? "",
      page,
      excludeId: params.get("exclude") ?? undefined,
    });
    return Response.json(result);
  } catch (err) {
    console.error("related lookup failed", err);
    after(() => getTelemetry()?.record({ type: "error", kind: errorKind(err) }));
    return Response.json({ error: errorMessage(err) }, { status: 502 });
  }
}
