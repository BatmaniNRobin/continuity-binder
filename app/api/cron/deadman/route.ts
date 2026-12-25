import { timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { jsonNoStore } from "@/lib/server/http";
import { runDeadmanSweep } from "@/lib/server/deadman-service";
import { serverEnv } from "@/lib/server/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const env = serverEnv();
  const authorization = request.headers.get("authorization") ?? "";
  if (!env.cronSecret && process.env.NODE_ENV === "production") {
    return jsonNoStore({ error: "CRON_SECRET must be configured in production" }, { status: 500 });
  }
  const expected = Buffer.from(`Bearer ${env.cronSecret ?? ""}`);
  const actual = Buffer.from(authorization);
  const authorized = expected.length === actual.length && timingSafeEqual(expected, actual);
  if (env.cronSecret && !authorized) {
    return jsonNoStore({ error: "Unauthorized" }, { status: 401 });
  }
  const summary = await runDeadmanSweep();
  return jsonNoStore({ ok: true, summary });
}
