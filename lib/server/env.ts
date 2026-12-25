export function serverEnv() {
  return {
    appBaseUrl: (process.env.APP_BASE_URL ?? "http://localhost:3000").replace(/\/$/, ""),
    ntfyBaseUrl: (process.env.NTFY_BASE_URL ?? "https://ntfy.sh").replace(/\/$/, ""),
    ntfyToken: process.env.NTFY_TOKEN || undefined,
    cronSecret: process.env.CRON_SECRET || undefined,
    databaseFile: process.env.DATABASE_FILE ?? "continuity-binder.db"
  };
}
