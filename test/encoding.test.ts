import { describe, expect, it } from "vitest";
import { decodeBase64Url, encodeBase64Url } from "@/lib/crypto/encoding";

describe("base64url encoding", () => {
  it("round-trips byte lengths with and without padding", () => {
    for (const length of [1, 2, 3, 15, 16, 31, 32, 33]) {
      const bytes = new Uint8Array(length);
      crypto.getRandomValues(bytes);
      expect(Array.from(decodeBase64Url(encodeBase64Url(bytes)))).toEqual(Array.from(bytes));
    }
  });

  it("rejects malformed input", () => {
    expect(() => decodeBase64Url("not valid input!")).toThrow(/Invalid base64url/);
  });
});
