export function runLink(runId: string): string {
  let tpl = process.env.NEXT_PUBLIC_INNGEST_RUN_URL;
  if (!tpl) {
    const local =
      typeof window !== "undefined" &&
      /^(localhost|127\.0\.0\.1)$/.test(window.location.hostname);
    tpl = local
      ? "http://localhost:8288/runs?runID={runId}"
      : "https://app.inngest.com/env/production/runs?runID={runId}";
  }
  return tpl.replace("{runId}", encodeURIComponent(runId));
}
