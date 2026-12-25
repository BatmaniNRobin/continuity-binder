"use client";

import { useSyncExternalStore } from "react";
import { hashParam } from "@/lib/client-utils";

function subscribeToHash(callback: () => void): () => void {
  window.addEventListener("hashchange", callback);
  return () => window.removeEventListener("hashchange", callback);
}

export function useHashParam(name: string): string | null {
  return useSyncExternalStore(
    subscribeToHash,
    () => hashParam(name),
    () => null
  );
}
