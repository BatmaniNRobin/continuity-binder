import { describe, expect, it } from "vitest";
import {
  createEncryptedVault,
  decryptVaultWithPassphrase
} from "@/lib/crypto/vault-crypto";
import { createFictionalDemoVault, serializeVault } from "@/lib/vault";

const fastKdf = { N: 2 ** 10, r: 8, p: 1 };

async function makeVault() {
  const plaintextJson = serializeVault(createFictionalDemoVault(new Date("2026-01-01T00:00:00Z")));
  const encrypted = await createEncryptedVault({
    passphrase: "correct horse battery staple",
    plaintextJson,
    shareCount: 3,
    threshold: 2,
    kdfOverrides: fastKdf
  });
  return { plaintextJson, encrypted };
}

describe("client-side vault encryption", () => {
  it("round-trips a vault with the correct passphrase", async () => {
    const { plaintextJson, encrypted } = await makeVault();
    const decrypted = await decryptVaultWithPassphrase({
      passphrase: "correct horse battery staple",
      wrappedKeyEnvelope: encrypted.wrappedKeyEnvelope,
      vaultEnvelope: encrypted.vaultEnvelope,
      kdf: encrypted.kdf
    });
    expect(decrypted.plaintextJson).toBe(plaintextJson);
    encrypted.vaultKey.fill(0);
    decrypted.vaultKey.fill(0);
  });

  it("rejects the wrong passphrase through authenticated encryption", async () => {
    const { encrypted } = await makeVault();
    await expect(
      decryptVaultWithPassphrase({
        passphrase: "wrong passphrase value",
        wrappedKeyEnvelope: encrypted.wrappedKeyEnvelope,
        vaultEnvelope: encrypted.vaultEnvelope,
        kdf: encrypted.kdf
      })
    ).rejects.toThrow(/Authentication failed/);
    encrypted.vaultKey.fill(0);
  });

  it("rejects tampered vault ciphertext", async () => {
    const { encrypted } = await makeVault();
    const envelope = JSON.parse(encrypted.vaultEnvelope) as { data: string };
    const tampered = JSON.stringify({ ...envelope, data: `${envelope.data.slice(0, -2)}AA` });
    await expect(
      decryptVaultWithPassphrase({
        passphrase: "correct horse battery staple",
        wrappedKeyEnvelope: encrypted.wrappedKeyEnvelope,
        vaultEnvelope: tampered,
        kdf: encrypted.kdf
      })
    ).rejects.toThrow(/Authentication failed/);
    encrypted.vaultKey.fill(0);
  });

  it("uses fresh random salts and nonces for equivalent plaintext", async () => {
    const first = await makeVault();
    const second = await makeVault();
    expect(first.encrypted.vaultEnvelope).not.toBe(second.encrypted.vaultEnvelope);
    expect(first.encrypted.wrappedKeyEnvelope).not.toBe(second.encrypted.wrappedKeyEnvelope);
    expect(first.encrypted.kdf.salt).not.toBe(second.encrypted.kdf.salt);
    first.encrypted.vaultKey.fill(0);
    second.encrypted.vaultKey.fill(0);
  });
});
