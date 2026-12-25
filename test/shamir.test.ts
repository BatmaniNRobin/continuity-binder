import { describe, expect, it } from "vitest";
import { createEncryptedVault, decryptVaultWithShares } from "@/lib/crypto/vault-crypto";
import { createFictionalDemoVault, serializeVault } from "@/lib/vault";

const fastKdf = { N: 2 ** 10, r: 8, p: 1 };

async function makeSharedVault() {
  const plaintextJson = serializeVault(createFictionalDemoVault(new Date("2026-01-01T00:00:00Z")));
  const encrypted = await createEncryptedVault({
    passphrase: "correct horse battery staple",
    plaintextJson,
    shareCount: 5,
    threshold: 3,
    kdfOverrides: fastKdf
  });
  return { plaintextJson, encrypted };
}

describe("Shamir key-share reconstruction", () => {
  it("reconstructs and decrypts with any threshold-sized subset", async () => {
    const { plaintextJson, encrypted } = await makeSharedVault();
    const subsets = [
      [encrypted.shares[0], encrypted.shares[1], encrypted.shares[2]],
      [encrypted.shares[4], encrypted.shares[2], encrypted.shares[0]],
      [encrypted.shares[3], encrypted.shares[1], encrypted.shares[4]]
    ];
    for (const subset of subsets) {
      const decrypted = await decryptVaultWithShares({ shares: subset, vaultEnvelope: encrypted.vaultEnvelope });
      expect(decrypted.plaintextJson).toBe(plaintextJson);
      decrypted.vaultKey.fill(0);
    }
    encrypted.vaultKey.fill(0);
  });

  it("does not decrypt when fewer than the threshold of shares is supplied", async () => {
    const { encrypted } = await makeSharedVault();
    await expect(
      decryptVaultWithShares({ shares: [encrypted.shares[0], encrypted.shares[1]], vaultEnvelope: encrypted.vaultEnvelope })
    ).rejects.toThrow();
    encrypted.vaultKey.fill(0);
  });

  it("rejects a corrupted share instead of silently decrypting", async () => {
    const { encrypted } = await makeSharedVault();
    const corrupted = `${encrypted.shares[2].slice(0, -4)}AAAA`;
    await expect(
      decryptVaultWithShares({ shares: [encrypted.shares[0], encrypted.shares[1], corrupted], vaultEnvelope: encrypted.vaultEnvelope })
    ).rejects.toThrow();
    encrypted.vaultKey.fill(0);
  });

  it("creates distinct shares", async () => {
    const { encrypted } = await makeSharedVault();
    expect(new Set(encrypted.shares).size).toBe(encrypted.shares.length);
    encrypted.vaultKey.fill(0);
  });
});
