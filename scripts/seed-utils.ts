import { randomToken } from "@/lib/crypto/vault-crypto";

export function randomDemoTopic(prefix: string): string {
  return `${prefix}-${randomToken(9).replace(/[^A-Za-z0-9_-]/g, "")}`;
}

export function fragmentlessDemoLinks(baseUrl: string, binderId: string, ownerToken: string, recoveryToken: string) {
  return {
    owner: `${baseUrl}/binder/${binderId}#owner=${encodeURIComponent(ownerToken)}`,
    recovery: `${baseUrl}/recover/${binderId}#recovery=${encodeURIComponent(recoveryToken)}`
  };
}
