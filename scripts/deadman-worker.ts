import { runDeadmanSweep } from "@/lib/server/deadman-service";
import { serverEnv } from "@/lib/server/env";
import { loadLocalEnv } from "./load-local-env";

async function runOnce() {
  const summary = await runDeadmanSweep();
  console.log(`[deadman] scanned=${summary.scanned} reminders=${summary.remindersSent} releases=${summary.releases} failures=${summary.notificationFailures}`);
}

async function main() {
  loadLocalEnv();
  serverEnv();
  const watch = process.argv.includes("--watch");
  if (!watch) {
    await runOnce();
    return;
  }
  const intervalMs = Number(process.env.DEADMAN_WORKER_INTERVAL_MS ?? 60 * 60 * 1000);
  console.log(`[deadman] starting watch loop every ${intervalMs}ms`);
  await runOnce();
  const timer = setInterval(() => {
    runOnce().catch((error) => console.error("[deadman] sweep failed", error));
  }, intervalMs);
  process.on("SIGINT", () => {
    clearInterval(timer);
    process.exit(0);
  });
  process.on("SIGTERM", () => {
    clearInterval(timer);
    process.exit(0);
  });
}

main().catch((error) => {
  console.error("[deadman] fatal", error);
  process.exitCode = 1;
});
