import type { NextRequest } from "next/server";
import { jsonNoStore } from "@/lib/server/http";
import { createBinderRecord } from "@/lib/server/db";
import { createBinderSchema } from "@/lib/server/schemas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonNoStore({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = createBinderSchema.safeParse(body);
  if (!parsed.success) {
    return jsonNoStore(
      { error: "Invalid binder payload", issues: parsed.error.issues.map((issue) => ({ path: issue.path, message: issue.message })) },
      { status: 400 }
    );
  }

  const now = Date.now();
  const binder = createBinderRecord({
    ciphertext: parsed.data.ciphertext,
    wrappedKey: parsed.data.wrappedKey,
    kdf: JSON.stringify(parsed.data.kdf),
    shareThreshold: parsed.data.shareThreshold,
    shareCount: parsed.data.shareCount,
    checkinIntervalDays: parsed.data.checkinIntervalDays,
    graceDays: parsed.data.graceDays,
    ownerTokenHash: parsed.data.ownerTokenHash,
    recoveryTokenHash: parsed.data.recoveryTokenHash,
    ownerNtfyTopic: parsed.data.ownerNtfyTopic,
    contactNtfyTopics: parsed.data.contactNtfyTopics,
    now
  });

  return jsonNoStore(
    {
      id: binder.id,
      state: binder.state,
      createdAt: new Date(binder.createdAt).toISOString(),
      nextDueAt: new Date(binder.nextDueAt).toISOString()
    },
    { status: 201 }
  );
}
