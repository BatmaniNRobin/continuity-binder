import type { NextRequest } from "next/server";
import { jsonNoStore } from "@/lib/server/http";
import { updateBinderCiphertext } from "@/lib/server/db";
import { ownerTokenMatches, publicBinderStatus, recoveryTokenMatches, requireBinder } from "@/lib/server/deadman-service";
import { updateBinderSchema } from "@/lib/server/schemas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  let binder;
  try {
    binder = requireBinder(id);
  } catch {
    return jsonNoStore({ error: "Binder not found" }, { status: 404 });
  }

  const ownerToken = request.headers.get("x-owner-token");
  const recoveryToken = request.headers.get("x-recovery-token");

  if (ownerToken && ownerTokenMatches(binder, ownerToken)) {
    return jsonNoStore({
      role: "owner",
      status: publicBinderStatus(binder),
      ciphertext: binder.ciphertext,
      wrappedKey: binder.wrappedKey,
      kdf: JSON.parse(binder.kdf)
    });
  }

  if (recoveryToken && recoveryTokenMatches(binder, recoveryToken)) {
    if (binder.state !== "released") {
      return jsonNoStore(
        {
          role: "recovery",
          status: publicBinderStatus(binder),
          error: "Recovery ciphertext is not released yet"
        },
        { status: 403 }
      );
    }
    return jsonNoStore({
      role: "recovery",
      status: publicBinderStatus(binder),
      ciphertext: binder.ciphertext,
      shareThreshold: binder.shareThreshold,
      shareCount: binder.shareCount
    });
  }

  return jsonNoStore({ error: "A valid owner or recovery token is required" }, { status: 401 });
}

export async function PUT(request: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  let binder;
  try {
    binder = requireBinder(id);
  } catch {
    return jsonNoStore({ error: "Binder not found" }, { status: 404 });
  }

  const ownerToken = request.headers.get("x-owner-token");
  if (!ownerToken || !ownerTokenMatches(binder, ownerToken)) {
    return jsonNoStore({ error: "A valid owner token is required" }, { status: 401 });
  }
  if (binder.state !== "active") {
    return jsonNoStore({ error: "Released binders are read-only" }, { status: 409 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonNoStore({ error: "Invalid JSON body" }, { status: 400 });
  }
  const parsed = updateBinderSchema.safeParse(body);
  if (!parsed.success) return jsonNoStore({ error: "Invalid ciphertext payload" }, { status: 400 });

  updateBinderCiphertext(binder.id, parsed.data.ciphertext, Date.now());
  return jsonNoStore({ ok: true, updatedAt: new Date().toISOString() });
}
