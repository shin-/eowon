/** Runs once when the server starts: connect to Redis early (or warn that metrics are off). */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { getTelemetry } = await import("./lib/metrics/recorder");
    getTelemetry();
  }
}
