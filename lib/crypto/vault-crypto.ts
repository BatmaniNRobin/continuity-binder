import { scryptAsync } from "@noble/hashes/scrypt.js";
import { combine, split } from "shamir-secret-sharing";
import {
  bytesToHex,
  bytesToUtf8,
  decodeBase64Url,
  encodeBase64Url,
  utf8ToBytes
} from "./encoding";

export const VAULT_AAD = "continuity-binder/vault/v1";
export const KEY_WRAP_AAD = "continuity-binder/keywrap/v1";
export const SHARE_PREFIX = "cb1.";

export interface KdfParams {
  algorithm: "scrypt";
  N: number;
  r: number;
  p: number;
  dkLen: 32;
  salt: string;
}

export interface AesGcmEnvelope {
  v: 1;
  alg: "AES-GCM";
  iv: string;
  data: string;
}

export interface EncryptionResult {
  vaultEnvelope: string;
  wrappedKeyEnvelope: string;
  kdf: KdfParams;
  shares: string[];
  vaultKey: Uint8Array;
}

export const recommendedKdfParams = {
  algorithm: "scrypt" as const,
  N: 2 ** 15,
  r: 8,
  p: 1,
  dkLen: 32 as const
};

export function randomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return bytes;
}

export function randomToken(byteLength = 32): string {
  return encodeBase64Url(randomBytes(byteLength));
}

export async function sha256Hex(bytes: Uint8Array | string): Promise<string> {
  const input = typeof bytes === "string" ? utf8ToBytes(bytes) : bytes;
  const digest = await crypto.subtle.digest("SHA-256", input as BufferSource);
  return bytesToHex(new Uint8Array(digest));
}

export async function deriveKek(passphrase: string, params: KdfParams): Promise<Uint8Array> {
  if (passphrase.length < 12) throw new Error("Use a passphrase of at least 12 characters");
  const salt = decodeBase64Url(params.salt);
  return scryptAsync(utf8ToBytes(passphrase.normalize("NFKC")), salt, {
    N: params.N,
    r: params.r,
    p: params.p,
    dkLen: params.dkLen
  });
}

async function importAesKey(key: Uint8Array): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", key as BufferSource, { name: "AES-GCM", length: 256 }, false, [
    "encrypt",
    "decrypt"
  ]);
}

export async function encryptBytes(key: Uint8Array, plaintext: Uint8Array, aad: string): Promise<AesGcmEnvelope> {
  const iv = randomBytes(12);
  const cryptoKey = await importAesKey(key);
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: iv as BufferSource, additionalData: utf8ToBytes(aad) as BufferSource },
    cryptoKey,
    plaintext as BufferSource
  );
  return { v: 1, alg: "AES-GCM", iv: encodeBase64Url(iv), data: encodeBase64Url(new Uint8Array(ciphertext)) };
}

export async function decryptBytes(key: Uint8Array, envelope: AesGcmEnvelope, aad: string): Promise<Uint8Array> {
  if (envelope.v !== 1 || envelope.alg !== "AES-GCM") throw new Error("Unsupported encrypted envelope");
  const cryptoKey = await importAesKey(key);
  try {
    const plaintext = await crypto.subtle.decrypt(
      {
        name: "AES-GCM",
        iv: decodeBase64Url(envelope.iv) as BufferSource,
        additionalData: utf8ToBytes(aad) as BufferSource
      },
      cryptoKey,
      decodeBase64Url(envelope.data) as BufferSource
    );
    return new Uint8Array(plaintext);
  } catch {
    throw new Error("Authentication failed: wrong passphrase, shares, or corrupted ciphertext");
  }
}

export function encodeShare(share: Uint8Array): string {
  return SHARE_PREFIX + encodeBase64Url(share);
}

export function decodeShare(encoded: string): Uint8Array {
  const normalized = encoded.trim().replace(/\s+/g, "");
  if (!normalized.startsWith(SHARE_PREFIX)) throw new Error("Share must start with cb1.");
  const bytes = decodeBase64Url(normalized.slice(SHARE_PREFIX.length));
  if (bytes.length < 3) throw new Error("Share is too short");
  return bytes;
}

export async function createEncryptedVault(input: {
  passphrase: string;
  plaintextJson: string;
  shareCount: number;
  threshold: number;
  kdfOverrides?: Partial<Omit<KdfParams, "salt" | "algorithm" | "dkLen">>;
}): Promise<EncryptionResult> {
  const vaultKey = randomBytes(32);
  const kdf: KdfParams = {
    ...recommendedKdfParams,
    ...input.kdfOverrides,
    salt: encodeBase64Url(randomBytes(16))
  };
  const kek = await deriveKek(input.passphrase, kdf);
  const wrappedKeyEnvelope = await encryptBytes(kek, vaultKey, KEY_WRAP_AAD);
  const vaultEnvelope = await encryptBytes(vaultKey, utf8ToBytes(input.plaintextJson), VAULT_AAD);
  const rawShares = await split(vaultKey, input.shareCount, input.threshold);
  kek.fill(0);
  return {
    vaultEnvelope: JSON.stringify(vaultEnvelope),
    wrappedKeyEnvelope: JSON.stringify(wrappedKeyEnvelope),
    kdf,
    shares: rawShares.map(encodeShare),
    vaultKey
  };
}

export async function decryptVaultWithPassphrase(input: {
  passphrase: string;
  wrappedKeyEnvelope: string;
  vaultEnvelope: string;
  kdf: KdfParams;
}): Promise<{ plaintextJson: string; vaultKey: Uint8Array }> {
  const kek = await deriveKek(input.passphrase, input.kdf);
  const vaultKey = await decryptBytes(kek, JSON.parse(input.wrappedKeyEnvelope) as AesGcmEnvelope, KEY_WRAP_AAD);
  kek.fill(0);
  const plaintext = await decryptBytes(vaultKey, JSON.parse(input.vaultEnvelope) as AesGcmEnvelope, VAULT_AAD);
  return { plaintextJson: bytesToUtf8(plaintext), vaultKey };
}

export async function encryptVaultWithKey(vaultKey: Uint8Array, plaintextJson: string): Promise<string> {
  return JSON.stringify(await encryptBytes(vaultKey, utf8ToBytes(plaintextJson), VAULT_AAD));
}

export async function decryptVaultWithShares(input: {
  shares: string[];
  vaultEnvelope: string;
}): Promise<{ plaintextJson: string; vaultKey: Uint8Array }> {
  const rawShares = input.shares.map(decodeShare);
  const vaultKey = await combine(rawShares);
  const plaintext = await decryptBytes(vaultKey, JSON.parse(input.vaultEnvelope) as AesGcmEnvelope, VAULT_AAD);
  return { plaintextJson: bytesToUtf8(plaintext), vaultKey };
}
