import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export function nodeSha256Hex(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

export function newBinderId(): string {
  return randomBytes(18).toString("base64url");
}

export function newToken(): string {
  return randomBytes(32).toString("base64url");
}

export function safeEqualHex(a: string, b: string): boolean {
  if (!/^[0-9a-f]{64}$/i.test(a) || !/^[0-9a-f]{64}$/i.test(b)) return false;
  const left = Buffer.from(a, "hex");
  const right = Buffer.from(b, "hex");
  return left.length === right.length && timingSafeEqual(left, right);
}
