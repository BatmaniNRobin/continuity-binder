import { z } from "zod";

const tokenHashSchema = z.string().regex(/^[0-9a-f]{64}$/, "token hash must be lowercase SHA-256 hex");

const envelopeSchema = z.object({
  v: z.literal(1),
  alg: z.literal("AES-GCM"),
  iv: z.string().min(12).max(32),
  data: z.string().min(1)
});

function encryptedEnvelopeString(maxLength: number) {
  return z.string().min(32).max(maxLength).refine((value) => {
    try {
      return envelopeSchema.safeParse(JSON.parse(value)).success;
    } catch {
      return false;
    }
  }, "must be a versioned AES-GCM envelope");
}

const topicSchema = z
  .string()
  .min(8)
  .max(128)
  .regex(/^[A-Za-z0-9_-]+$/, "ntfy topics may contain letters, numbers, underscore, and hyphen");

export const kdfSchema = z.object({
  algorithm: z.literal("scrypt"),
  N: z.number().int().min(2 ** 10).max(2 ** 20),
  r: z.number().int().min(1).max(16),
  p: z.number().int().min(1).max(4),
  dkLen: z.literal(32),
  salt: z.string().min(16).max(64)
});

export const createBinderSchema = z
  .object({
    ciphertext: encryptedEnvelopeString(1_000_000),
    wrappedKey: encryptedEnvelopeString(20_000),
    kdf: kdfSchema,
    shareThreshold: z.number().int().min(2).max(255),
    shareCount: z.number().int().min(2).max(255),
    checkinIntervalDays: z.number().int().min(1).max(365),
    graceDays: z.number().int().min(1).max(90),
    ownerTokenHash: tokenHashSchema,
    recoveryTokenHash: tokenHashSchema,
    ownerNtfyTopic: topicSchema,
    contactNtfyTopics: z.array(topicSchema).min(1).max(12)
  })
  .superRefine((value, context) => {
    if (value.shareThreshold > value.shareCount) {
      context.addIssue({ code: "custom", message: "share threshold cannot exceed share count", path: ["shareThreshold"] });
    }
    if (value.ownerTokenHash === value.recoveryTokenHash) {
      context.addIssue({ code: "custom", message: "owner and recovery tokens must be different", path: ["recoveryTokenHash"] });
    }
    if (new Set(value.contactNtfyTopics).size !== value.contactNtfyTopics.length) {
      context.addIssue({ code: "custom", message: "contact ntfy topics must be unique", path: ["contactNtfyTopics"] });
    }
    if (value.contactNtfyTopics.includes(value.ownerNtfyTopic)) {
      context.addIssue({ code: "custom", message: "owner and contact ntfy topics must be different", path: ["ownerNtfyTopic"] });
    }
  });

export const updateBinderSchema = z.object({
  ciphertext: encryptedEnvelopeString(1_000_000)
});

export const checkinSchema = z.object({
  token: z.string().min(20).max(256)
});
