import { describe, expect, it } from "vitest";
import { addDays, applyCheckin, evaluateDeadman, shouldSendOwnerReminder, validateDeadmanSettings, DAY_MS } from "@/lib/deadman";

const t0 = Date.UTC(2026, 0, 1, 12, 0, 0);

describe("dead-man check-in timer", () => {
  it("is current before the check-in deadline", () => {
    const evaluation = evaluateDeadman({ now: t0 + 9 * DAY_MS, lastCheckinAt: t0, intervalDays: 10, graceDays: 3 });
    expect(evaluation.status).toBe("current");
    expect(evaluation.msUntilDue).toBe(DAY_MS);
  });

  it("becomes overdue exactly at the check-in deadline", () => {
    const dueAt = addDays(t0, 10);
    const evaluation = evaluateDeadman({ now: dueAt, lastCheckinAt: t0, intervalDays: 10, graceDays: 3 });
    expect(evaluation.status).toBe("overdue");
    expect(evaluation.dueAt).toBe(dueAt);
    expect(evaluation.msUntilRelease).toBe(3 * DAY_MS);
  });

  it("stays overdue during the grace period and releases exactly at the grace boundary", () => {
    const dueAt = addDays(t0, 10);
    const beforeRelease = evaluateDeadman({ now: dueAt + 3 * DAY_MS - 1, lastCheckinAt: t0, intervalDays: 10, graceDays: 3 });
    expect(beforeRelease.status).toBe("overdue");
    const atRelease = evaluateDeadman({ now: dueAt + 3 * DAY_MS, lastCheckinAt: t0, intervalDays: 10, graceDays: 3 });
    expect(atRelease.status).toBe("released");
    expect(atRelease.msUntilRelease).toBe(0);
  });

  it("resets the schedule when a check-in is applied", () => {
    const first = applyCheckin({ now: t0, intervalDays: 30 });
    expect(first.lastCheckinAt).toBe(t0);
    expect(first.nextDueAt).toBe(t0 + 30 * DAY_MS);
    const second = applyCheckin({ now: t0 + 20 * DAY_MS, intervalDays: 30 });
    const evaluation = evaluateDeadman({ now: t0 + 49 * DAY_MS, lastCheckinAt: second.lastCheckinAt, intervalDays: 30, graceDays: 5 });
    expect(evaluation.status).toBe("current");
  });

  it("sends the first reminder at the due boundary but not before it", () => {
    const dueAt = addDays(t0, 10);
    const releaseAt = addDays(dueAt, 3);
    expect(shouldSendOwnerReminder({ now: dueAt - 1, dueAt, releaseAt, lastReminderAt: null })).toBe(false);
    expect(shouldSendOwnerReminder({ now: dueAt, dueAt, releaseAt, lastReminderAt: null })).toBe(true);
  });

  it("rate-limits repeated reminders during the grace period", () => {
    const dueAt = addDays(t0, 10);
    const releaseAt = addDays(dueAt, 5);
    expect(shouldSendOwnerReminder({ now: dueAt + DAY_MS - 1, dueAt, releaseAt, lastReminderAt: dueAt })).toBe(false);
    expect(shouldSendOwnerReminder({ now: dueAt + DAY_MS, dueAt, releaseAt, lastReminderAt: dueAt })).toBe(true);
    expect(shouldSendOwnerReminder({ now: releaseAt, dueAt, releaseAt, lastReminderAt: dueAt })).toBe(false);
  });

  it("validates timer settings", () => {
    expect(validateDeadmanSettings(30, 7)).toEqual([]);
    expect(validateDeadmanSettings(0, 7).length).toBeGreaterThan(0);
    expect(validateDeadmanSettings(30, 0).length).toBeGreaterThan(0);
    expect(validateDeadmanSettings(366, 7).length).toBeGreaterThan(0);
  });
});
