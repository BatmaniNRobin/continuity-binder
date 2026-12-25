export const DAY_MS = 24 * 60 * 60 * 1000;
export const DEFAULT_REMINDER_SPACING_MS = DAY_MS;

export type DeadmanStatus = "current" | "overdue" | "released";

export interface DeadmanEvaluation {
  status: DeadmanStatus;
  dueAt: number;
  releaseAt: number;
  msUntilDue: number;
  msUntilRelease: number;
}

export function addDays(timestamp: number, days: number): number {
  return timestamp + days * DAY_MS;
}

export function evaluateDeadman(input: {
  now: number;
  lastCheckinAt: number;
  intervalDays: number;
  graceDays: number;
}): DeadmanEvaluation {
  const dueAt = addDays(input.lastCheckinAt, input.intervalDays);
  const releaseAt = addDays(dueAt, input.graceDays);
  const status: DeadmanStatus = input.now >= releaseAt ? "released" : input.now >= dueAt ? "overdue" : "current";
  return {
    status,
    dueAt,
    releaseAt,
    msUntilDue: Math.max(0, dueAt - input.now),
    msUntilRelease: Math.max(0, releaseAt - input.now)
  };
}

export function applyCheckin(input: { now: number; intervalDays: number }): {
  lastCheckinAt: number;
  nextDueAt: number;
} {
  return { lastCheckinAt: input.now, nextDueAt: addDays(input.now, input.intervalDays) };
}

export function shouldSendOwnerReminder(input: {
  now: number;
  dueAt: number;
  releaseAt: number;
  lastReminderAt: number | null;
  spacingMs?: number;
}): boolean {
  const spacingMs = input.spacingMs ?? DEFAULT_REMINDER_SPACING_MS;
  if (input.now < input.dueAt || input.now >= input.releaseAt) return false;
  if (input.lastReminderAt === null || input.lastReminderAt < input.dueAt) return true;
  return input.now - input.lastReminderAt >= spacingMs;
}

export function validateDeadmanSettings(intervalDays: number, graceDays: number): string[] {
  const errors: string[] = [];
  if (!Number.isInteger(intervalDays) || intervalDays < 1 || intervalDays > 365) {
    errors.push("Check-in interval must be an integer from 1 to 365 days");
  }
  if (!Number.isInteger(graceDays) || graceDays < 1 || graceDays > 90) {
    errors.push("Grace period must be an integer from 1 to 90 days");
  }
  return errors;
}
