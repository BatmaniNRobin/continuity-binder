import { fragmentlessDemoLinks, randomDemoTopic } from "./seed-utils";
import { createEncryptedVault, randomToken } from "@/lib/crypto/vault-crypto";
import { createBinderRecord } from "@/lib/server/db";
import { serverEnv } from "@/lib/server/env";
import { loadLocalEnv } from "./load-local-env";
import { nodeSha256Hex } from "@/lib/server/security";
import { createFictionalDemoVault, serializeVault } from "@/lib/vault";

async function main() {
  loadLocalEnv();
  const env = serverEnv();
  const passphrase = "development-only fictional passphrase";
  const ownerToken = randomToken();
  const recoveryToken = randomToken();
  const now = Date.now();
  const encrypted = await createEncryptedVault({
    passphrase,
    plaintextJson: serializeVault(createFictionalDemoVault()),
    shareCount: 3,
    threshold: 2
  });
  const binder = createBinderRecord({
    ciphertext: encrypted.vaultEnvelope,
    wrappedKey: encrypted.wrappedKeyEnvelope,
    kdf: JSON.stringify(encrypted.kdf),
    shareThreshold: 2,
    shareCount: 3,
    checkinIntervalDays: 1,
    graceDays: 1,
    ownerTokenHash: nodeSha256Hex(ownerToken),
    recoveryTokenHash: nodeSha256Hex(recoveryToken),
    ownerNtfyTopic: randomDemoTopic("demo-owner"),
    contactNtfyTopics: [randomDemoTopic("demo-contact-a"), randomDemoTopic("demo-contact-b"), randomDemoTopic("demo-contact-c")],
    now
  });
  encrypted.vaultKey.fill(0);

  const links = fragmentlessDemoLinks(env.appBaseUrl, binder.id, ownerToken, recoveryToken);
  console.log("Seeded a binder containing clearly fictional demonstration data only.");
  console.log("Development demo passphrase:", passphrase);
  console.log("Owner link:", links.owner);
  console.log("Recovery link:", links.recovery);
  console.log("Demo shares:");
  encrypted.shares.forEach((share, index) => console.log(`  ${index + 1}. ${share}`));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
