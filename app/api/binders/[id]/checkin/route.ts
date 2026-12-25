import type { NextRequest } from "next/server";
import { jsonNoStore } from "@/lib/server/http";
import { checkinWithToken, requireBinder } from "@/lib/server/deadman-service";
import { checkinSchema } from "@/lib/server/schemas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  let binder;
  try {
    binder = requireBinder(id);
  } catch {
    return jsonNoStore({ error: "Binder not found" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonNoStore({ error: "Invalid JSON body" }, { status: 400 });
  }
  const parsed = checkinSchema.safeParse(body);
  if (!parsed.success) return jsonNoStore({ error: "Invalid check-in token" }, { status: 400 });

  const result = checkinWithToken(binder, parsed.data.token);
  if (!result.ok) return jsonNoStore({ error: result.error }, { status: result.status });
  return jsonNoStore({ ok: true, ownerToken: result.ownerToken, nextDueAt: new Date(result.nextDueAt).toISOString() });
}
