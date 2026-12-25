import { NextResponse } from "next/server";

export function jsonNoStore(body: unknown, init?: Parameters<typeof NextResponse.json>[1]) {
  const response = NextResponse.json(body, init);
  response.headers.set("cache-control", "no-store, no-cache, must-revalidate");
  response.headers.set("pragma", "no-cache");
  return response;
}
