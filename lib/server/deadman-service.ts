import { addDays, evaluateDeadman, shouldSendOwnerReminder } from "@/lib/deadman";
import {
  consumeMatchingNonce,
  getBinderById,
  insertCheckinNonce,
  insertEvent,
  listActiveBinders,
  listContactTopics,
  markOwnerReminderSent,
  markReleased,
  recordCheckin,
  type BinderRow
} from "./db";
import { serverEnv } from "./env";
import { publishNtfy } from "./ntfy";
import { newToken, nodeSha256Hex, safeEqualHex } from "./security";

export interface DeadmanSweepSummary {
  scanned: number;
  remindersSent: number;
  releases: number;
  notificationFailures: number;
}

export function ownerTokenMatches(binder: BinderRow, token: string): boolean {
  return safeEqualHex(binder.ownerTokenHash, nodeSha256Hex(token));
}

export function recoveryTokenMatches(binder: BinderRow, token: string): boolean {
  return safeEqualHex(binder.recoveryTokenHash, nodeSha256Hex(token));
}

export function checkinWithToken(binder: BinderRow, token: string, now = Date.now()):
  | { ok: true; ownerToken: boolean; nextDueAt: number }
  | { ok: false; status: number; error: string } {
  if (binder.state === "released") return { ok: false, status: 409, error: "Recovery has already been released" };
  const tokenHash = nodeSha256Hex(token);
  const ownerToken = safeEqualHex(binder.ownerTokenHash, tokenHash);
  const nonceToken = consumeMatchingNonce(binder.id, tokenHash, now);
  if (!ownerToken && !nonceToken) return { ok: false, status: 401, error: "Invalid or expired check-in token" };
  const nextDueAt = addDays(now, binder.checkinIntervalDays);
  recordCheckin(binder.id, now, nextDueAt);
  return { ok: true, ownerToken, nextDueAt };
}

export async function runDeadmanSweep(now = Date.now()): Promise<DeadmanSweepSummary> {
  const env = serverEnv();
  const active = listActiveBinders();
  const summary: DeadmanSweepSummary = { scanned: active.length, remindersSent: 0, releases: 0, notificationFailures: 0 };

  for (const binder of active) {
    const evaluation = evaluateDeadman({
      now,
      lastCheckinAt: binder.lastCheckinAt,
      intervalDays: binder.checkinIntervalDays,
      graceDays: binder.graceDays
    });

    if (evaluation.status === "released") {
      const contacts = listContactTopics(binder.id);
      for (const contact of contacts) {
        const result = await publishNtfy({
          topic: contact.ntfyTopic,
          title: "Continuity binder recovery released",
          message:
            "The owner check-in grace period has elapsed. Open the recovery link and key share you were given out-of-band, then coordinate with the other trusted contacts.",
          clickUrl: `${env.appBaseUrl}/recover/${binder.id}`,
          priority: 5
        });
        if (!result.ok) summary.notificationFailures += 1;
      }
      markReleased(binder.id, now);
      summary.releases += 1;
      continue;
    }

    if (
      shouldSendOwnerReminder({
        now,
        dueAt: evaluation.dueAt,
        releaseAt: evaluation.releaseAt,
        lastReminderAt: binder.lastReminderAt
      })
    ) {
      const nonce = newToken();
      insertCheckinNonce(binder.id, nodeSha256Hex(nonce), now, evaluation.releaseAt);
      const checkinUrl = `${env.appBaseUrl}/checkin/${binder.id}#token=${nonce}`;
      const result = await publishNtfy({
        topic: binder.ownerNtfyTopic,
        title: "Continuity binder check-in needed",
        message:
          "Confirm that you are available. This link contains a one-time check-in capability; do not forward it. If check-ins stop through the grace period, trusted contacts will be notified.",
        clickUrl: checkinUrl,
        priority: 4
      });
      if (result.ok) {
        markOwnerReminderSent(binder.id, now);
        summary.remindersSent += 1;
      } else {
        summary.notificationFailures += 1;
        insertEvent(binder.id, "owner_reminder_failed", { error: result.error ?? "unknown" }, now);
      }
    }
  }

  return summary;
}

export function publicBinderStatus(binder: BinderRow) {
  return {
    id: binder.id,
    state: binder.state,
    createdAt: new Date(binder.createdAt).toISOString(),
    updatedAt: new Date(binder.updatedAt).toISOString(),
    lastCheckinAt: new Date(binder.lastCheckinAt).toISOString(),
    nextDueAt: new Date(binder.nextDueAt).toISOString(),
    releasedAt: binder.releasedAt === null ? null : new Date(binder.releasedAt).toISOString(),
    checkinIntervalDays: binder.checkinIntervalDays,
    graceDays: binder.graceDays,
    shareThreshold: binder.shareThreshold,
    shareCount: binder.shareCount
  };
}

export function requireBinder(id: string): BinderRow {
  const binder = getBinderById(id);
  if (!binder) throw new Error("Binder not found");
  return binder;
}
