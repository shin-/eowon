import { NextResponse, type NextRequest } from "next/server";
import { checkMetricsAuth, METRICS_REALM } from "./lib/metrics/auth";

/** Password gate for the metrics page. Without METRICS_PASSWORD the page doesn't exist (404). */
export async function proxy(request: NextRequest) {
  const result = await checkMetricsAuth(request.headers.get("authorization"), process.env.METRICS_PASSWORD);
  if (result === "disabled") return new NextResponse(null, { status: 404 });
  if (result === "unauthorized") {
    return new NextResponse("Authentication required", { status: 401, headers: { "WWW-Authenticate": METRICS_REALM } });
  }
  return NextResponse.next();
}

export const config = { matcher: ["/metrics"] };
